import { ChangeDetectionStrategy, Component, computed, inject, output } from '@angular/core';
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

  readonly pillarGradient = computed(() => {
    const pillars = this.store.balance().pillars;
    if (pillars.length === 0) return '#eae4dc';
    const portion = 100 / pillars.length;
    let cursor = 0;
    const stops = pillars.map((pillar) => {
      const start = cursor;
      cursor += portion;
      const color = pillar.status === 'missing' ? '#f1eeea' : '#3d6b59';
      return `${color} ${start.toFixed(2)}% ${cursor.toFixed(2)}%`;
    });
    return `conic-gradient(${stops.join(', ')})`;
  });

  applyQuickFix(slotId: string): void {
    this.store.applyBalanceQuickFix(slotId);
    this.quickFix.emit(slotId);
  }
}
