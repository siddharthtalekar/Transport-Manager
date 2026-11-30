/**
 * money.test.ts — Unit tests for all money domain pure functions.
 *
 * Run: npx jest
 * Coverage: npx jest --coverage
 *
 * Edge cases covered per spec:
 *  - Zero values
 *  - Partial payments and carry-forward
 *  - Farmer who owes MORE than vegetable value (negative net)
 *  - Large numbers (₹99,99,999 = 9_999_999_00 paise)
 *  - Soft-deleted records ignored
 *  - Saplings paid in cash ignored from dues
 */

import {
  calcSaplingTotal,
  calcFarmerBalance,
  calcSettlement,
  calcPartialPayment,
  rupeesToPaise,
  paiseToRupees,
  type VegetableCredit,
  type PaymentRecord,
  type SaplingRecord,
} from '../../domain/money';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const r = (rupees: number) => rupeesToPaise(rupees); // shorthand for tests

// ---------------------------------------------------------------------------
// 1. calcSaplingTotal
// ---------------------------------------------------------------------------

describe('calcSaplingTotal', () => {
  it('returns qty × price in paise', () => {
    expect(calcSaplingTotal(100, 300)).toBe(30_000);   // 100 saplings × ₹3
    expect(calcSaplingTotal(50, 200)).toBe(10_000);    // 50 × ₹2
  });

  it('returns 0 when quantity is 0', () => {
    expect(calcSaplingTotal(0, 500)).toBe(0);
  });

  it('returns 0 when price is 0', () => {
    expect(calcSaplingTotal(200, 0)).toBe(0);
  });

  it('returns 0 when both are 0', () => {
    expect(calcSaplingTotal(0, 0)).toBe(0);
  });

  it('handles large numbers without precision loss', () => {
    // 10,000 saplings × ₹999.99 = ₹99,99,900 — stays integer
    expect(calcSaplingTotal(10_000, 99_999)).toBe(999_990_000);
  });

  it('rounds fractional qty to nearest integer', () => {
    // qty should always be integer in practice, but guard anyway
    expect(calcSaplingTotal(10.6, 100)).toBe(11 * 100); // rounds to 11
    expect(calcSaplingTotal(10.4, 100)).toBe(10 * 100); // rounds to 10
  });

  it('throws for negative quantity', () => {
    expect(() => calcSaplingTotal(-1, 100)).toThrow(RangeError);
  });

  it('throws for negative price', () => {
    expect(() => calcSaplingTotal(10, -100)).toThrow(RangeError);
  });
});

// ---------------------------------------------------------------------------
// 2. calcFarmerBalance
// ---------------------------------------------------------------------------

