import { CurrencyPipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { PeriodMode, SlotCategory } from '../../../core/models/grocery-models';
import { showInfantSlots } from '../../../core/domain/household-multiplier';
import { GroceryBudgetStore } from '../../../core/state/grocery-budget.store';
import { SlotBalanceMeterComponent } from '../components/slot-balance-meter.component';
import { PriceTagScannerService } from '../services/price-tag-scanner.service';

interface CategoryTotal {
  category: SlotCategory;
  label: string;
  subtotal: number;
  percentage: number;
  color: string;
}

@Component({
  selector: 'app-basket-workspace',
  standalone: true,
  imports: [CurrencyPipe, DecimalPipe, SlotBalanceMeterComponent],
  templateUrl: './basket-workspace.component.html',
  styleUrl: './basket-workspace.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BasketWorkspaceComponent {
  readonly store = inject(GroceryBudgetStore);
  private readonly priceTagScanner = inject(PriceTagScannerService);

  readonly scanTargetSlotId = signal<string | null>(null);
  readonly scanTargetOptionId = signal<string | null>(null);
  readonly scanPrice = signal<number | null>(null);
  readonly scanRawText = signal('');
  readonly scanConfidence = signal<number | null>(null);
  readonly scanStatus = signal('');
  readonly scanBusy = signal(false);

  readonly categories: { category: SlotCategory; label: string }[] = [
    { category: 'grains', label: 'Grains & Staples' },
    { category: 'protein', label: 'Protein & Eggs' },
    { category: 'produce', label: 'Vegetables & Fruits' },
    { category: 'dairy_infant', label: 'Dairy & Infant Nutrition' },
    { category: 'pantry', label: 'Pantry & Cooking' },
  ];

  readonly visibleCategories = computed(() =>
    this.categories.filter(
      (group) =>
        group.category !== 'dairy_infant' || showInfantSlots(this.store.household()),
    ),
  );

  readonly groupedRows = computed(() =>
    this.visibleCategories().map((group) => ({
      ...group,
      rows: this.store.cutoffRows().filter((row) => row.category === group.category),
    })).filter((group) => group.rows.length > 0),
  );

  readonly categoryTotals = computed<CategoryTotal[]>(() => {
    const colors: Record<SlotCategory, string> = {
      grains: '#3D6B59',
      protein: '#B85D3D',
      produce: '#D9A441',
      dairy_infant: '#7993A2',
      pantry: '#C7A59A',
    };
    const total = this.store.activeTotal();
    return this.visibleCategories().map((group) => {
      const subtotal = this.store.cutoffRows()
        .filter((row) => row.category === group.category)
        .reduce((sum, row) => sum + row.subtotal, 0);
      return {
        ...group,
        subtotal,
        percentage: total > 0 ? (subtotal / total) * 100 : 0,
        color: colors[group.category],
      };
    });
  });

  readonly periodLabel = computed(() => {
    const mode = this.store.budgetConfig().periodMode;
    return mode === 'monthly' ? 'Monthly Basket' : mode === 'cutoff1' ? 'Cutoff 1 · Days 1–15' : 'Cutoff 2 · Days 16–30';
  });

  readonly donutGradient = computed(() => {
    const totals = this.categoryTotals();
    if (totals.length === 0 || totals.every((item) => item.percentage === 0)) {
      return '#eae4dc';
    }
    let cursor = 0;
    const stops = totals.map((item) => {
      const start = cursor;
      cursor += item.percentage;
      return `${item.color} ${start.toFixed(2)}% ${cursor.toFixed(2)}%`;
    });
    return `conic-gradient(${stops.join(', ')})`;
  });

  readonly unspentBufferPercent = computed(() => {
    const cap = this.store.effectiveCap();
    return cap > 0 ? (this.store.remainingBuffer() / cap) * 100 : 0;
  });

  readonly expandedCategories = signal<Set<SlotCategory>>(new Set(['grains']));

  categoryTotal(category: SlotCategory): CategoryTotal {
    return this.categoryTotals().find((item) => item.category === category) ??
      { category, label: '', subtotal: 0, percentage: 0, color: '#eae4dc' };
  }

  isExpanded(category: SlotCategory): boolean {
    return this.expandedCategories().has(category);
  }

  toggleCategory(category: SlotCategory): void {
    const expanded = new Set(this.expandedCategories());
    if (expanded.has(category)) expanded.delete(category);
    else expanded.add(category);
    this.expandedCategories.set(expanded);
  }

  setPeriod(mode: PeriodMode): void {
    this.store.setPeriodMode(mode);
  }

  setBudgetCap(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.value !== '' && Number.isFinite(input.valueAsNumber) && input.valueAsNumber >= 0) {
      this.store.setMonthlyBudgetCap(input.valueAsNumber);
    }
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

  async scanTag(slotId: string, optionId: string, event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    this.scanTargetSlotId.set(slotId);
    this.scanTargetOptionId.set(optionId);
    this.scanPrice.set(null);
    this.scanRawText.set('');
    this.scanConfidence.set(null);
    this.scanStatus.set('Scanning price tag...');
    this.scanBusy.set(true);
    try {
      const result = await this.priceTagScanner.scanPriceTag(file);
      this.scanRawText.set(result.rawText);
      this.scanConfidence.set(result.confidence ?? null);
      if (result.price === undefined || (result.confidence ?? 0) < 60) {
        this.scanStatus.set('Could not read a reliable price. Enter the manual Override (₱) value instead.');
        return;
      }
      this.scanPrice.set(result.price);
      this.scanStatus.set('');
    } catch {
      this.scanStatus.set('Could not scan this photo. Enter the manual Override (₱) value instead.');
    } finally {
      this.scanBusy.set(false);
    }
  }

  setScanPrice(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.scanPrice.set(input.value === '' ? null : input.valueAsNumber);
  }

  applyScannedPrice(): void {
    const slotId = this.scanTargetSlotId();
    const optionId = this.scanTargetOptionId();
    const price = this.scanPrice();
    if (!slotId || !optionId || price === null || !Number.isFinite(price) || price < 0) return;
    this.store.overrideOptionPrice(slotId, optionId, price);
    this.cancelScannedPrice();
  }

  cancelScannedPrice(): void {
    this.scanTargetSlotId.set(null);
    this.scanTargetOptionId.set(null);
    this.scanPrice.set(null);
    this.scanRawText.set('');
    this.scanConfidence.set(null);
    this.scanStatus.set('');
  }

  isSkipped(slotId: string): boolean {
    return this.store.runState().skippedSlotIds.includes(slotId);
  }

  isChecked(slotId: string): boolean {
    return this.store.runState().checkedOffIds.includes(slotId);
  }
}
