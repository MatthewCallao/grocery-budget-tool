import { computed, signal, Signal, WritableSignal } from '@angular/core';
import {
  CutoffRow,
  GrocerySlot,
  HouseholdCounts,
  PeriodMode,
  SlotBalanceResult,
  SlotCategory,
  SlotOption,
} from '../models/grocery-models';
import { starterBasket } from '../data/starter-basket';
import {
  householdMultiplier,
  showInfantSlots,
  validateHousehold,
} from '../domain/household-multiplier';
import { cadenceLabelFor, splitMonthlyQty } from '../domain/cutoff-splitter';
import { computeSlotBalance } from '../domain/slot-balance';

export type StoreTier = 'palengke' | 'supermarket';
export type HouseholdPreset = 'solo' | 'couple' | 'young_family' | 'family_of_4';

export interface BudgetConfig {
  monthlyBudgetCap: number;
  periodMode: PeriodMode;
  storeTier: StoreTier;
  onboardingComplete: boolean;
}

export interface RunState {
  activeCutoffKey: 'cutoff1' | 'cutoff2';
  skippedSlotIds: string[];
  checkedOffIds: string[];
}

export interface StoreValidation {
  valid: boolean;
  error?: string;
}

export interface GapCheckSlot {
  slotId: string;
  label: string;
  reason: 'skipped' | 'unchecked' | 'excluded';
}

const SCHEMA_VERSION = 1;
const STORAGE_KEY = 'grocery-budget-store-v1';

export const HOUSEHOLD_PRESETS: Record<HouseholdPreset, HouseholdCounts> = {
  solo: { adults: 1, seniors: 0, teens: 0, children: 0, toddlers: 0, infants: 0 },
  couple: { adults: 2, seniors: 0, teens: 0, children: 0, toddlers: 0, infants: 0 },
  young_family: { adults: 2, seniors: 0, teens: 0, children: 1, toddlers: 1, infants: 1 },
  family_of_4: { adults: 2, seniors: 0, teens: 2, children: 0, toddlers: 0, infants: 0 },
};

interface PersistedEnvelope {
  schemaVersion: number;
  household: HouseholdCounts;
  budgetConfig: BudgetConfig;
  slots: GrocerySlot[];
  runState: RunState;
}

export class GroceryBudgetStore {
  readonly household: WritableSignal<HouseholdCounts>;
  readonly budgetConfig: WritableSignal<BudgetConfig>;
  readonly slots: WritableSignal<GrocerySlot[]>;
  readonly runState: WritableSignal<RunState>;

  readonly validation: Signal<StoreValidation>;
  readonly multipliers: Signal<Record<string, number>>;
  readonly cutoffRows: Signal<CutoffRow[]>;
  readonly activeTotal: Signal<number>;
  readonly effectiveCap: Signal<number>;
  readonly remainingBuffer: Signal<number>;
  readonly balance: Signal<SlotBalanceResult>;
  readonly gapCheckSlots: Signal<GapCheckSlot[]>;

