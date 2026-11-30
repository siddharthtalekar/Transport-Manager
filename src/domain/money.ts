/**
 * money.ts — Pure domain functions for all financial calculations.
 *
 * Rules:
 *  - All amounts are INTEGER PAISE. Never use floats for money.
 *  - These functions are side-effect-free and fully unit-tested.
 *  - No DB calls here — callers pass in pre-fetched data.
 *  - Format as ₹ only in the UI layer (use formatRupees from utils/formatters).
 */

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** A single trip-item amount credited to a farmer */
export interface VegetableCredit {
  /** Amount in paise the farmer earned from this trip item */
  amountPaise: number;
}

/** A payment record for a farmer */
export interface PaymentRecord {
  /**
   * 'advance'    – money given TO farmer (increases what farmer owes us)
   * 'recovery'   – cash received FROM farmer (decreases what farmer owes us)
   * 'settlement' – final settlement payment made to farmer
   */
  type: 'advance' | 'recovery' | 'settlement';
  amountPaise: number;
  isDeleted?: boolean;
}

/** A sapling distribution record */
export interface SaplingRecord {
  totalPaise: number;
  /** If true, farmer already paid cash — do NOT add to their account dues */
  paidInCash: boolean;
  isDeleted?: boolean;
}

/** Detailed breakdown of a farmer's current financial position */
export interface FarmerBalance {
  /** Sum of all vegetable trip-item amounts (money owed TO farmer) */
  vegetableAmountPaise: number;
  /** Sum of advances given to farmer (money farmer owes US) */
  totalAdvancePaise: number;
  /** Remaining unsettled advances (totalAdvancePaise minus advance deductions in settlements) */
  remainingAdvancePaise: number;
  /** Sum of sapling costs not paid in cash (money farmer owes US) */
  totalSaplingDuePaise: number;
  /** Remaining unsettled sapling dues (totalSaplingDuePaise minus sapling deductions in settlements) */
  remainingSaplingDuePaise: number;
  /** Sum of recovery payments already made BY farmer */
  totalRecoveredPaise: number;
  /** Sum of settlement payments already made TO farmer */
  totalSettledPaise: number;
  /**
   * Net balance from farmer's perspective:
   *   positive → we OWE the farmer money
   *   negative → farmer OWES us money
   *
   * Formula:
   *   netBalance = vegetableAmount - advances - saplingDues + recovered - settled
   *
   * Equivalently: what we still need to pay the farmer (or they owe us).
   */
  netBalancePaise: number;
}

/** Inputs for a settlement calculation */
export interface SettlementInput {
  /** Total vegetable earnings for the period */
  vegAmountPaise: number;
  /** Advances given to farmer (not yet recovered) */
  advancesPaise: number;
  /** Sapling dues not yet recovered */
  saplingDuesPaise: number;
  /** Transport/handling charges to deduct */
  transportPaise: number;
}

/** Result of a settlement calculation */
export interface SettlementResult {
  /** Net amount payable TO farmer (can be negative if farmer owes us) */
  netPayablePaise: number;
  /** True when net is negative — farmer owes us money */
  farmerOwes: boolean;
  /** Convenience: absolute value for display */
  absoluteAmountPaise: number;
}

/** Result of a partial payment calculation */
export interface CarryForwardResult {
  /** Amount actually paid in this transaction (paise) */
  paidPaise: number;
  /** Remaining balance carried forward (always ≥ 0) */
  carryForwardPaise: number;
  /** True if the full amount was paid */
  fullySettled: boolean;
}

// ---------------------------------------------------------------------------
// 1. calcSaplingTotal
// ---------------------------------------------------------------------------

/**
 * Calculate total cost of a sapling distribution.
 * Uses integer multiplication — never floats.
 *
 * @param qty           Number of saplings (must be ≥ 0)
 * @param pricePaise    Price per sapling in paise (must be ≥ 0)
 * @returns             Total paise (qty × pricePaise)
 */
export function calcSaplingTotal(qty: number, pricePaise: number): number {
  if (qty < 0) throw new RangeError(`qty must be ≥ 0, got ${qty}`);
  if (pricePaise < 0) throw new RangeError(`pricePaise must be ≥ 0, got ${pricePaise}`);
  // Both inputs must be integers for paise math
  const safeQty = Math.round(qty);
  const safePrice = Math.round(pricePaise);
  return safeQty * safePrice;
}

// ---------------------------------------------------------------------------
// 2. calcFarmerBalance
// ---------------------------------------------------------------------------

/**
 * Compute a farmer's full financial position from raw transaction data.
 * Skips soft-deleted records.
 *
 * @param vegetables  Trip-item credits for the farmer
 * @param payments    All payment records for the farmer
 * @param saplings    All sapling distribution records for the farmer
 */
export interface SettlementDeductionRecord {
  advanceDeductedPaise: number;
  saplingDeductedPaise: number;
}

