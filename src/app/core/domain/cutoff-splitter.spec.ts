import { cadenceLabelFor, splitMonthlyQty } from './cutoff-splitter';

describe('cadenceLabelFor', () => {
  it("maps frontload_c1 to 'Buy once (Days 1–15)'", () => {
    expect(cadenceLabelFor('frontload_c1')).toBe('Buy once (Days 1–15)');
  });

  it("maps split_even to 'Split 50/50'", () => {
    expect(cadenceLabelFor('split_even')).toBe('Split 50/50');
  });
});

describe('splitMonthlyQty — split_even', () => {
  it('splits an even quantity in half', () => {
    expect(splitMonthlyQty(10, 'split_even')).toEqual({ cutoff1: 5, cutoff2: 5 });
  });

  it('rounds odd quantities up on Cutoff 1', () => {
    expect(splitMonthlyQty(15, 'split_even')).toEqual({ cutoff1: 8, cutoff2: 7 });
    expect(splitMonthlyQty(7, 'split_even')).toEqual({ cutoff1: 4, cutoff2: 3 });
  });

  it('always reconciles: cutoff1 + cutoff2 === monthlyQty', () => {
    for (let qty = 1; qty <= 30; qty++) {
      const { cutoff1, cutoff2 } = splitMonthlyQty(qty, 'split_even');
      expect(cutoff1).toBe(Math.ceil(qty / 2));
      expect(cutoff1 + cutoff2).toBe(qty);
    }
  });

  it('reconciles a 15 kg rice split as 8 + 7', () => {
    const rice = splitMonthlyQty(15, 'split_even');
    expect(rice.cutoff1).toBe(8);
    expect(rice.cutoff2).toBe(7);
    expect(rice.cutoff1 + rice.cutoff2).toBe(15);
  });

  it('splits a 0 quantity to 0 + 0', () => {
    expect(splitMonthlyQty(0, 'split_even')).toEqual({ cutoff1: 0, cutoff2: 0 });
  });
});

describe('splitMonthlyQty — frontload_c1', () => {
  it('puts the full monthly quantity in Cutoff 1 and 0 in Cutoff 2', () => {
    expect(splitMonthlyQty(15, 'frontload_c1')).toEqual({ cutoff1: 15, cutoff2: 0 });
    expect(splitMonthlyQty(2, 'frontload_c1')).toEqual({ cutoff1: 2, cutoff2: 0 });
  });

  it('reconciles to monthlyQty for frontloaded items too', () => {
    const { cutoff1, cutoff2 } = splitMonthlyQty(9, 'frontload_c1');
    expect(cutoff1 + cutoff2).toBe(9);
  });
});
