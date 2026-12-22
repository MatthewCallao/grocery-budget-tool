import { CurrencyPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { PeriodMode, SlotCategory } from '../../../core/models/grocery-models';
import { GroceryBudgetStore } from '../../../core/state/grocery-budget.store';
import { SlotBalanceMeterComponent } from '../components/slot-balance-meter.component';

@Component({
  selector: 'app-basket-workspace',
  standalone: true,
  imports: [CurrencyPipe, SlotBalanceMeterComponent],
  templateUrl: './basket-workspace.component.html',
  styleUrl: './basket-workspace.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BasketWorkspaceComponent {
  readonly store = inject(GroceryBudgetStore);

  readonly categories: { category: SlotCategory; label: string }[] = [
    { category: 'grains', label: 'Grains & Staples' },
    { category: 'protein', label: 'Protein & Eggs' },
    { category: 'produce', label: 'Vegetables & Fruits' },
    { category: 'dairy_infant', label: 'Dairy & Infant Nutrition' },
    { category: 'pantry', label: 'Pantry & Cooking' },
  ];

  readonly groupedRows = computed(() =>
    this.categories.map((group) => ({
      ...group,
      rows: this.store.cutoffRows().filter((row) => row.category === group.category),
    })).filter((group) => group.rows.length > 0),
  );

  setPeriod(mode: PeriodMode): void {
    this.store.setPeriodMode(mode);
  }

  swapOption(slotId: string, event: Event): void {
    this.store.selectSlotOption(slotId, (event.target as HTMLSelectElement).value);
  }

  overridePrice(slotId: string, optionId: string, event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.value !== '' && Number.isFinite(input.valueAsNumber) && input.valueAsNumber >= 0) {
      this.store.overrideOptionPrice(slotId, optionId, input.valueAsNumber);
    }
  }

  isSkipped(slotId: string): boolean {
    return this.store.runState().skippedSlotIds.includes(slotId);
  }

  isChecked(slotId: string): boolean {
    return this.store.runState().checkedOffIds.includes(slotId);
  }
}
