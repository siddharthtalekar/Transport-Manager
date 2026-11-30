import {
  computeItemAmountPaise,
  computeQualityAmountPaise,
  getNextTripStatus,
  summarizeTripItems,
} from '../../features/trips/tripCalculations';

describe('tripCalculations', () => {
  describe('getNextTripStatus', () => {
    it('follows draft -> loaded -> sold -> settled -> null', () => {
      expect(getNextTripStatus('draft')).toBe('loaded');
      expect(getNextTripStatus('loaded')).toBe('sold');
      expect(getNextTripStatus('sold')).toBe('settled');
      expect(getNextTripStatus('settled')).toBeNull();
    });
  });

  describe('computeItemAmountPaise', () => {
    it('computes integer paise product', () => {
      expect(computeItemAmountPaise(25, 45000)).toBe(1_125_000); // 25 * ₹450
      expect(computeItemAmountPaise(10, 0)).toBe(0);
    });

    it('throws on negative inputs', () => {
      expect(() => computeItemAmountPaise(-1, 100)).toThrow(RangeError);
      expect(() => computeItemAmountPaise(5, -100)).toThrow(RangeError);
    });
  });

  describe('computeQualityAmountPaise', () => {
    it('computes combined total for big and small crates with separate rates', () => {
      // 20 big @ ₹450 (45000) + 10 small @ ₹250 (25000) = 900_000 + 250_000 = 1_150_000
      expect(computeQualityAmountPaise(20, 45000, 10, 25000)).toBe(1_150_000);
    });

    it('handles zero small crates', () => {
      expect(computeQualityAmountPaise(15, 40000, 0, 0)).toBe(600_000);
    });
  });

  describe('summarizeTripItems', () => {
    it('aggregates crates, amounts, and bhada by vegetable and by farmer', () => {
      const summary = summarizeTripItems([
        {
          farmerId: 'f1',
          farmerName: 'Ramu',
          farmerVillage: 'Pimpalgaon',
          vegetableId: 'v1',
          vegetableName: 'Tomato',
          crates: 20,
          amountPaise: 800_000,
          bhadaPaise: 40_000, // 20 * ₹20
        },
        {
          farmerId: 'f2',
          farmerName: 'Sita',
          farmerVillage: 'Ozar',
          vegetableId: 'v1',
          vegetableName: 'Tomato',
          crates: 10,
          amountPaise: 400_000,
          bhadaPaise: 20_000, // 10 * ₹20
        },
        {
          farmerId: 'f1',
          farmerName: 'Ramu',
          farmerVillage: 'Pimpalgaon',
          vegetableId: 'v2',
          vegetableName: 'Onion',
          crates: 15,
          amountPaise: 450_000,
          bhadaPaise: 30_000, // 15 * ₹20
        },
      ]);

      expect(summary.totalCrates).toBe(45);
      expect(summary.totalAmountPaise).toBe(1_650_000);
      expect(summary.totalBhadaPaise).toBe(90_000);

      expect(summary.byVegetable).toHaveLength(2);
      expect(summary.byVegetable[0]).toEqual({
        vegetableId: 'v1',
        vegetableName: 'Tomato',
        totalCrates: 30,
        totalAmountPaise: 1_200_000,
        totalBhadaPaise: 60_000,
      });
      expect(summary.byVegetable[1]).toEqual({
        vegetableId: 'v2',
        vegetableName: 'Onion',
        totalCrates: 15,
        totalAmountPaise: 450_000,
        totalBhadaPaise: 30_000,
      });

      expect(summary.byFarmer).toHaveLength(2);
      expect(summary.byFarmer[0]).toEqual({
        farmerId: 'f1',
        farmerName: 'Ramu',
        farmerVillage: 'Pimpalgaon',
        totalCrates: 35,
        totalAmountPaise: 1_250_000,
        totalBhadaPaise: 70_000,
      });
    });

    it('handles empty item list', () => {
      const summary = summarizeTripItems([]);
      expect(summary.totalCrates).toBe(0);
      expect(summary.totalAmountPaise).toBe(0);
      expect(summary.totalBhadaPaise).toBe(0);
      expect(summary.byVegetable).toEqual([]);
      expect(summary.byFarmer).toEqual([]);
    });
  });
});
