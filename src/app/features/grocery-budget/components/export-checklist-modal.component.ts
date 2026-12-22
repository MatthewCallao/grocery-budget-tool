import { ChangeDetectionStrategy, Component, computed, inject, output, signal } from '@angular/core';
import { GroceryBudgetStore } from '../../../core/state/grocery-budget.store';
import { PeriodMode } from '../../../core/models/grocery-models';

@Component({
  selector: 'app-export-checklist-modal',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './export-checklist-modal.component.html',
  styleUrl: './export-checklist-modal.component.css',
})
export class ExportChecklistModalComponent {
  readonly store = inject(GroceryBudgetStore);
  readonly close = output<void>();
  readonly status = signal('');
  readonly checklistText = computed(() => {
    const mode = this.store.budgetConfig().periodMode;
    const period = mode === 'monthly' ? 'Full 30 Days' : mode === 'cutoff1' ? 'Cutoff 1 · Days 1–15' : 'Cutoff 2 · Days 16–30';
    const tier = this.store.budgetConfig().storeTier === 'palengke' ? 'Palengke' : 'Supermarket';
    const groups = new Map<string, string[]>();
    for (const row of this.store.cutoffRows()) {
      if (!row.included) continue;
      const name = row.category;
      const list = groups.get(name) ?? [];
      list.push(`- ${row.label}: ${row.effectiveQty} × ${row.activeOption.name} (${row.cadenceLabel})`);
      groups.set(name, list);
    }
    const body = [...groups.entries()].map(([name, items]) => `${name}\n${items.join('\n')}`).join('\n\n');
    return `${tier} checklist · ${period}\n\n${body}`;
  });

  async copy(): Promise<void> {
    await navigator.clipboard.writeText(this.checklistText());
    this.status.set('Checklist copied.');
  }

  async share(): Promise<void> {
    if (navigator.share) {
      await navigator.share({ title: 'Grocery checklist', text: this.checklistText() });
      this.status.set('Checklist shared.');
    } else {
      await this.copy();
    }
  }

  startNew(): void {
    const mode: PeriodMode = this.store.budgetConfig().periodMode === 'cutoff1' ? 'cutoff2' : 'cutoff1';
    this.store.startNewCutoff(mode);
  }
}