  constructor(storage: Storage | null = defaultStorage()) {
    const restored = restore(storage);
    this.storage = storage;

    this.household = signal(restored?.household ?? { ...HOUSEHOLD_PRESETS.solo });
    this.budgetConfig = signal(
      restored?.budgetConfig ?? {
        monthlyBudgetCap: 12000,
        periodMode: 'monthly',
        storeTier: 'palengke',
        onboardingComplete: false,
      },
    );
    this.slots = signal(
      restored && restored.slots.length > 0 ? restored.slots : starterBasket(),
    );
    this.runState = signal(
      restored?.runState ?? { activeCutoffKey: 'cutoff1', skippedSlotIds: [], checkedOffIds: [] },
    );

    this.validation = computed(() => validateHousehold(this.household()));

    this.multipliers = computed(() => {
      const counts = this.household();
      return {
        grains: householdMultiplier(counts, 'grains'),
        protein: householdMultiplier(counts, 'protein'),
        produce: householdMultiplier(counts, 'produce'),
        dairy_adult: householdMultiplier(counts, 'dairy_adult'),
        infant_items: householdMultiplier(counts, 'infant_items'),
        pantry: householdMultiplier(counts, 'pantry'),
      };
    });

    this.cutoffRows = computed(() => {
      const mode = this.budgetConfig().periodMode;
      const skipped = new Set(this.runState().skippedSlotIds);
      return this.slots()
        .filter((s) => showInfantSlots(this.household()) || s.multiplierBucket !== 'infant_items')
        .filter((s) => mode === 'monthly' || s.included)
        .map((s) =>
          mode === 'monthly'
            ? this.buildMonthlyRow(s, skipped)
            : this.buildCutoffRow(s, mode, skipped),
        );
    });

    this.activeTotal = computed(() =>
      this.cutoffRows()
        .filter((r) => r.included)
        .reduce((sum, r) => sum + r.subtotal, 0),
    );

    this.effectiveCap = computed(() =>
      this.budgetConfig().periodMode === 'monthly'
        ? this.budgetConfig().monthlyBudgetCap
        : this.budgetConfig().monthlyBudgetCap / 2,
    );

    this.remainingBuffer = computed(() => this.effectiveCap() - this.activeTotal());

    this.balance = computed(() => {
      const visible = this.visibleSlots();
      const mode = this.budgetConfig().periodMode;
      return computeSlotBalance(visible, mode === 'monthly' ? 'monthly' : mode);
    });

    this.gapCheckSlots = computed(() => {
      const run = this.runState();
      const skipped = new Set(run.skippedSlotIds);
      const checked = new Set(run.checkedOffIds);
      const gaps: GapCheckSlot[] = [];
      for (const s of this.visibleSlots()) {
        if (s.included && skipped.has(s.slotId)) {
          gaps.push({ slotId: s.slotId, label: s.label, reason: 'skipped' });
        } else if (s.included && !checked.has(s.slotId) && !skipped.has(s.slotId)) {
          gaps.push({ slotId: s.slotId, label: s.label, reason: 'unchecked' });
        } else if (!s.included) {
          gaps.push({ slotId: s.slotId, label: s.label, reason: 'excluded' });
        }
      }
      return gaps;
    });

    this.persist();
  }

  private storage: Storage | null;

  setHousehold(counts: HouseholdCounts): void {
    const check = validateHousehold(counts);
    if (!check.valid) return;
    const prev = this.household();
    this.household.set({ ...counts });
    if (counts.infants + counts.toddlers === 0 && prev.infants + prev.toddlers > 0) {
      // Leaving infant stage: recompute monthly quantities without infant slots.
      this.slots.update((slots) =>
        slots.map((s) =>
          s.multiplierBucket === 'infant_items'
            ? { ...s, included: false, monthlyQty: 0 }
            : { ...s, ...this.recomputeQty(s) },
        ),
      );
    } else {
      this.slots.update((slots) => slots.map((s) => this.recomputeQty(s)));
    }
    this.persist();
  }

  applyPreset(preset: HouseholdPreset): void {
    this.setHousehold(HOUSEHOLD_PRESETS[preset]);
  }

  setMonthlyBudgetCap(cap: number): void {
    if (!Number.isFinite(cap) || cap < 0) return;
    this.budgetConfig.update((c) => ({ ...c, monthlyBudgetCap: Math.round(cap) }));
    this.persist();
  }

  setPeriodMode(mode: PeriodMode): void {
    this.budgetConfig.update((c) => ({ ...c, periodMode: mode }));
    if (mode === 'cutoff1') {
      this.runState.update((r) => ({ ...r, activeCutoffKey: 'cutoff1' }));
    }
    this.persist();
  }

  setStoreTier(tier: StoreTier): void {
    this.budgetConfig.update((c) => ({ ...c, storeTier: tier }));
    // priceLocked options keep their unit price across the tier switch.
    this.slots.update((slots) =>
      slots.map((s) => ({
        ...s,
        options: s.options.map((o) =>
          o.priceLocked === true
            ? o
            : { ...o, unitPrice: tier === 'palengke' ? o.palengkePrice : o.supermarketPrice },
        ),
      })),
    );
    this.persist();
  }

  completeOnboarding(): void {
    this.budgetConfig.update((c) => ({ ...c, onboardingComplete: true }));
    this.persist();
  }

