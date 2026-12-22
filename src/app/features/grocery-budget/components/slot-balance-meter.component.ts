import { ChangeDetectionStrategy, Component, inject, output } from '@angular/core';
import { GroceryBudgetStore } from '../../../core/state/grocery-budget.store';

@Component({
  selector: 'app-slot-balance-meter',
  standalone: true,
  templateUrl: './slot-balance-meter.component.html',
  styleUrl: './slot-balance-meter.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SlotBalanceMeterComponent {
  readonly store = inject(GroceryBudgetStore);
  readonly quickFix = output<string>();

  applyQuickFix(slotId: string): void {
    this.store.applyBalanceQuickFix(slotId);
    this.quickFix.emit(slotId);
  }
}
