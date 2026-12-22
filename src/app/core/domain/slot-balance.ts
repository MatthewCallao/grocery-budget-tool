import {
  GrocerySlot,
  PillarKey,
  PillarStatus,
  SlotBalanceResult,
  SlotPillar,
} from '../models/grocery-models';

const PILLAR_LABELS: Record<PillarKey, string> = {
  grains_staples: 'Grains & Staples',
  protein_variety: 'Protein Variety',
  leafy_greens: 'Leafy Greens',
  other_veg_fruit: 'Other Veg & Fruit',
  dairy_infant: 'Dairy & Infant',
};

export const PILLAR_KEYS: PillarKey[] = [
  'grains_staples',
  'protein_variety',
  'leafy_greens',
  'other_veg_fruit',
  'dairy_infant',
];

export type PeriodMode = 'monthly' | 'cutoff1' | 'cutoff2';

function isCustom(option: { isCustom?: boolean }): boolean {
  return option.isCustom === true;
}

function customCount(slots: GrocerySlot[]): number {
  return slots.reduce((n, s) => n + s.options.filter(isCustom).length, 0);
}

function wholeGrainActive(slots: GrocerySlot[]): boolean {
  return slots.some(
    (s) =>
      s.included &&
      s.options.some((o) => o.id === s.selectedOptionId && o.isWholeGrain === true),
  );
}

function pillar(
  key: PillarKey,
  slotIds: string[],
  status: PillarStatus,
): SlotPillar {
  return { key, label: PILLAR_LABELS[key], status, points: status === 'missing' ? 0 : 20 };
}

/**
 * 5 pillars x 20 pts = 0-100. Pillars: Grains & Staples, Protein Variety
 * (2+ active protein slots), Leafy Greens, Other Veg & Fruit, Dairy & Infant.
 * Custom items never penalize the score; they only increment customCount.
 * On Cutoff 2, front-loaded infant formula bought in Cutoff 1 (with adult
 * milk still active) marks Dairy & Infant as 'covered_in_c1' ("Formula
 * covered in C1") without deducting points.
 */
export function computeSlotBalance(
  slots: GrocerySlot[],
  periodMode: PeriodMode,
): SlotBalanceResult {
  const active = slots.filter((s) => s.included);
  const missing: string[] = [];
  const pillars: SlotPillar[] = [];

  const grains = active.filter((s) => s.category === 'grains');
  if (grains.length > 0) {
    pillars.push(pillar('grains_staples', grains.map((s) => s.slotId), 'covered'));
  } else {
    missing.push(...slots.filter((s) => s.category === 'grains').map((s) => s.slotId));
    pillars.push(pillar('grains_staples', [], 'missing'));
  }

  const protein = active.filter((s) => s.category === 'protein');
  if (protein.length >= 2) {
    pillars.push(pillar('protein_variety', protein.map((s) => s.slotId), 'covered'));
  } else {
    missing.push(...protein.map((s) => s.slotId));
    pillars.push(pillar('protein_variety', [], 'missing'));
  }

  const leafy = active.filter((s) => s.slotId === 'leafy_greens');
  if (leafy.length > 0) {
    pillars.push(pillar('leafy_greens', leafy.map((s) => s.slotId), 'covered'));
  } else {
    missing.push('leafy_greens');
    pillars.push(pillar('leafy_greens', [], 'missing'));
  }

  const otherProduce = active.filter(
    (s) => s.category === 'produce' && s.slotId !== 'leafy_greens',
  );
  if (otherProduce.length > 0) {
    pillars.push(pillar('other_veg_fruit', otherProduce.map((s) => s.slotId), 'covered'));
  } else {
    missing.push(
      ...slots
        .filter((s) => s.category === 'produce' && s.slotId !== 'leafy_greens')
        .map((s) => s.slotId),
    );
    pillars.push(pillar('other_veg_fruit', [], 'missing'));
  }

  const dairyInfant = active.filter((s) => s.category === 'dairy_infant');
  const formula = dairyInfant.filter((s) => s.slotId === 'infant_formula');
  const adultMilkActive = dairyInfant.some((s) => s.slotId === 'adult_milk');

  let dairyStatus: PillarStatus = 'missing';
  if (dairyInfant.length > 0) {
    const formulaCoveredInC1 =
      periodMode === 'cutoff2' &&
      adultMilkActive &&
      formula.length > 0 &&
      formula.every((s) => s.included && s.cutoffPolicy === 'frontload_c1');
    dairyStatus = formulaCoveredInC1 ? 'covered_in_c1' : 'covered';
  } else {
    missing.push(
      ...slots.filter((s) => s.category === 'dairy_infant').map((s) => s.slotId),
    );
  }
  pillars.push(pillar('dairy_infant', dairyInfant.map((s) => s.slotId), dairyStatus));

  const coveredPillars = pillars.filter((p) => p.status !== 'missing').length;
  const score = coveredPillars * 20;
  return {
    score,
    label: scoreLabel(score),
    coveredPillars,
    totalPillars: PILLAR_KEYS.length,
    pillars,
    missingSlotIds: missing,
    customCount: customCount(slots),
    wholeGrainActive: wholeGrainActive(slots),
  };
}

function scoreLabel(score: number): string {
  if (score >= 90) return 'Excellent';
  if (score >= 70) return 'Good';
  if (score >= 50) return 'Fair';
  if (score > 0) return 'Needs work';
  return 'Empty basket';
}
