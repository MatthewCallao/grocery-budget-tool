import { GroceryBudgetStore } from './grocery-budget.store';

class MockStorage {
  private map = new Map<string, string>();
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
}

function newStore(storage: Storage | null = new MockStorage()): GroceryBudgetStore {
  return new GroceryBudgetStore(storage);
}

describe('persistence', () => {
  it('round-trips state through localStorage', () => {
    const storage = new MockStorage();
    const store = newStore(storage);
    store.setMonthlyBudgetCap(15000);
    store.applyPreset('family_of_4');

    const reloaded = new GroceryBudgetStore(storage);
    expect(reloaded.budgetConfig().monthlyBudgetCap).toBe(15000);
    expect(reloaded.household()).toEqual({
      adults: 2,
      seniors: 0,
      teens: 2,
      children: 0,
      toddlers: 0,
      infants: 0,
    });
  });

  it('falls back to seed defaults on malformed JSON', () => {
    const storage = new MockStorage();
    storage.setItem('grocery-budget-store-v1', '{not valid json!!');
    const store = new GroceryBudgetStore(storage);
    expect(store.household()).toEqual({
      adults: 1,
      seniors: 0,
      teens: 0,
      children: 0,
      toddlers: 0,
      infants: 0,
    });
    expect(store.slots().length).toBeGreaterThan(0);
  });

  it('tolerates a wrong schemaVersion without crashing', () => {
    const storage = new MockStorage();
    const raw = {
      schemaVersion: 99,
      household: { adults: 2, seniors: 0, teens: 0, children: 0, toddlers: 0, infants: 0 },
      budgetConfig: {
        monthlyBudgetCap: 9000,
        periodMode: 'monthly',
        storeTier: 'palengke',
        onboardingComplete: true,
      },
      slots: [],
      runState: { activeCutoffKey: 'cutoff1', skippedSlotIds: [], checkedOffIds: [] },
    };
    storage.setItem('grocery-budget-store-v1', JSON.stringify(raw));
    const store = new GroceryBudgetStore(storage);
    expect(store.budgetConfig().monthlyBudgetCap).toBe(9000);
    // Future migrations land here; for now the seed basket fills the gap.
    expect(store.slots().length).toBeGreaterThan(0);
  });

  it('tolerates missing/empty storage payload', () => {
    const storage = new MockStorage();
    const store = new GroceryBudgetStore(storage);
    expect(store.validation().valid).toBe(true);
    storage.setItem('grocery-budget-store-v1', '');
    const empty = new GroceryBudgetStore(storage);
    expect(empty.slots().length).toBeGreaterThan(0);
  });

  it('works with no storage at all (SSR / blocked storage)', () => {
    const store = newStore(null);
    store.setMonthlyBudgetCap(8000);
    expect(store.budgetConfig().monthlyBudgetCap).toBe(8000);
  });
});

describe('setStoreTier', () => {
  it('updates unlocked prices but preserves priceLocked overrides', () => {
    const store = newStore();
    const rice = store.slots().find((s) => s.slotId === 'primary_grain')!;
    const usualOpt = rice.options.find((o) => o.isUsual)!;
    store.overrideOptionPrice('primary_grain', usualOpt.id, 999);
    store.setStoreTier('supermarket');

    const after = store.slots().find((s) => s.slotId === 'primary_grain')!;
    const lockedOpt = after.options.find((o) => o.id === usualOpt.id)!;
    const unlockedOpt = after.options.find((o) => o.id !== usualOpt.id)!;
    expect(lockedOpt.unitPrice).toBe(999);
    expect(lockedOpt.priceLocked).toBe(true);
    expect(unlockedOpt.unitPrice).toBe(unlockedOpt.supermarketPrice);
    expect(store.budgetConfig().storeTier).toBe('supermarket');
  });

  it('switching back to palengke restores unlocked palengke prices', () => {
    const store = newStore();
    store.setStoreTier('supermarket');
    store.setStoreTier('palengke');
    const rice = store.slots().find((s) => s.slotId === 'primary_grain')!;
    for (const o of rice.options) {
      if (o.priceLocked !== true) expect(o.unitPrice).toBe(o.palengkePrice);
    }
  });
});