  toggleUsual(slotId: string, optionId: string): void {
    this.slots.update((slots) => slots.map((s) => this.toggleUsualInSlot(s, slotId, optionId)));
    this.persist();
  }

  private toggleUsualInSlot(slot: GrocerySlot, slotId: string, optionId: string): GrocerySlot {
    if (slot.slotId !== slotId) return slot;
    const target = slot.options.find((o) => o.id === optionId);
    if (!target) return slot;

    if (slot.selectedOptionId === optionId && target.isUsual) {
      // Unpinning the active option: fall back to another usual, else any option.
      const fallback =
        slot.options.find((o) => o.id !== optionId && o.isUsual && !o.isCustom) ??
        slot.options.find((o) => o.id !== optionId && !o.isCustom) ??
        slot.options.find((o) => o.id !== optionId);
      if (!fallback) return slot;
      return {
        ...slot,
        selectedOptionId: fallback.id,
        options: slot.options.map((o) => (o.id === optionId ? { ...o, isUsual: false } : o)),
      };
    }

    return {
      ...slot,
      selectedOptionId: optionId,
      options: slot.options.map((o) =>
        o.id === optionId
          ? { ...o, isUsual: true }
          : o.isCustom === true
            ? o
            : { ...o, isUsual: false },
      ),
    };
  }

  addCustomUsual(
    category: SlotCategory,
    detail: { name: string; unitPrice: number; unitLabel: string },
    targetSlotId?: string,
  ): string | null {
    const slot = targetSlotId
      ? this.slots().find((s) => s.slotId === targetSlotId) ?? this.slots().find((s) => s.category === category)
      : this.slots().find((s) => s.category === category);
    if (!slot) return null;
    const id = `custom_${slot.category}_${Date.now().toString(36)}`;
    const customOption: SlotOption = {
      id,
      name: detail.name,
      unitLabel: detail.unitLabel,
      palengkePrice: detail.unitPrice,
      supermarketPrice: detail.unitPrice,
      unitPrice: detail.unitPrice,
      priceLocked: true,
      isUsual: true,
      isCustom: true,
    };
    this.slots.update((slots) =>
      slots.map((s) =>
        s.slotId === slot.slotId
          ? {
              ...s,
              included: true,
              selectedOptionId: id,
              options: [
                ...s.options.map((o) =>
                  o.isCustom === true ? o : { ...o, isUsual: false },
                ),
                customOption,
              ],
            }
          : s,
      ),
    );
    this.persist();
    return id;
  }

  selectSlotOption(slotId: string, optionId: string): void {
    this.slots.update((slots) =>
      slots.map((s) =>
        s.slotId === slotId && s.options.some((o) => o.id === optionId)
          ? { ...s, selectedOptionId: optionId }
          : s,
      ),
    );
    this.persist();
  }

  overrideOptionPrice(slotId: string, optionId: string, unitPrice: number): void {
    if (!Number.isFinite(unitPrice) || unitPrice < 0) return;
    this.slots.update((slots) =>
      slots.map((s) =>
        s.slotId === slotId
          ? {
              ...s,
              options: s.options.map((o) =>
                o.id === optionId
                  ? { ...o, unitPrice: Math.round(unitPrice * 100) / 100, priceLocked: true }
                  : o,
              ),
            }
          : s,
      ),
    );
    this.persist();
  }

  toggleTemporarySkip(slotId: string): void {
    this.runState.update((r) => ({
      ...r,
      skippedSlotIds: toggleId(r.skippedSlotIds, slotId),
    }));
    this.persist();
  }

  toggleCheckedOff(slotId: string): void {
    this.runState.update((r) => ({
      ...r,
      checkedOffIds: toggleId(r.checkedOffIds, slotId),
    }));
    this.persist();
  }