describe('calcFarmerBalance', () => {
  // --- Happy path ---

  it('computes correct balance with all transaction types', () => {
    const veg: VegetableCredit[] = [{ amountPaise: r(5000) }, { amountPaise: r(3000) }];
    const payments: PaymentRecord[] = [
      { type: 'advance', amountPaise: r(2000) },
      { type: 'recovery', amountPaise: r(500) },
    ];
    const saplings: SaplingRecord[] = [{ totalPaise: r(1000), paidInCash: false }];

    const result = calcFarmerBalance(veg, payments, saplings);

    expect(result.vegetableAmountPaise).toBe(r(8000));
    expect(result.totalAdvancePaise).toBe(r(2000));
    expect(result.totalSaplingDuePaise).toBe(r(1000));
    expect(result.totalRecoveredPaise).toBe(r(500));
    expect(result.totalSettledPaise).toBe(0);
    // net = 8000 - 2000 - 1000 + 500 - 0 = 5500
    expect(result.netBalancePaise).toBe(r(5500));
  });

  // --- Zero values ---

  it('handles a brand new farmer with no transactions', () => {
    const result = calcFarmerBalance([], [], []);
    expect(result.vegetableAmountPaise).toBe(0);
    expect(result.totalAdvancePaise).toBe(0);
    expect(result.totalSaplingDuePaise).toBe(0);
    expect(result.totalRecoveredPaise).toBe(0);
    expect(result.totalSettledPaise).toBe(0);
    expect(result.netBalancePaise).toBe(0);
  });

  it('handles farmer with only advances and no veg (negative net — farmer owes us)', () => {
    const payments: PaymentRecord[] = [
      { type: 'advance', amountPaise: r(3000) },
      { type: 'advance', amountPaise: r(1500) },
    ];
    const result = calcFarmerBalance([], payments, []);
    // net = 0 - 4500 - 0 + 0 - 0 = -4500
    expect(result.netBalancePaise).toBe(r(-4500));
  });

  // --- Negative net (farmer owes MORE than vegetable value) ---

  it('returns negative net when deductions exceed vegetable earnings', () => {
    const veg: VegetableCredit[] = [{ amountPaise: r(1000) }];
    const payments: PaymentRecord[] = [{ type: 'advance', amountPaise: r(5000) }];
    const saplings: SaplingRecord[] = [{ totalPaise: r(2000), paidInCash: false }];

    const result = calcFarmerBalance(veg, payments, saplings);
    // net = 1000 - 5000 - 2000 + 0 - 0 = -6000
    expect(result.netBalancePaise).toBe(r(-6000));
  });

  // --- Soft-deleted records ignored ---

  it('ignores soft-deleted payment records', () => {
    const payments: PaymentRecord[] = [
      { type: 'advance', amountPaise: r(2000), isDeleted: false },
      { type: 'advance', amountPaise: r(999), isDeleted: true }, // should be ignored
    ];
    const result = calcFarmerBalance([], payments, []);
    expect(result.totalAdvancePaise).toBe(r(2000));
  });

  it('ignores soft-deleted sapling records', () => {
    const saplings: SaplingRecord[] = [
      { totalPaise: r(1000), paidInCash: false, isDeleted: false },
      { totalPaise: r(500), paidInCash: false, isDeleted: true }, // ignored
    ];
    const result = calcFarmerBalance([], [], saplings);
    expect(result.totalSaplingDuePaise).toBe(r(1000));
  });

  // --- Saplings paid in cash ---

  it('excludes cash-paid saplings from dues', () => {
    const saplings: SaplingRecord[] = [
      { totalPaise: r(1000), paidInCash: false }, // counts as due
      { totalPaise: r(500), paidInCash: true },   // already paid, ignore
    ];
    const result = calcFarmerBalance([], [], saplings);
    expect(result.totalSaplingDuePaise).toBe(r(1000));
  });

  // --- Settlement payments ---

  it('accounts for prior settlement payments', () => {
    const veg: VegetableCredit[] = [{ amountPaise: r(10000) }];
    const payments: PaymentRecord[] = [
      { type: 'settlement', amountPaise: r(4000) }, // already paid to farmer
    ];
    const result = calcFarmerBalance(veg, payments, []);
    // net = 10000 - 0 - 0 + 0 - 4000 = 6000
    expect(result.netBalancePaise).toBe(r(6000));
  });

  // --- Recovery payments ---

  it('accounts for recovery payments from farmer', () => {
    const payments: PaymentRecord[] = [
      { type: 'advance', amountPaise: r(5000) },
      { type: 'recovery', amountPaise: r(2000) },
    ];
    const result = calcFarmerBalance([], payments, []);
    // net = 0 - 5000 - 0 + 2000 - 0 = -3000
    expect(result.netBalancePaise).toBe(r(-3000));
  });

  it('subtracts prior settlement deductions from remaining advance and sapling dues', () => {
    const payments: PaymentRecord[] = [{ type: 'advance', amountPaise: r(5000) }];
    const saplings: SaplingRecord[] = [{ totalPaise: r(3000), paidInCash: false }];
    const deductions = [
      { advanceDeductedPaise: r(5000), saplingDeductedPaise: 0 },
      { advanceDeductedPaise: 0, saplingDeductedPaise: r(1200) },
    ];
    const result = calcFarmerBalance([], payments, saplings, deductions);
    expect(result.totalAdvancePaise).toBe(r(5000));
    expect(result.remainingAdvancePaise).toBe(0);
    expect(result.totalSaplingDuePaise).toBe(r(3000));
    expect(result.remainingSaplingDuePaise).toBe(r(1800));
  });

  // --- Large numbers ---

  it('handles large numbers without precision loss (₹99,99,999)', () => {
    const bigAmount = 999_999_900; // ₹99,99,999 in paise
    const veg: VegetableCredit[] = [{ amountPaise: bigAmount }];
    const result = calcFarmerBalance(veg, [], []);
    expect(result.vegetableAmountPaise).toBe(bigAmount);
    expect(result.netBalancePaise).toBe(bigAmount);
  });

  it('handles multiple large transactions without overflow', () => {
    const veg: VegetableCredit[] = Array.from({ length: 100 }, () => ({
      amountPaise: 100_000_00, // ₹1 lakh each
    }));
    const result = calcFarmerBalance(veg, [], []);
    expect(result.vegetableAmountPaise).toBe(100 * 100_000_00);
  });
});

