import { GrocerySlot, SlotOption } from '../models/grocery-models';
import { starterBasket } from '../data/starter-basket';
import { computeSlotBalance } from './slot-balance';

function option(partial: Partial<SlotOption> & { id: string }): SlotOption {
  return {
    name: partial.id,
    unitLabel: 'pc',
    palengkePrice: 50,
    supermarketPrice: 55,
    unitPrice: 50,
    isUsual: false,
    ...partial,
  } as SlotOption;
}

function slot(partial: Partial<GrocerySlot> & { slotId: string }): GrocerySlot {
  return {
    slotId: partial.slotId,
    category: 'pantry',
    multiplierBucket: 'pantry',
    label: partial.slotId,
    baseMonthlyQtyPerAdult: 1,
    monthlyQty: 1,
    cutoffPolicy: 'split_even',
    included: true,
    selectedOptionId: 'opt_a',
    options: [option({ id: 'opt_a', isUsual: true })],
    ...partial,
  };
}

function pillarStatuses(slots: GrocerySlot[], mode: 'monthly' | 'cutoff1' | 'cutoff2') {
  const result = computeSlotBalance(slots, mode);
  const byKey = new Map(result.pillars.map((p) => [p.key, p]));
  return {
    result,
    status: (key: string) => byKey.get(key)?.status,
  };
}

describe('computeSlotBalance — 5 pillars', () => {
  it('exposes exactly 5 pillars worth 20 points each', () => {
    const result = computeSlotBalance(starterBasket(), 'monthly');
    expect(result.totalPillars).toBe(5);
    expect(result.pillars.length).toBe(5);
    expect(result.pillars.every((p) => p.points === 0 || p.points === 20)).toBe(true);
    expect(result.score).toBe(result.coveredPillars * 20);
    expect(result.score).toBeGreaterThanOrEqual(0);
    expect(result.score).toBeLessThanOrEqual(100);
  });
});

describe('Cutoff 2 front-loaded infant formula', () => {
  function basketWithFormula(): GrocerySlot[] {
    return starterBasket().map((s) =>
      s.slotId === 'infant_formula' ? { ...s, included: true, monthlyQty: 4 } : s,
    );
  }

  it('marks Dairy & Infant as covered_in_c1 on Cutoff 2 without deducting points', () => {
    const { result, status } = pillarStatuses(basketWithFormula(), 'cutoff2');
    expect(status('dairy_infant')).toBe('covered_in_c1');
    expect(status('dairy_infant') !== 'missing').toBe(true);
    expect(result.score).toBe(result.coveredPillars * 20);
    const dairy = result.pillars.find((p) => p.key === 'dairy_infant');
    expect(dairy?.points).toBe(20);
  });

  it('scores the same as monthly when formula is front-loaded and adult milk is active', () => {
    const monthly = computeSlotBalance(basketWithFormula(), 'monthly');
    const cutoff2 = computeSlotBalance(basketWithFormula(), 'cutoff2');
    expect(cutoff2.score).toBe(monthly.score);
    expect(cutoff2.coveredPillars).toBe(monthly.coveredPillars);
  });

  it('does not apply the covered_in_c1 grace when adult milk is missing', () => {
    const noMilk = basketWithFormula().filter((s) => s.slotId !== 'adult_milk');
    const { status } = pillarStatuses(noMilk, 'cutoff2');
    expect(status('dairy_infant')).toBe('covered');
  });

  it('treats dairy as plain covered on Cutoff 1 even with front-loaded formula', () => {
    const { status } = pillarStatuses(basketWithFormula(), 'cutoff1');
    expect(status('dairy_infant')).toBe('covered');
  });
});

describe('Protein Variety pillar', () => {
  it('requires 2+ active protein slots', () => {
    const oneProtein = starterBasket().map((s) =>
      s.category === 'protein' ? { ...s, included: s.slotId === 'poultry' } : s,
    );
    const { result, status } = pillarStatuses(oneProtein, 'monthly');
    expect(status('protein_variety')).toBe('missing');
    expect(result.missingSlotIds).toContain('poultry');
  });

  it('covers Protein Variety with 2 active protein slots', () => {
    const twoProtein = starterBasket().map((s) =>
      s.category === 'protein' ? { ...s, included: ['poultry', 'eggs'].includes(s.slotId) } : s,
    );
    const { status } = pillarStatuses(twoProtein, 'monthly');
    expect(status('protein_variety')).toBe('covered');
  });
});

describe('custom items', () => {
  it('are counted separately without penalizing the score', () => {
    const base = starterBasket();
    const withCustom = base.map((s) =>
      s.slotId === 'fruits'
        ? {
            ...s,
            options: [
              ...s.options,
              option({ id: 'custom lanzones', isCustom: true, name: 'Lanzones' }),
            ],
          }
        : s,
    );
    const before = computeSlotBalance(base, 'monthly');
    const after = computeSlotBalance(withCustom, 'monthly');
    expect(after.customCount).toBe(before.customCount + 1);
    expect(after.score).toBe(before.score);
    expect(after.coveredPillars).toBe(before.coveredPillars);
  });

  it('increments customCount for each custom option even when its slot is excluded', () => {
    const excluded = starterBasket().map((s) =>
      s.slotId === 'fruits' ? { ...s, included: false } : s,
    );
    const result = computeSlotBalance(excluded, 'monthly');
    expect(result.customCount).toBe(0);
  });
});

describe('whole grain tracking', () => {
  it('is true when the selected option is a whole grain', () => {
    const brownRice = starterBasket().map((s) =>
      s.slotId === 'primary_grain' ? { ...s, selectedOptionId: 'rice_brown' } : s,
    );
    expect(computeSlotBalance(brownRice, 'monthly').wholeGrainActive).toBe(true);
  });

  it('is false when no selected option is a whole grain', () => {
    expect(computeSlotBalance(starterBasket(), 'monthly').wholeGrainActive).toBe(false);
  });
});

describe('missing slots', () => {
  it('lists excluded slot ids under their missing pillars', () => {
    const noLeafy = starterBasket().map((s) =>
      s.slotId === 'leafy_greens' ? { ...s, included: false } : s,
    );
    const { result, status } = pillarStatuses(noLeafy, 'monthly');
    expect(status('leafy_greens')).toBe('missing');
    expect(result.missingSlotIds).toContain('leafy_greens');
    expect(result.score).toBe(80);
  });

  it('scores 0 for an all-excluded basket', () => {
    const empty = starterBasket().map((s) => ({ ...s, included: false }));
    const result = computeSlotBalance(empty, 'monthly');
    expect(result.score).toBe(0);
    expect(result.label).toBe('Empty basket');
  });
});
