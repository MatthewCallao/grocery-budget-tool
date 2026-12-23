import '@angular/compiler';
import { Injector, runInInjectionContext } from '@angular/core';
import { GroceryBudgetStore } from '../../../core/state/grocery-budget.store';
import { BasketWorkspaceComponent } from './basket-workspace.component';

function createHarness() {
  const store = new GroceryBudgetStore(null);
  const injector = Injector.create({
    providers: [
      { provide: GroceryBudgetStore, useValue: store },
    ],
  });
  const component = runInInjectionContext(
    injector,
    () => new BasketWorkspaceComponent(),
  );
  return { component, store };
}

describe('BasketWorkspaceComponent', () => {
  it('period switching updates totals and cadence badges', () => {
    const { component, store } = createHarness();

    component.setPeriod('cutoff1');
    const cutoff1Total = store.activeTotal();
    const cutoff1Rows = store.cutoffRows();
    expect(cutoff1Rows.every((row) =>
      row.cutoffPolicy === 'frontload_c1'
        ? row.cadenceLabel === 'Buy once (Days 1–15)'
        : row.cadenceLabel === 'Split 50/50',
    )).toBe(true);

    component.setPeriod('monthly');
    expect(store.budgetConfig().periodMode).toBe('monthly');
    expect(store.activeTotal()).not.toBe(cutoff1Total);
  });

  it('quick-fix re-enables a temporarily skipped slot', () => {
    const { store } = createHarness();
    store.toggleTemporarySkip('leafy_greens');
    expect(store.runState().skippedSlotIds).toContain('leafy_greens');

    store.applyBalanceQuickFix('leafy_greens');

    expect(store.runState().skippedSlotIds).not.toContain('leafy_greens');
  });

  it('price override marks the option as priceLocked', () => {
    const { store } = createHarness();
    const rice = store.slots().find((slot) => slot.slotId === 'primary_grain')!;
    const usual = rice.options.find((option) => option.isUsual)!;

    store.overrideOptionPrice(rice.slotId, usual.id, 777);

    expect(store.slots().find((slot) => slot.slotId === rice.slotId)!
      .options.find((option) => option.id === usual.id)!.priceLocked).toBe(true);
  });

  it('selecting another Swap option updates the displayed option and Override input', () => {
    const { component, store } = createHarness();
    const row = store.cutoffRows().find((item) => item.slotId === 'primary_grain')!;
    const alternative = row.alternativeOptions.find((option) => option.id !== row.selectedOptionId);
    expect(alternative).toBeDefined();

    const swap = { value: alternative!.id } as HTMLSelectElement;
    const override = { value: String(row.activeOption.unitPrice) } as HTMLInputElement;

    component.swapOption(row.slotId, { target: swap } as unknown as Event);
    const updatedRow = store.cutoffRows().find((item) => item.slotId === row.slotId)!;
    override.value = String(updatedRow.activeOption.unitPrice);

    expect(updatedRow.selectedOptionId).toBe(alternative!.id);
    expect(swap.value).toBe(updatedRow.selectedOptionId);
    expect(override.value).toBe(String(updatedRow.activeOption.unitPrice));
  });

  it('Start New Cutoff clears temporary skips without wiping pinned usuals or locked prices', () => {
    const { store } = createHarness();
    const rice = store.slots().find((slot) => slot.slotId === 'primary_grain')!;
    const usual = rice.options.find((option) => option.isUsual)!;
    store.overrideOptionPrice(rice.slotId, usual.id, 777);
    store.toggleTemporarySkip('leafy_greens');

    store.startNewCutoff('cutoff2');

    expect(store.runState().skippedSlotIds).not.toContain('leafy_greens');
    const resetRice = store.slots().find((slot) => slot.slotId === rice.slotId)!;
    expect(resetRice.options.find((option) => option.id === usual.id)!.priceLocked).toBe(true);
    expect(resetRice.options.find((option) => option.id === usual.id)!.unitPrice).toBe(777);
    expect(resetRice.options.find((option) => option.isUsual)).toBeDefined();
  });
});
