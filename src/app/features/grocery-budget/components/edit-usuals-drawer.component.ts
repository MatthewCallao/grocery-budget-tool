import { CurrencyPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, output, signal } from '@angular/core';
import { SlotCategory } from '../../../core/models/grocery-models';
import { GroceryBudgetStore } from '../../../core/state/grocery-budget.store';

@Component({
  selector: 'app-edit-usuals-drawer',
  standalone: true,
  imports: [CurrencyPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './edit-usuals-drawer.component.html',
  styleUrl: './edit-usuals-drawer.component.css',
})
export class EditUsualsDrawerComponent {
  readonly store = inject(GroceryBudgetStore);
  readonly close = output<void>();
  readonly categories: SlotCategory[] = ['grains', 'protein', 'produce', 'dairy_infant', 'pantry'];
  readonly category = signal<SlotCategory>('pantry');
  readonly name = signal('');
  readonly price = signal<number | null>(null);
  readonly unit = signal('unit');
  readonly error = signal('');

  setPrice(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.price.set(input.value === '' ? null : input.valueAsNumber);
  }

  addCustom(): void {
    const name = this.name().trim();
    const price = this.price();
    if (!name || price === null || !Number.isFinite(price) || price < 0) {
      this.error.set('Enter a name and a price of PHP 0 or more.');
      return;
    }
    const id = this.store.addCustomUsual(this.category(), {
      name,
      unitPrice: price,
      unitLabel: this.unit().trim() || 'unit',
    });
    if (!id) {
      this.error.set('Could not add this item.');
      return;
    }
    this.name.set('');
    this.price.set(null);
    this.error.set('');
  }
}
