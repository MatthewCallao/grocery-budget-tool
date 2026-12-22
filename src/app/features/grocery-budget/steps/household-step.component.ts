import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, output } from '@angular/core';
import { Router } from '@angular/router';
import {
  GroceryBudgetStore,
  HOUSEHOLD_PRESETS,
  HouseholdPreset,
  StoreTier,
} from '../../../core/state/grocery-budget.store';
import { HouseholdCounts } from '../../../core/models/grocery-models';
import { showInfantSlots } from '../../../core/domain/household-multiplier';

interface PresetOption {
  id: HouseholdPreset;
  label: string;
  detail: string;
  icon: string;
}

interface AgeBracket {
  key: keyof HouseholdCounts;
  label: string;
  range: string;
}

@Component({
  selector: 'app-household-step',
  standalone: true,
  imports: [DecimalPipe],
  templateUrl: './household-step.component.html',
  styleUrl: './household-step.component.css',
})
export class HouseholdStepComponent {
  readonly store = inject(GroceryBudgetStore);
  private readonly router = inject(Router);
  readonly continue = output<void>({ alias: 'continue' });

  readonly presets: PresetOption[] = [
    { id: 'solo', label: 'Solo', detail: '1 adult', icon: '👤' },
    { id: 'couple', label: 'Couple', detail: '2 adults', icon: '👥' },
    { id: 'young_family', label: 'Young Family', detail: '2 adults, 1 baby', icon: '👨‍👩‍🍼' },
    { id: 'family_of_4', label: 'Family of 4', detail: '2 adults, 1 teen, 1 baby', icon: '🏡' },
  ];

  readonly ageBrackets: AgeBracket[] = [
    { key: 'adults', label: 'Adults', range: '18–59 yrs' },
    { key: 'seniors', label: 'Seniors', range: '60+ yrs' },
    { key: 'teens', label: 'Teens', range: '13–17 yrs' },
    { key: 'children', label: 'Children', range: '4–12 yrs' },
    { key: 'toddlers', label: 'Toddlers', range: '1–3 yrs' },
    { key: 'infants', label: 'Infants', range: '0–11 mos' },
  ];

  readonly multiplierItems = computed(() => {
    const values = this.store.multipliers();
    return [
      { label: 'Grains', value: values['grains'] },
      { label: 'Protein', value: values['protein'] },
      { label: 'Produce', value: values['produce'] },
      { label: 'Dairy', value: values['dairy_adult'] },
      { label: 'Pantry', value: values['pantry'] },
    ];
  });

  readonly infantSlotsIncluded = computed(() =>
    showInfantSlots(this.store.household()),
  );

  applyPreset(preset: HouseholdPreset): void {
    this.store.applyPreset(preset);
  }

  isPresetActive(preset: HouseholdPreset): boolean {
    const household = this.store.household();
    const counts = HOUSEHOLD_PRESETS[preset];
    return (Object.keys(counts) as (keyof HouseholdCounts)[])
      .every((key) => household[key] === counts[key]);
  }

  changeCount(key: keyof HouseholdCounts, delta: number): void {
    const counts = this.store.household();
    const next = Math.max(0, counts[key] + delta);
    this.store.setHousehold({ ...counts, [key]: next });
  }

  setMonthlyBudgetCap(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.store.setMonthlyBudgetCap(input.valueAsNumber);
  }

  setStoreTier(tier: StoreTier): void {
    this.store.setStoreTier(tier);
  }

  continueToQuickPick(): void {
    if (this.store.validation().valid) {
      this.continue.emit();
      void this.router.navigateByUrl('/quick-pick');
    }
  }
}
