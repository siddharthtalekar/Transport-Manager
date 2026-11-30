/**
 * Pure domain helpers for Trips: amount computation, status flow, and summaries.
 * All money values are integer paise.
 */

export type TripStatus = 'draft' | 'loaded' | 'sold' | 'settled';

export const TRIP_STATUS_FLOW: readonly TripStatus[] = [
  'draft',
  'loaded',
  'sold',
  'settled',
] as const;

export function getNextTripStatus(current: TripStatus): TripStatus | null {
  const idx = TRIP_STATUS_FLOW.indexOf(current);
  if (idx === -1 || idx >= TRIP_STATUS_FLOW.length - 1) return null;
  return TRIP_STATUS_FLOW[idx + 1] ?? null;
}

/** Integer paise computation: crates * ratePerCratePaise */
export function computeItemAmountPaise(crates: number, ratePerCratePaise: number): number {
  if (crates < 0 || ratePerCratePaise < 0) {
    throw new RangeError('crates and ratePerCratePaise must be >= 0');
  }
  return Math.round(crates) * Math.round(ratePerCratePaise);
}

/** Compute total amount in paise across Big and Small vegetable qualities */
export function computeQualityAmountPaise(
  bigCrates: number,
  bigRatePaise: number,
  smallCrates: number,
  smallRatePaise: number,
): number {
  return (
    computeItemAmountPaise(bigCrates, bigRatePaise) +
    computeItemAmountPaise(smallCrates, smallRatePaise)
  );
}

export interface TripItemSummaryInput {
  farmerId: string;
  farmerName: string;
  farmerVillage: string;
  vegetableId: string;
  vegetableName: string;
  crates: number;
  amountPaise: number;
  bhadaPaise?: number;
}

export interface VegetableSummary {
  vegetableId: string;
  vegetableName: string;
  totalCrates: number;
  totalAmountPaise: number;
  totalBhadaPaise: number;
}

export interface FarmerSummary {
  farmerId: string;
  farmerName: string;
  farmerVillage: string;
  totalCrates: number;
  totalAmountPaise: number;
  totalBhadaPaise: number;
}

export interface TripSummary {
  totalCrates: number;
  totalAmountPaise: number;
  totalBhadaPaise: number;
  byVegetable: VegetableSummary[];
  byFarmer: FarmerSummary[];
}

export function summarizeTripItems(items: TripItemSummaryInput[]): TripSummary {
  const vegMap = new Map<string, VegetableSummary>();
  const farmerMap = new Map<string, FarmerSummary>();
  let totalCrates = 0;
  let totalAmountPaise = 0;
  let totalBhadaPaise = 0;

  for (const item of items) {
    const bhada = item.bhadaPaise ?? 0;
    totalCrates += item.crates;
    totalAmountPaise += item.amountPaise;
    totalBhadaPaise += bhada;

    const existingVeg = vegMap.get(item.vegetableId);
    if (existingVeg) {
      existingVeg.totalCrates += item.crates;
      existingVeg.totalAmountPaise += item.amountPaise;
      existingVeg.totalBhadaPaise += bhada;
    } else {
      vegMap.set(item.vegetableId, {
        vegetableId: item.vegetableId,
        vegetableName: item.vegetableName,
        totalCrates: item.crates,
        totalAmountPaise: item.amountPaise,
        totalBhadaPaise: bhada,
      });
    }

    const existingFarmer = farmerMap.get(item.farmerId);
    if (existingFarmer) {
      existingFarmer.totalCrates += item.crates;
      existingFarmer.totalAmountPaise += item.amountPaise;
      existingFarmer.totalBhadaPaise += bhada;
    } else {
      farmerMap.set(item.farmerId, {
        farmerId: item.farmerId,
        farmerName: item.farmerName,
        farmerVillage: item.farmerVillage,
        totalCrates: item.crates,
        totalAmountPaise: item.amountPaise,
        totalBhadaPaise: bhada,
      });
    }
  }

  return {
    totalCrates,
    totalAmountPaise,
    totalBhadaPaise,
    byVegetable: Array.from(vegMap.values()).sort((a, b) => b.totalCrates - a.totalCrates),
    byFarmer: Array.from(farmerMap.values()).sort((a, b) => b.totalCrates - a.totalCrates),
  };
}