// ---------------------------------------------------------------------------
// 3. calcSettlement
// ---------------------------------------------------------------------------

describe('calcSettlement', () => {
  it('computes positive net when veg exceeds deductions', () => {
    const result = calcSettlement({
      vegAmountPaise: r(10000),
      advancesPaise: r(2000),
      saplingDuesPaise: r(1000),
      transportPaise: r(500),
    });
    expect(result.netPayablePaise).toBe(r(6500));
    expect(result.farmerOwes).toBe(false);
    expect(result.absoluteAmountPaise).toBe(r(6500));
  });

  it('computes NEGATIVE net when deductions exceed veg (farmer owes)', () => {
    const result = calcSettlement({
      vegAmountPaise: r(2000),
      advancesPaise: r(5000),
      saplingDuesPaise: r(1000),
      transportPaise: r(200),
    });
    // net = 2000 - 5000 - 1000 - 200 = -4200
    expect(result.netPayablePaise).toBe(r(-4200));
    expect(result.farmerOwes).toBe(true);
    expect(result.absoluteAmountPaise).toBe(r(4200));
  });

  it('returns zero when everything nets out exactly', () => {
    const result = calcSettlement({
      vegAmountPaise: r(5000),
      advancesPaise: r(3000),
      saplingDuesPaise: r(1500),
      transportPaise: r(500),
    });
    expect(result.netPayablePaise).toBe(0);
    expect(result.farmerOwes).toBe(false);
    expect(result.absoluteAmountPaise).toBe(0);
  });

  it('handles zero transport charges', () => {
    const result = calcSettlement({
      vegAmountPaise: r(5000),
      advancesPaise: r(1000),
      saplingDuesPaise: r(500),
      transportPaise: 0,
    });
    expect(result.netPayablePaise).toBe(r(3500));
  });

  it('handles all zeros', () => {
    const result = calcSettlement({
      vegAmountPaise: 0,
      advancesPaise: 0,
      saplingDuesPaise: 0,
      transportPaise: 0,
    });
    expect(result.netPayablePaise).toBe(0);
    expect(result.farmerOwes).toBe(false);
  });

  it('handles large numbers', () => {
    const result = calcSettlement({
      vegAmountPaise: 999_999_900, // ₹99,99,999
      advancesPaise: 500_000_00,   // ₹5 lakh
      saplingDuesPaise: 100_000_00, // ₹1 lakh
      transportPaise: 50_000_00,   // ₹50,000
    });
    const expected = 999_999_900 - 500_000_00 - 100_000_00 - 50_000_00;
    expect(result.netPayablePaise).toBe(expected);
    expect(result.farmerOwes).toBe(false);
  });

  it('throws for negative vegAmount', () => {
    expect(() =>
      calcSettlement({ vegAmountPaise: -1, advancesPaise: 0, saplingDuesPaise: 0, transportPaise: 0 }),
    ).toThrow(RangeError);
  });

  it('throws for negative advances', () => {
    expect(() =>
      calcSettlement({ vegAmountPaise: 0, advancesPaise: -1, saplingDuesPaise: 0, transportPaise: 0 }),
    ).toThrow(RangeError);
  });

  it('throws for negative transport', () => {
    expect(() =>
      calcSettlement({ vegAmountPaise: 0, advancesPaise: 0, saplingDuesPaise: 0, transportPaise: -1 }),
    ).toThrow(RangeError);
  });
});

