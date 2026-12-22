import { ChangeDetectionStrategy, Component, computed, inject, output, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { Router } from '@angular/router';
import { GroceryBudgetStore } from '../../../core/state/grocery-budget.store';
import { GrocerySlot, SlotCategory } from '../../../core/models/grocery-models';
import { showInfantSlots } from '../../../core/domain/household-multiplier';

interface SlotCategoryGroup {
  category: SlotCategory;
  label: string;
  slots: GrocerySlot[];
}

@Component({
  selector: 'app-quick-pick-step',
  standalone: true,
  imports: [CurrencyPipe],
  templateUrl: './quick-pick-step.component.html',
  styleUrl: './quick-pick-step.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuickPickStepComponent {
  readonly store = inject(GroceryBudgetStore);
  private readonly router = inject(Router);
  readonly backStep = output<void>();
  readonly continueStep = output<void>();

  readonly customCategory = signal<SlotCategory>('grains');
  readonly customSlotId = signal('primary_grain');
  readonly customName = signal('');
  readonly customPrice = signal<number | null>(null);
  readonly customUnitLabel = signal('unit');
  readonly customFormError = signal('');

  readonly categoryOptions: { value: SlotCategory; label: string }[] = [
    { value: 'grains', label: 'Grains & Staples' },
    { value: 'protein', label: 'Protein & Eggs' },
    { value: 'produce', label: 'Vegetables & Fruits' },
    { value: 'dairy_infant', label: 'Dairy & Infant Nutrition' },
    { value: 'pantry', label: 'Pantry & Cooking' },
  ];

  readonly validationStatus = computed(() => ({
    ...this.store.validation(),
    showInfantSlots: showInfantSlots(this.store.household()),
  }));

  readonly slotGroups = computed<SlotCategoryGroup[]>(() => {
    const includeInfantSlots = this.validationStatus().showInfantSlots;
    const visible = this.store.slots().filter(
      (slot) => includeInfantSlots || slot.multiplierBucket !== 'infant_items',
    );

    return this.categoryOptions.map((category) => ({
      category: category.value,
      label: category.label,
      slots: visible.filter((slot) => slot.category === category.value),
    })).filter((group) => group.slots.length > 0);
  });

  setCustomSlot(event: Event): void {
    const slotId = (event.target as HTMLSelectElement).value;
    const slot = this.store.slots().find((item) => item.slotId === slotId);
    if (!slot) return;
    this.customSlotId.set(slotId);
    this.customCategory.set(slot.category);
  }

  setCustomName(event: Event): void {
    this.customName.set((event.target as HTMLInputElement).value);
  }

  setCustomPrice(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.customPrice.set(input.value === '' ? null : input.valueAsNumber);
  }

  setCustomUnitLabel(event: Event): void {
    this.customUnitLabel.set((event.target as HTMLInputElement).value);
  }

  submitCustomItem(): void {
    const name = this.customName().trim();
    const price = this.customPrice();
    const unitLabel = this.customUnitLabel().trim();

    if (!name) {
      this.customFormError.set('Enter an item name.');
      return;
    }
    if (price === null || !Number.isFinite(price) || price < 0) {
      this.customFormError.set('Enter a valid price of ₱0 or more.');
      return;
    }

    const selectedSlot = this.store.slots().find((slot) => slot.slotId === this.customSlotId());
    if (selectedSlot) {
      this.customCategory.set(selectedSlot.category);
    }
    const id = this.store.addCustomUsual(
      this.customCategory(),
      {
        name,
        unitPrice: price,
        unitLabel: unitLabel || 'unit',
      },
      this.customSlotId(),
    );
    if (!id) {
      this.customFormError.set('Could not add this item.');
      return;
    }

    this.customName.set('');
    this.customPrice.set(null);
    this.customUnitLabel.set('unit');
    this.customFormError.set('');
  }

  toggleUsual(slotId: string, optionId: string): void {
    this.store.toggleUsual(slotId, optionId);
  }

  quickPin(slotId: string): void {
    this.store.applyBalanceQuickFix(slotId);
  }

  resetUsuals(): void {
    this.store.resetUsualsToRecommended(true);
  }

  navigateBack(): void {
    this.backStep.emit();
    void this.router.navigateByUrl('/household');
  }

  continue(): void {
    if (this.store.validation().valid) {
      this.store.completeOnboarding();
      this.continueStep.emit();
      void this.router.navigateByUrl('/basket');
    }
  }
}