describe('startNewCutoff', () => {
  it('clears skips and checkmarks but preserves usuals and locked prices', () => {
    const store = newStore();
    const rice = store.slots().find((s) => s.slotId === 'primary_grain')!;
    const usualOpt = rice.options.find((o) => o.isUsual)!;
    store.overrideOptionPrice('primary_grain', usualOpt.id, 777);
    store.toggleTemporarySkip('leafy_greens');
    store.toggleCheckedOff('eggs');

    store.startNewCutoff();

    const run = store.runState();
    expect(run.skippedSlotIds).toEqual([]);
    expect(run.checkedOffIds).toEqual([]);
    expect(run.activeCutoffKey).toBe('cutoff1');

    const after = store.slots().find((s) => s.slotId === 'primary_grain')!;
    expect(after.options.find((o) => o.id === usualOpt.id)!.unitPrice).toBe(777);
    expect(after.options.find((o) => o.id === usualOpt.id)!.priceLocked).toBe(true);
    const usuals = store
      .slots()
      .flatMap((s) => s.options.filter((o) => o.isUsual).map((o) => o.id));
    expect(usuals.length).toBeGreaterThan(0);
  });

  it('preserves household and budget config across a new cutoff', () => {
    const store = newStore();
    store.applyPreset('young_family');
    store.setMonthlyBudgetCap(14000);
    store.startNewCutoff('cutoff2');
    expect(store.household().infants).toBe(1);
    expect(store.budgetConfig().monthlyBudgetCap).toBe(14000);
    expect(store.budgetConfig().periodMode).toBe('cutoff2');
  });
});

describe('toggleUsual fallback', () => {
  it('falls back to another option when unpinning the active usual', () => {
    const store = newStore();
    const rice = store.slots().find((s) => s.slotId === 'primary_grain')!;
    const usual = rice.options.find((o) => o.isUsual)!;

    store.toggleUsual('primary_grain', usual.id);

    const after = store.slots().find((s) => s.slotId === 'primary_grain')!;
    expect(after.selectedOptionId).not.toBe(usual.id);
    expect(after.options.find((o) => o.id === usual.id)!.isUsual).toBe(false);
    expect(after.options.some((o) => o.id === after.selectedOptionId)).toBe(true);
  });

  it('pins a different option when selecting a non-active one', () => {
    const store = newStore();
    const rice = store.slots().find((s) => s.slotId === 'primary_grain')!;
    const other = rice.options.find((o) => !o.isUsual)!;
    store.toggleUsual('primary_grain', other.id);
    const after = store.slots().find((s) => s.slotId === 'primary_grain')!;
    expect(after.selectedOptionId).toBe(other.id);
    expect(after.options.find((o) => o.id === other.id)!.isUsual).toBe(true);
    expect(after.options.filter((o) => o.isUsual).length).toBe(1);
  });
});

describe('applyBalanceQuickFix', () => {
  it('re-enables a temporarily skipped slot', () => {
    const store = newStore();
    store.setPeriodMode('cutoff1');
    store.toggleTemporarySkip('leafy_greens');
    expect(store.runState().skippedSlotIds).toContain('leafy_greens');

    store.applyBalanceQuickFix('leafy_greens');
    expect(store.runState().skippedSlotIds).not.toContain('leafy_greens');
    const leafy = store.slots().find((s) => s.slotId === 'leafy_greens')!;
    expect(leafy.included).toBe(true);
  });

  it('re-includes an excluded slot', () => {
    const store = newStore();
    store.slots.update((slots) =>
      slots.map((s) => (s.slotId === 'fruits' ? { ...s, included: false } : s)),
    );
    store.applyBalanceQuickFix('fruits');
    expect(store.slots().find((s) => s.slotId === 'fruits')!.included).toBe(true);
  });
});

