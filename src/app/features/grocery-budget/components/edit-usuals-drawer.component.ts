import { CurrencyPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, output, signal } from '@angular/core';
import { SlotCategory } from '../../../core/models/grocery-models';
import { GroceryBudgetStore } from '../../../core/state/grocery-budget.store';

@Component({
  selector: 'app-edit-usuals-drawer',
  standalone: true,
  imports: [CurrencyPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <aside class="drawer" role="dialog" aria-modal="true" aria-label="Edit Usuals">
      <header>
        <h2>Edit Usuals</h2>
        <button type="button" aria-label="Close Edit Usuals" (click)="close.emit()">Close</button>
      </header>
      @for (slot of store.slots(); track slot.slotId) {
        <section>
          <h3>{{ slot.label }}</h3>
          <div class="chips">
            @for (option of slot.options; track option.id) {
              <button
                type="button"
                [attr.aria-pressed]="slot.selectedOptionId === option.id"
                [class.selected]="slot.selectedOptionId === option.id"
                (click)="store.toggleUsual(slot.slotId, option.id)"
              >
                {{ option.name }} · {{ option.unitPrice | currency:'PHP':'symbol-narrow':'1.0-2' }}/{{ option.unitLabel }}
                @if (option.isCustom) { <small>Custom</small> }
                @if (option.priceLocked) { <small>Locked</small> }
              </button>
            }
          </div>
        </section>
      }
      <section class="custom">
        <h3>Add my own item</h3>
        <select [value]="category()" (change)="category.set($any($event.target).value)">
          @for (item of categories; track item) { <option [value]="item">{{ item }}</option> }
        </select>
        <input [value]="name()" (input)="name.set($any($event.target).value)" placeholder="Item name" />
        <input type="number" min="0" [value]="price() ?? ''" (input)="setPrice($event)" placeholder="PHP" />
        <input [value]="unit()" (input)="unit.set($any($event.target).value)" placeholder="Unit" />
        @if (error()) { <p role="alert">{{ error() }}</p> }
        <button type="button" (click)="addCustom()">Add item</button>
      </section>
    </aside>
  `,
  styles: [`
    .drawer { position: fixed; inset: 0 0 0 auto; width: min(460px, 92vw); overflow:auto; background:#fff; box-shadow:-12px 0 30px #18322a33; padding:20px; z-index:30; }
    header { display:flex; justify-content:space-between; align-items:center; }
    section { border-top:1px solid #edf2ef; padding:12px 0; }
    .chips { display:flex; flex-wrap:wrap; gap:6px; }
    .chips button { border:1px solid #cfded7; border-radius:8px; background:#fff; padding:8px; }
    .chips button.selected { border-color:#28745c; background:#e8f4ef; }
    .custom { display:grid; gap:8px; }
    input, select { min-height:38px; }
  `],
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
