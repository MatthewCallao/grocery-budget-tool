import { HouseholdCounts, MultiplierBucket } from '../models/grocery-models';

export interface HouseholdValidation {
  valid: boolean;
  error?: string;
}

/**
 * Age-bracket multipliers relative to 1.0 adult. Infants and toddlers are
 * mostly covered by infant_items / dairy, so they contribute little to the
 * general buckets; pantry scales gently with every non-infant member.
 */
export const BRACKET_MULTIPLIERS: Record<
  MultiplierBucket,
  { adults: number; seniors: number; teens: number; children: number; toddlers: number; infants: number }
> = {
  grains: { adults: 1, seniors: 0.9, teens: 1.2, children: 0.7, toddlers: 0.4, infants: 0 },
  protein: { adults: 1, seniors: 0.9, teens: 1.1, children: 0.7, toddlers: 0.4, infants: 0 },
  produce: { adults: 1, seniors: 0.9, teens: 0.9, children: 0.6, toddlers: 0.3, infants: 0 },
  dairy_adult: { adults: 1, seniors: 1.1, teens: 1, children: 0.8, toddlers: 0.5, infants: 0 },
  infant_items: { adults: 0, seniors: 0, teens: 0, children: 0, toddlers: 0.5, infants: 1 },
  pantry: { adults: 1, seniors: 1, teens: 1, children: 0.8, toddlers: 0.5, infants: 0 },
};

export function validateHousehold(counts: HouseholdCounts): HouseholdValidation {
  const total =
    counts.adults + counts.seniors + counts.teens + counts.children + counts.toddlers + counts.infants;
  if (total === 0) {
    return { valid: false, error: 'Household must have at least 1 member.' };
  }
  const nonInfant = total - counts.infants;
  if (counts.infants > 0 && nonInfant === 0) {
    return {
      valid: false,
      error: 'An infant needs at least 1 adult or senior in the household.',
    };
  }
  return { valid: true };
}

export function householdMultiplier(counts: HouseholdCounts, bucket: MultiplierBucket): number {
  const m = BRACKET_MULTIPLIERS[bucket];
  const raw = m.adults * counts.adults + m.seniors * counts.seniors + m.teens * counts.teens +
    m.children * counts.children + m.toddlers * counts.toddlers + m.infants * counts.infants;

  if (bucket === 'pantry') {
    const nonInfant = counts.adults + counts.seniors + counts.teens + counts.children + counts.toddlers;
    if (nonInfant < 1) return 0;
    return Math.max(1, Math.ceil(raw));
  }
  if (bucket === 'infant_items') {
    return raw;
  }
  return Math.ceil(raw * 100) / 100;
}

export function showInfantSlots(counts: HouseholdCounts): boolean {
  return counts.infants + counts.toddlers > 0;
}