export function calcFarmerBalance(
  vegetables: VegetableCredit[],
  payments: PaymentRecord[],
  saplings: SaplingRecord[],
  settlementDeductions: SettlementDeductionRecord[] = [],
): FarmerBalance {
  const vegetableAmountPaise = vegetables.reduce(
    (sum, v) => sum + Math.round(v.amountPaise),
    0,
  );

  let totalAdvancePaise = 0;
  let totalRecoveredPaise = 0;
  let totalSettledPaise = 0;

  for (const p of payments) {
    if (p.isDeleted) continue;
    const amt = Math.round(p.amountPaise);
    if (p.type === 'advance') totalAdvancePaise += amt;
    else if (p.type === 'recovery') totalRecoveredPaise += amt;
    else if (p.type === 'settlement') totalSettledPaise += amt;
  }

  const totalSaplingDuePaise = saplings
    .filter((s) => !s.isDeleted && !s.paidInCash)
    .reduce((sum, s) => sum + Math.round(s.totalPaise), 0);

  const settledAdvancePaise = settlementDeductions.reduce(
    (sum, s) => sum + Math.max(0, Math.round(s.advanceDeductedPaise)),
    0,
  );
  const settledSaplingPaise = settlementDeductions.reduce(
    (sum, s) => sum + Math.max(0, Math.round(s.saplingDeductedPaise)),
    0,
  );

  const remainingAdvancePaise = Math.max(0, totalAdvancePaise - settledAdvancePaise);
  const remainingSaplingDuePaise = Math.max(0, totalSaplingDuePaise - settledSaplingPaise);

  // netBalance = what we owe farmer
  // = veg_earned - advances_given - sapling_dues + already_recovered - already_settled
  //
  // Think of it as: farmer starts with veg_earned credit.
  // We subtract what they owe us (advances + saplings).
  // We add back what they've already paid us (recovery).
  // We subtract what we've already paid them (settlements).
  const netBalancePaise =
    vegetableAmountPaise -
    totalAdvancePaise -
    totalSaplingDuePaise +
    totalRecoveredPaise -
    totalSettledPaise;

  return {
    vegetableAmountPaise,
    totalAdvancePaise,
    remainingAdvancePaise,
    totalSaplingDuePaise,
    remainingSaplingDuePaise,
    totalRecoveredPaise,
    totalSettledPaise,
    netBalancePaise,
  };
}

// ---------------------------------------------------------------------------
// 3. calcSettlement
// ---------------------------------------------------------------------------

/**
 * Calculate net payable to farmer at settlement time.
 * This is a snapshot calculation — not tied to any DB state.
 *
 * Net = vegAmount - advances - saplingDues - transport
 */
export function calcSettlement(input: SettlementInput): SettlementResult {
  const { vegAmountPaise, advancesPaise, saplingDuesPaise, transportPaise } = input;

  // Guard: all inputs must be non-negative
  if (vegAmountPaise < 0) throw new RangeError('vegAmountPaise must be ≥ 0');
  if (advancesPaise < 0) throw new RangeError('advancesPaise must be ≥ 0');
  if (saplingDuesPaise < 0) throw new RangeError('saplingDuesPaise must be ≥ 0');
  if (transportPaise < 0) throw new RangeError('transportPaise must be ≥ 0');

  const netPayablePaise =
    Math.round(vegAmountPaise) -
    Math.round(advancesPaise) -
    Math.round(saplingDuesPaise) -
    Math.round(transportPaise);

  return {
    netPayablePaise,
    farmerOwes: netPayablePaise < 0,
    absoluteAmountPaise: Math.abs(netPayablePaise),
  };
}

// ---------------------------------------------------------------------------
// 4. calcPartialPayment  (carry-forward logic)
// ---------------------------------------------------------------------------

/**
 * Calculate how much of a due amount is covered by a payment,
 * and what balance carries forward.
 *
 * @param duePaise      Total amount owed (must be ≥ 0)
 * @param paymentPaise  Amount being paid now (must be ≥ 0)
 */
export function calcPartialPayment(duePaise: number, paymentPaise: number): CarryForwardResult {
  if (duePaise < 0) throw new RangeError('duePaise must be ≥ 0');
  if (paymentPaise < 0) throw new RangeError('paymentPaise must be ≥ 0');

  const due = Math.round(duePaise);
  const payment = Math.round(paymentPaise);
  const paidPaise = Math.min(payment, due);
  const carryForwardPaise = Math.max(0, due - payment);

  return {
    paidPaise,
    carryForwardPaise,
    fullySettled: payment >= due,
  };
}

// ---------------------------------------------------------------------------
// 5. Convenience: paiseToRupees / rupeesToPaise (domain-safe versions)
// ---------------------------------------------------------------------------

/**
 * Convert rupees (number with up to 2 decimal places) to paise integer.
 * Safe to use inside domain calculations when converting UI input.
 * Rounds to nearest paisa.
 */
export function rupeesToPaise(rupees: number): number {
  return Math.round(rupees * 100 + (rupees >= 0 ? 1e-9 : -1e-9));
}

/**
 * Convert paise integer to rupees number (for display only — never store this).
 */
export function paiseToRupees(paise: number): number {
  return paise / 100;
}
