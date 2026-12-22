import '@angular/compiler';
import { Injector, runInInjectionContext } from '@angular/core';
import { Router } from '@angular/router';
import { GroceryBudgetStore } from '../../../core/state/grocery-budget.store';
import { QuickPickStepComponent } from './quick-pick-step.component';

function createHarness() {
  const store = new GroceryBudgetStore(null);
  const injector = Injector.create({
    providers: [
      { provide: GroceryBudgetStore, useValue: store },
      { provide: Router, useValue: { navigateByUrl: vi.fn() } },
    ],
  });
  const component = runInInjectionContext(
    injector,
    () => new QuickPickStepComponent(),
  );
  return { component, store };
}

describe('QuickPickStepComponent', () => {
  it('toggling a usual chip updates GroceryBudgetStore', () => {
    const { component, store } = createHarness();
    const rice = store.slots().find((slot) => slot.slotId === 'primary_grain')!;
    const option = rice.options.find((item) => item.id !== rice.selectedOptionId)!;

    component.toggleUsual(rice.slotId, option.id);

    expect(store.slots().find((slot) => slot.slotId === rice.slotId)!.selectedOptionId)
      .toBe(option.id);
  });

  it('adding a custom item creates a pinned, price-locked usual', () => {
    const { component, store } = createHarness();
    const produceSlot = store.slots().find((slot) => slot.category === 'produce')!;
    component.customCategory.set('produce');
    component.customSlotId.set(produceSlot.slotId);
    component.customName.set('  Sigarilyas  ');
    component.customPrice.set(80);
    component.customUnitLabel.set('kg');

    component.submitCustomItem();

    const produce = store.slots().find((slot) => slot.category === 'produce')!;
    const custom = produce.options.find((option) => option.isCustom)!;
    expect(custom.name).toBe('Sigarilyas');
    expect(custom.unitPrice).toBe(80);
    expect(custom.isCustom).toBe(true);
    expect(custom.isUsual).toBe(true);
    expect(custom.priceLocked).toBe(true);
    expect(produce.selectedOptionId).toBe(custom.id);
  });

  it('adding a custom item targets the selected seafood slot', () => {
    const { component, store } = createHarness();
    component.customCategory.set('protein');
    component.customSlotId.set('seafood');
    component.customName.set('Squid');
    component.customPrice.set(250);
    component.customUnitLabel.set('kg');

    component.submitCustomItem();

    const chicken = store.slots().find((slot) => slot.slotId === 'poultry')!;
    const seafood = store.slots().find((slot) => slot.slotId === 'seafood')!;
    const custom = seafood.options.find((option) => option.name === 'Squid')!;

    expect(chicken.options.some((option) => option.name === 'Squid')).toBe(false);
    expect(custom).toBeDefined();
    expect(custom.isCustom).toBe(true);
    expect(custom.isUsual).toBe(true);
    expect(custom.priceLocked).toBe(true);
  });

  it('hides infant formula slots when showInfantSlots is false', () => {
    const { component, store } = createHarness();
    store.applyPreset('solo');

    expect(component.validationStatus().showInfantSlots).toBe(false);
    expect(component.slotGroups().flatMap((group) => group.slots)
      .every((slot) => slot.multiplierBucket !== 'infant_items')).toBe(true);
  });

  it('reset to recommended preserves priceLocked overrides', () => {
    const { component, store } = createHarness();
    const rice = store.slots().find((slot) => slot.slotId === 'primary_grain')!;
    const usual = rice.options.find((option) => option.isUsual)!;
    store.overrideOptionPrice(rice.slotId, usual.id, 777);

    component.resetUsuals();

    const resetRice = store.slots().find((slot) => slot.slotId === rice.slotId)!;
    const resetUsual = resetRice.options.find((option) => option.id === usual.id)!;
    expect(resetUsual.priceLocked).toBe(true);
    expect(resetUsual.unitPrice).toBe(777);
  });

  it('quick pin pins the selected option and removes the slot from gap checks', () => {
    const { component, store } = createHarness();
    const rice = store.slots().find((slot) => slot.slotId === 'primary_grain')!;
    const alternative = rice.options.find((option) => option.id !== rice.selectedOptionId)!;

    store.selectSlotOption(rice.slotId, alternative.id);
    store.overrideOptionPrice(rice.slotId, alternative.id, 777);
    expect(store.gapCheckSlots().some((gap) => gap.slotId === rice.slotId)).toBe(true);

    component.quickPin(rice.slotId);

    const updatedRice = store.slots().find((slot) => slot.slotId === rice.slotId)!;
    const pinned = updatedRice.options.find((option) => option.id === alternative.id)!;
    expect(updatedRice.selectedOptionId).toBe(alternative.id);
    expect(pinned.isUsual).toBe(true);
    expect(pinned.priceLocked).toBe(true);
    expect(pinned.unitPrice).toBe(777);
    expect(store.gapCheckSlots().some((gap) => gap.slotId === rice.slotId)).toBe(false);
  });
});