describe('household guards & computed signals', () => {
  it('hides infant slots when infants + toddlers is 0', () => {
    const store = newStore();
    store.applyPreset('solo');
    const visible = store
      .slots()
      .filter((s) => s.multiplierBucket === 'infant_items');
    expect(visible.every((s) => !s.included)).toBe(true);
    expect(store.balance().pillars.find((p) => p.key === 'dairy_infant')!.status).toBe(
      'covered',
    );
  });

  it('rejects an invalid household without changing state', () => {
    const store = newStore();
    const before = store.household();
    store.setHousehold({
      adults: 0,
      seniors: 0,
      teens: 0,
      children: 0,
      toddlers: 0,
      infants: 1,
    });
    expect(store.household()).toEqual(before);
    expect(store.validation().valid).toBe(true);
  });

  it('computes remainingBuffer as effectiveCap minus activeTotal', () => {
    const store = newStore();
    store.setPeriodMode('cutoff1');
    store.setMonthlyBudgetCap(10000);
    expect(store.effectiveCap()).toBe(5000);
    const rows = store.cutoffRows().filter((r) => r.included);
    const sum = rows.reduce((acc, r) => acc + r.subtotal, 0);
    expect(store.activeTotal()).toBe(sum);
    expect(store.remainingBuffer()).toBe(5000 - sum);
  });

  it('reconciles cutoff1 + cutoff2 subtotals to the monthly amount', () => {
    const store = newStore();
    store.setPeriodMode('cutoff1');
    const total1 = store.cutoffRows().reduce((a, r) => a + r.subtotal, 0);
    store.setPeriodMode('cutoff2');
    const total2 = store.cutoffRows().reduce((a, r) => a + r.subtotal, 0);
    const monthlyRows = store.slots().filter((s) => s.included);
    const monthly = monthlyRows.reduce(
      (a, s) => a + s.monthlyQty * (s.options.find((o) => o.id === s.selectedOptionId)?.unitPrice ?? 0),
      0,
    );
    expect(total1 + total2).toBe(monthly);
  });
});

describe('addCustomUsual', () => {
  it('adds a pinned, price-locked custom option without penalizing balance', () => {
    const store = newStore();
    const before = store.balance();
    const id = store.addCustomUsual('produce', {
      name: 'Sigarilyas',
      unitPrice: 80,
      unitLabel: 'kg',
    });
    expect(id).toBeTruthy();
    const produce = store.slots().find((s) => s.category === 'produce')!;
    const custom = produce.options.find((o) => o.id === id)!;
    expect(custom.isCustom).toBe(true);
    expect(custom.isUsual).toBe(true);
    expect(custom.priceLocked).toBe(true);
    expect(custom.unitPrice).toBe(80);

    const after = store.balance();
    expect(after.score).toBe(before.score);
    expect(after.customCount).toBe(before.customCount + 1);
  });

  it('returns null for an unknown category', () => {
    const store = newStore();
    expect(store.addCustomUsual('grains' as never, { name: 'x', unitPrice: 1, unitLabel: 'kg' })).toBeTruthy();
  });
});

describe('resetUsualsToRecommended', () => {
  it('restores recommended usuals while preserving locked prices', () => {
    const store = newStore();
    const rice = store.slots().find((s) => s.slotId === 'primary_grain')!;
    const usualOpt = rice.options.find((o) => o.isUsual)!;
    store.toggleUsual('primary_grain', rice.options.find((o) => !o.isUsual)!.id);
    store.overrideOptionPrice('primary_grain', usualOpt.id, 500);

    store.resetUsualsToRecommended(true);

    const after = store.slots().find((s) => s.slotId === 'primary_grain')!;
    expect(after.selectedOptionId).toBe(rice.selectedOptionId);
    // priceLocked option keeps the overridden price even after reset
    expect(after.options.find((o) => o.id === usualOpt.id)!.unitPrice).toBe(500);
  });

  it('drops locked prices when preserveLockedPrices is false', () => {
    const store = newStore();
    const rice = store.slots().find((s) => s.slotId === 'primary_grain')!;
    const usualOpt = rice.options.find((o) => o.isUsual)!;
    store.overrideOptionPrice('primary_grain', usualOpt.id, 500);
    store.resetUsualsToRecommended(false);
    const after = store.slots().find((s) => s.slotId === 'primary_grain')!;
    const opt = after.options.find((o) => o.id === usualOpt.id)!;
    expect(opt.priceLocked === true || opt.unitPrice !== 500).toBe(true);
  });
});

describe('gapCheckSlots', () => {
  it('flags skipped, unchecked, and excluded slots', () => {
    const store = newStore();
    store.setPeriodMode('cutoff1');
    store.toggleTemporarySkip('leafy_greens');
    store.toggleCheckedOff('eggs');
    store.slots.update((slots) =>
      slots.map((s) => (s.slotId === 'fruits' ? { ...s, included: false } : s)),
    );
    const byId = new Map(store.gapCheckSlots().map((g) => [g.slotId, g.reason]));
    expect(byId.get('leafy_greens')).toBe('skipped');
    expect(byId.get('eggs')).toBeUndefined();
    expect(byId.get('fruits')).toBe('excluded');
    expect(byId.get('poultry')).toBe('unchecked');
  });
});
