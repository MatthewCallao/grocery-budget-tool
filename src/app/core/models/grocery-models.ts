export type PeriodMode = 'monthly' | 'cutoff1' | 'cutoff2';

export type CutoffPolicy = 'split_even' | 'frontload_c1';

export type SlotCategory = 'grains' | 'protein' | 'produce' | 'dairy_infant' | 'pantry';

export type MultiplierBucket =
  | 'grains'
  | 'protein'
  | 'produce'
  | 'dairy_adult'
  | 'infant_items'
  | 'pantry';

export interface HouseholdCounts {
  adults: number;
  seniors: number;
  teens: number;
  children: number;
  toddlers: number;
  infants: number;
}

export interface SlotOption {
  id: string;
  name: string;
  unitLabel: string;
  palengkePrice: number;
  supermarketPrice: number;
  unitPrice: number;
  priceLocked?: boolean;
  isUsual: boolean;
  isCustom?: boolean;
  isWholeGrain?: boolean;
}

export interface GrocerySlot {
  slotId: string;
  category: SlotCategory;
  multiplierBucket: MultiplierBucket;
  label: string;
  baseMonthlyQtyPerAdult: number;
  monthlyQty: number;
  cutoffPolicy: CutoffPolicy;
  included: boolean;
  selectedOptionId: string;
  options: SlotOption[];
}

export type CadenceLabel = 'Buy once (Days 1–15)' | 'Split 50/50';

export interface CutoffRow {
  slotId: string;
  category: SlotCategory;
  label: string;
  cutoffPolicy: CutoffPolicy;
  cadenceLabel: CadenceLabel;
  included: boolean;
  effectiveQty: number;
  unitPrice: number;
  subtotal: number;
  coveredInCutoff1: boolean;
  selectedOptionId: string;
  activeOption: SlotOption;
  usualOptions: SlotOption[];
  alternativeOptions: SlotOption[];
}

export type PillarKey =
  | 'grains_staples'
  | 'protein_variety'
  | 'leafy_greens'
  | 'other_veg_fruit'
  | 'dairy_infant';

export type PillarStatus = 'covered' | 'covered_in_c1' | 'missing';

export interface SlotPillar {
  key: PillarKey;
  label: string;
  status: PillarStatus;
  points: number;
}

export interface SlotBalanceResult {
  score: number;
  label: string;
  coveredPillars: number;
  totalPillars: number;
  pillars: SlotPillar[];
  missingSlotIds: string[];
  customCount: number;
  wholeGrainActive: boolean;
}