  applyBalanceQuickFix(slotId: string): void {
    this.slots.update((slots) =>
      slots.map((s) => {
        if (s.slotId !== slotId) return s;
        const selected = s.options.find((o) => o.id === s.selectedOptionId);
        const recommended = s.options.find((o) => o.isUsual);
        const target = selected ?? recommended ?? s.options[0];
        if (!target) return { ...s, included: true };
        return {
          ...s,
          included: true,
          selectedOptionId: target.id,
          options: s.options.map((o) =>
            o.id === target.id
              ? { ...o, isUsual: true }
              : o.isCustom === true
                ? o
                : { ...o, isUsual: false },
          ),
        };
      }),
    );
    this.runState.update((r) => ({
      ...r,
      skippedSlotIds: r.skippedSlotIds.filter((id) => id !== slotId),
      checkedOffIds: r.checkedOffIds.includes(slotId)
        ? r.checkedOffIds
        : [...r.checkedOffIds, slotId],
    }));
    this.persist();
  }

  startNewCutoff(nextMode?: PeriodMode): void {
    // Clears only run-level state; household, budget config, slots (incl.
    // pinned usuals and locked prices) are preserved.
    this.runState.set({ activeCutoffKey: 'cutoff1', skippedSlotIds: [], checkedOffIds: [] });
    if (nextMode) {
      this.budgetConfig.update((c) => ({ ...c, periodMode: nextMode }));
    }
    this.persist();
  }

  resetUsualsToRecommended(preserveLockedPrices = true): void {
    const fresh = starterBasket();
    this.slots.update((current) =>
      current.map((s) => {
        const recommended = fresh.find((r) => r.slotId === s.slotId);
        if (!recommended) return s;
        const recommendedUsual = recommended.options.find((o) => o.isUsual);
        const options = s.options.map((o) => {
          const isRecommended = recommended.selectedOptionId === o.id;
          const locked = preserveLockedPrices && o.priceLocked === true;
          return {
            ...o,
            isUsual: isRecommended || o.isCustom === true,
            unitPrice: locked
              ? o.unitPrice
              : isRecommended
                ? (recommendedUsual?.unitPrice ?? o.unitPrice)
                : o.unitPrice,
          };
        });
        const recommendedSelection =
          recommended.selectedOptionId ?? options[0]?.id ?? s.selectedOptionId;
        return {
          ...s,
          included: recommended.included,
          selectedOptionId: recommendedSelection,
          monthlyQty: this.recomputeQty({ ...s, included: recommended.included }).monthlyQty,
          options,
        };
      }),
    );
    this.persist();
  }

  private visibleSlots(): GrocerySlot[] {
    const withInfants = showInfantSlots(this.household());
    return this.slots().filter((s) => withInfants || s.multiplierBucket !== 'infant_items');
  }

  private buildMonthlyRow(
    slot: GrocerySlot,
    skipped: Set<string>,
  ): CutoffRow {
    const activeOption =
      slot.options.find((o) => o.id === slot.selectedOptionId) ?? slot.options[0];
    const included = slot.included && !skipped.has(slot.slotId);
    return {
      slotId: slot.slotId,
      category: slot.category,
      label: slot.label,
      cutoffPolicy: slot.cutoffPolicy,
      cadenceLabel: cadenceLabelFor(slot.cutoffPolicy),
      included,
      effectiveQty: included ? slot.monthlyQty : 0,
      unitPrice: activeOption?.unitPrice ?? 0,
      subtotal: included ? slot.monthlyQty * (activeOption?.unitPrice ?? 0) : 0,
      coveredInCutoff1: false,
      selectedOptionId: slot.selectedOptionId,
      activeOption,
      usualOptions: slot.options.filter((o) => o.isUsual === true),
      alternativeOptions: slot.options.filter(
        (o) => o.isUsual !== true,
      ),
    };
  }

  private recomputeQty(slot: GrocerySlot): GrocerySlot {
    const counts = this.household();
    const mult = householdMultiplier(counts, slot.multiplierBucket);
    let qty: number;
    if (slot.multiplierBucket === 'infant_items') {
      qty = showInfantSlots(counts) ? slot.baseMonthlyQtyPerAdult * counts.infants : 0;
    } else {
      qty = Math.ceil(slot.baseMonthlyQtyPerAdult * mult);
    }
    return { ...slot, monthlyQty: qty };
  }

