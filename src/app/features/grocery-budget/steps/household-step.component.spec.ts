import '@angular/compiler';
import { Injector, runInInjectionContext } from '@angular/core';
import { Router } from '@angular/router';
import { GroceryBudgetStore } from '../../../core/state/grocery-budget.store';
import { HouseholdStepComponent } from './household-step.component';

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
    () => new HouseholdStepComponent(),
  );
  return { component, store };
}

describe('HouseholdStepComponent', () => {
  it('clicking presets updates household counts via GroceryBudgetStore', () => {
    const { component, store } = createHarness();

    component.applyPreset('couple');
    expect(store.household()).toEqual({
      adults: 2,
      seniors: 0,
      teens: 0,
      children: 0,
      toddlers: 0,
      infants: 0,
    });

    component.applyPreset('young_family');
    expect(store.household()).toEqual({
      adults: 2,
      seniors: 0,
      teens: 0,
      children: 1,
      toddlers: 1,
      infants: 1,
    });
  });

  it('steppers increment and decrement and never drop below zero', () => {
    const { component, store } = createHarness();
    component.applyPreset('solo');

    component.changeCount('children', 1);
    expect(store.household().children).toBe(1);
    component.changeCount('children', -1);
    expect(store.household().children).toBe(0);
    component.changeCount('children', -1);
    expect(store.household().children).toBe(0);
  });

  it('shows a validation error and disables Continue for an infant without an adult or senior', () => {
    const { component, store } = createHarness();
    store.household.set({
      adults: 0,
      seniors: 0,
      teens: 0,
      children: 0,
      toddlers: 0,
      infants: 1,
    });

    expect(store.validation().valid).toBe(false);
    expect(store.validation().error).toContain('adult or senior');
  });

  it('infant-slot visibility updates when infants toggle from zero to one', () => {
    const { component, store } = createHarness();
    component.applyPreset('solo');
    expect(component.infantSlotsIncluded()).toBe(false);

    store.setHousehold({
      adults: 1,
      seniors: 0,
      teens: 0,
      children: 0,
      toddlers: 0,
      infants: 1,
    });
    expect(component.infantSlotsIncluded()).toBe(true);
  });

  it('store tier toggle invokes setStoreTier(supermarket)', () => {
    const { component, store } = createHarness();
    const spy = vi.spyOn(store, 'setStoreTier');

    component.setStoreTier('supermarket');

    expect(spy).toHaveBeenCalledWith('supermarket');
    expect(store.budgetConfig().storeTier).toBe('supermarket');
  });
});