// ---------------------------------------------------------------------------
// 4. calcPartialPayment  (carry-forward)
// ---------------------------------------------------------------------------

describe('calcPartialPayment', () => {
  it('marks as fully settled when payment equals due', () => {
    const result = calcPartialPayment(r(5000), r(5000));
    expect(result.paidPaise).toBe(r(5000));
    expect(result.carryForwardPaise).toBe(0);
    expect(result.fullySettled).toBe(true);
  });

  it('computes carry-forward for partial payment', () => {
    const result = calcPartialPayment(r(5000), r(3000));
    expect(result.paidPaise).toBe(r(3000));
    expect(result.carryForwardPaise).toBe(r(2000));
    expect(result.fullySettled).toBe(false);
  });

  it('handles overpayment — carry-forward is 0, fully settled', () => {
    // Farmer pays more than they owe — carry-forward is 0 (we don't track overpayment here)
    const result = calcPartialPayment(r(3000), r(5000));
    expect(result.paidPaise).toBe(r(3000));  // only 3000 goes towards the due
    expect(result.carryForwardPaise).toBe(0);
    expect(result.fullySettled).toBe(true);
  });

  it('handles zero due', () => {
    const result = calcPartialPayment(0, r(1000));
    expect(result.paidPaise).toBe(0);
    expect(result.carryForwardPaise).toBe(0);
    expect(result.fullySettled).toBe(true);
  });

  it('handles zero payment', () => {
    const result = calcPartialPayment(r(5000), 0);
    expect(result.paidPaise).toBe(0);
    expect(result.carryForwardPaise).toBe(r(5000));
    expect(result.fullySettled).toBe(false);
  });

  it('handles both zero', () => {
    const result = calcPartialPayment(0, 0);
    expect(result.paidPaise).toBe(0);
    expect(result.carryForwardPaise).toBe(0);
    expect(result.fullySettled).toBe(true);
  });

  it('throws for negative due', () => {
    expect(() => calcPartialPayment(-1, 100)).toThrow(RangeError);
  });

  it('throws for negative payment', () => {
    expect(() => calcPartialPayment(100, -1)).toThrow(RangeError);
  });
});

// ---------------------------------------------------------------------------
// 5. Conversion helpers
// ---------------------------------------------------------------------------

describe('rupeesToPaise', () => {
  it('converts whole rupees correctly', () => {
    expect(rupeesToPaise(1)).toBe(100);
    expect(rupeesToPaise(100)).toBe(10_000);
    expect(rupeesToPaise(0)).toBe(0);
  });

  it('converts rupees with paise correctly', () => {
    expect(rupeesToPaise(1.5)).toBe(150);
    expect(rupeesToPaise(1.99)).toBe(199);
    expect(rupeesToPaise(0.01)).toBe(1);
  });

  it('rounds sub-paisa values', () => {
    // ₹1.001 → 100.1 paise → rounds to 100
    expect(rupeesToPaise(1.001)).toBe(100);
    // ₹1.005 → 100.5 → rounds to 101
    expect(rupeesToPaise(1.005)).toBe(101);
  });

  it('handles large amounts', () => {
    expect(rupeesToPaise(99_999)).toBe(9_999_900);
  });
});