  private buildCutoffRow(
    slot: GrocerySlot,
    mode: Exclude<PeriodMode, 'monthly'>,
    skipped: Set<string>,
  ): CutoffRow {
    const activeOption =
      slot.options.find((o) => o.id === slot.selectedOptionId) ?? slot.options[0];
    const included = slot.included && !skipped.has(slot.slotId);
    const split = splitMonthlyQty(slot.monthlyQty, slot.cutoffPolicy);
    const frontloaded = slot.cutoffPolicy === 'frontload_c1';

    const effectiveQty =
      mode === 'cutoff1'
        ? included
          ? split.cutoff1
          : 0
        : included
          ? frontloaded
            ? 0
            : split.cutoff2
          : 0;

    return {
      slotId: slot.slotId,
      category: slot.category,
      label: slot.label,
      cutoffPolicy: slot.cutoffPolicy,
      cadenceLabel: cadenceLabelFor(slot.cutoffPolicy),
      included,
      effectiveQty,
      unitPrice: activeOption?.unitPrice ?? 0,
      subtotal: effectiveQty * (activeOption?.unitPrice ?? 0),
      coveredInCutoff1: mode === 'cutoff2' && frontloaded && slot.included,
      selectedOptionId: slot.selectedOptionId,
      activeOption,
      usualOptions: slot.options.filter((o) => o.isUsual === true),
      alternativeOptions: slot.options.filter(
        (o) => o.isUsual !== true,
      ),
    };
  }

  private persist(): void {
    save(this.storage, {
      schemaVersion: SCHEMA_VERSION,
      household: this.household(),
      budgetConfig: this.budgetConfig(),
      slots: this.slots(),
      runState: this.runState(),
    });
  }
}

function toggleId(ids: string[], id: string): string[] {
  return ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id];
}

function defaultStorage(): Storage | null {
  try {
    if (typeof localStorage !== 'undefined') return localStorage;
  } catch {
    // SSR or storage blocked
  }
  return null;
}

function restore(storage: Storage | null): PersistedEnvelope | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedEnvelope> | null;
    if (!parsed || typeof parsed !== 'object') return null;
    if (parsed.schemaVersion !== SCHEMA_VERSION) return migrate(parsed);
    if (!isEnvelopeShape(parsed)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function migrate(parsed: Partial<PersistedEnvelope>): PersistedEnvelope | null {
  // schemaVersion 1 is the only version so far; anything else resets to seed
  // while keeping whatever valid pieces of the envelope exist.
  if (!isEnvelopeShape(parsed)) return null;
  return { ...parsed, schemaVersion: SCHEMA_VERSION };
}

function isEnvelopeShape(value: Partial<PersistedEnvelope>): value is PersistedEnvelope {
  return (
    isHousehold(value.household) &&
    isBudgetConfig(value.budgetConfig) &&
    Array.isArray(value.slots) &&
    isRunState(value.runState)
  );
}

function isHousehold(v: unknown): v is HouseholdCounts {
  if (typeof v !== 'object' || v === null) return false;
  const keys = ['adults', 'seniors', 'teens', 'children', 'toddlers', 'infants'] as const;
  const obj = v as Record<string, unknown>;
  return keys.every((k) => typeof obj[k] === 'number' && Number.isFinite(obj[k]));
}

function isBudgetConfig(v: unknown): v is BudgetConfig {
  if (typeof v !== 'object' || v === null) return false;
  const obj = v as Record<string, unknown>;
  return (
    typeof obj['monthlyBudgetCap'] === 'number' &&
    ['monthly', 'cutoff1', 'cutoff2'].includes(obj['periodMode'] as string) &&
    ['palengke', 'supermarket'].includes(obj['storeTier'] as string) &&
    typeof obj['onboardingComplete'] === 'boolean'
  );
}

function isRunState(v: unknown): v is RunState {
  if (typeof v !== 'object' || v === null) return false;
  const obj = v as Record<string, unknown>;
  return (
    ['cutoff1', 'cutoff2'].includes(obj['activeCutoffKey'] as string) &&
    Array.isArray(obj['skippedSlotIds']) &&
    Array.isArray(obj['checkedOffIds'])
  );
}

function save(storage: Storage | null, envelope: PersistedEnvelope): void {
  if (!storage) return;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(envelope));
  } catch {
    // Quota exceeded or storage unavailable: persistence is best-effort.
  }
}
