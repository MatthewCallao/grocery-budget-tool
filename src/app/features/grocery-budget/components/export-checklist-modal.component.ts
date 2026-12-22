import { ChangeDetectionStrategy, Component, computed, inject, output, signal } from '@angular/core';
import { GroceryBudgetStore } from '../../../core/state/grocery-budget.store';
import { PeriodMode } from '../../../core/models/grocery-models';

@Component({
  selector: 'app-export-checklist-modal',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="backdrop" role="presentation" (click)="close.emit()">
      <section class="modal" role="dialog" aria-modal="true" aria-labelledby="export-title" (click)="$event.stopPropagation()">
        <header>
          <h2 id="export-title">Store Checklist</h2>
          <button type="button" aria-label="Close export" (click)="close.emit()">Close</button>
        </header>
        <pre>{{ checklistText() }}</pre>
        @if (status()) { <p role="status">{{ status() }}</p> }
        <div class="actions">
          <button type="button" (click)="copy()">Copy</button>
          <button type="button" (click)="share()">Share</button>
          <button type="button" (click)="startNew()">Start New Cutoff</button>
        </div>
      </section>
    </section>
  `,
  styles: [`
    .backdrop { position:fixed; inset:0; background:#18322a66; display:grid; place-items:center; z-index:40; padding:20px; }
    .modal { background:#fff; border-radius:14px; max-height:85vh; overflow:auto; width:min(620px, 96vw); padding:18px; }
    header,.actions { display:flex; justify-content:space-between; gap:8px; }
    pre { background:#f7faf8; border-radius:8px; overflow:auto; padding:12px; white-space:pre-wrap; }
  `],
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