describe('paiseToRupees', () => {
  it('converts paise to rupees', () => {
    expect(paiseToRupees(100)).toBe(1);
    expect(paiseToRupees(150)).toBe(1.5);
    expect(paiseToRupees(0)).toBe(0);
  });

  it('round-trips correctly for whole rupees', () => {
    const original = 5000_00; // ₹5000 in paise
    expect(rupeesToPaise(paiseToRupees(original))).toBe(original);
  });
});

// ---------------------------------------------------------------------------
// 6. Full scenario tests (spec examples)
// ---------------------------------------------------------------------------

describe('Full scenario: farmer with mixed transactions across a season', () => {
  it('scenario A — profitable season, partially settled', () => {
    // Ramu sold vegetables worth ₹25,000
    // Got advances: ₹3,000 + ₹2,000
    // Got saplings: 200 tomato @ ₹3 = ₹600 (not paid in cash)
    // Made a recovery payment of ₹1,000
    // Settlement of ₹8,000 already paid to him
    const veg: VegetableCredit[] = [
      { amountPaise: r(15000) },
      { amountPaise: r(10000) },
    ];
    const payments: PaymentRecord[] = [
      { type: 'advance', amountPaise: r(3000) },
      { type: 'advance', amountPaise: r(2000) },
      { type: 'recovery', amountPaise: r(1000) },
      { type: 'settlement', amountPaise: r(8000) },
    ];
    const saplings: SaplingRecord[] = [
      { totalPaise: calcSaplingTotal(200, 300), paidInCash: false },
    ];

    const balance = calcFarmerBalance(veg, payments, saplings);
    // veg = 25000
    // advances = 5000
    // saplings = 60 (200×3 = 600 paise = ₹6)
    // recovered = 1000
    // settled = 8000
    // net = 25000 - 5000 - 600 + 1000 - 8000 = 12400 (we still owe him ₹124.00... wait)
    // in paise: 25000_00 - 5000_00 - 60000 + 1000_00 - 8000_00
    // 2_500_000 - 500_000 - 60_000 + 100_000 - 800_000 = 1_240_000 paise = ₹12,400
    expect(balance.vegetableAmountPaise).toBe(r(25000));
    expect(balance.totalAdvancePaise).toBe(r(5000));
    expect(balance.totalSaplingDuePaise).toBe(calcSaplingTotal(200, 300));
    expect(balance.totalRecoveredPaise).toBe(r(1000));
    expect(balance.totalSettledPaise).toBe(r(8000));
    expect(balance.netBalancePaise).toBe(r(25000) - r(5000) - calcSaplingTotal(200, 300) + r(1000) - r(8000));
  });

  it('scenario B — farmer owes more than earned (bad season, heavy advances)', () => {
    // Priya got ₹8,000 in advances but only sold ₹4,000 worth
    // Also has ₹2,000 sapling dues
    const veg: VegetableCredit[] = [{ amountPaise: r(4000) }];
    const payments: PaymentRecord[] = [{ type: 'advance', amountPaise: r(8000) }];
    const saplings: SaplingRecord[] = [{ totalPaise: r(2000), paidInCash: false }];

    const balance = calcFarmerBalance(veg, payments, saplings);
    // net = 4000 - 8000 - 2000 + 0 - 0 = -6000 (Priya owes us ₹6,000)
    expect(balance.netBalancePaise).toBe(r(-6000));

    // Now settle: veg=4000, advances=8000, saplings=2000, transport=200
    const settlement = calcSettlement({
      vegAmountPaise: r(4000),
      advancesPaise: r(8000),
      saplingDuesPaise: r(2000),
      transportPaise: r(200),
    });
    expect(settlement.farmerOwes).toBe(true);
    expect(settlement.netPayablePaise).toBe(r(-6200));
    expect(settlement.absoluteAmountPaise).toBe(r(6200));

    // Partial payment: she pays back ₹2,000 now, rest carries forward
    const partial = calcPartialPayment(r(6200), r(2000));
    expect(partial.paidPaise).toBe(r(2000));
    expect(partial.carryForwardPaise).toBe(r(4200));
    expect(partial.fullySettled).toBe(false);
  });
});
