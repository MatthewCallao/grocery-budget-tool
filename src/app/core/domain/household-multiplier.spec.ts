import { HouseholdCounts } from '../models/grocery-models';
import {
  BRACKET_MULTIPLIERS,
  householdMultiplier,
  showInfantSlots,
  validateHousehold,
} from './household-multiplier';

function counts(partial: Partial<HouseholdCounts>): HouseholdCounts {
  return {
    adults: 0,
    seniors: 0,
    teens: 0,
    children: 0,
    toddlers: 0,
    infants: 0,
    ...partial,
  };
}

describe('householdMultiplier', () => {
  it('uses 1.0 for a solo adult across general buckets', () => {
    const solo = counts({ adults: 1 });
    expect(householdMultiplier(solo, 'grains')).toBe(1);
    expect(householdMultiplier(solo, 'protein')).toBe(1);
    expect(householdMultiplier(solo, 'produce')).toBe(1);
    expect(householdMultiplier(solo, 'dairy_adult')).toBe(1);
  });

  it('scales teens above adults for grains', () => {
    const family = counts({ adults: 2, teens: 1 });
    expect(householdMultiplier(family, 'grains')).toBe(
      BRACKET_MULTIPLIERS.grains.adults * 2 + BRACKET_MULTIPLIERS.grains.teens,
    );
  });

  it('counts seniors at their bracket multiplier, not 1.0', () => {
    const elders = counts({ seniors: 2 });
    expect(householdMultiplier(elders, 'produce')).toBe(
      BRACKET_MULTIPLIERS.produce.seniors * 2,
    );
  });

  it('applies the pantry floor of 1 for any non-infant household', () => {
    const one = counts({ adults: 1 });
    expect(householdMultiplier(one, 'pantry')).toBe(1);
    const tiny = counts({ toddlers: 1 });
    expect(householdMultiplier(tiny, 'pantry')).toBe(1);
  });

  it('rounds the pantry raw multiplier up with Math.max(1, Math.ceil(raw))', () => {
    const family = counts({ adults: 2, children: 1 });
    const raw =
      BRACKET_MULTIPLIERS.pantry.adults * 2 + BRACKET_MULTIPLIERS.pantry.children;
    expect(householdMultiplier(family, 'pantry')).toBe(Math.max(1, Math.ceil(raw)));
  });

  it('returns 0 pantry when only infants are present', () => {
    const infantsOnly = counts({ infants: 2 });
    expect(householdMultiplier(infantsOnly, 'pantry')).toBe(0);
  });

  it('scales infant_items by infants and toddlers only', () => {
    const family = counts({ adults: 2, infants: 1, toddlers: 1 });
    expect(householdMultiplier(family, 'infant_items')).toBe(
      BRACKET_MULTIPLIERS.infant_items.infants + BRACKET_MULTIPLIERS.infant_items.toddlers,
    );
    const noKids = counts({ adults: 2 });
    expect(householdMultiplier(noKids, 'infant_items')).toBe(0);
  });
});

describe('validateHousehold', () => {
  it('rejects a household with 0 total members', () => {
    const result = validateHousehold(counts({}));
    expect(result.valid).toBe(false);
    expect(result.error).toBeTruthy();
  });

  it('rejects infants > 0 when non-infant count is 0', () => {
    const result = validateHousehold(counts({ infants: 1 }));
    expect(result.valid).toBe(false);
    expect(result.error).toContain('adult or senior');
  });

  it('accepts 0 adults + 1 infant as an error case with a clear message', () => {
    const result = validateHousehold(counts({ infants: 1, toddlers: 0 }));
    expect(result.valid).toBe(false);
  });

  it('accepts a solo adult household', () => {
    expect(validateHousehold(counts({ adults: 1 })).valid).toBe(true);
  });

  it('accepts 2 adults + 1 teen + 1 infant', () => {
    const result = validateHousehold(counts({ adults: 2, teens: 1, infants: 1 }));
    expect(result.valid).toBe(true);
  });
});

describe('showInfantSlots', () => {
  it('hides infant slots when infants + toddlers is 0', () => {
    expect(showInfantSlots(counts({ adults: 3 }))).toBe(false);
    expect(showInfantSlots(counts({ adults: 1, teens: 2, children: 1 }))).toBe(false);
  });

  it('shows infant slots for any infant or toddler', () => {
    expect(showInfantSlots(counts({ adults: 1, infants: 1 }))).toBe(true);
    expect(showInfantSlots(counts({ adults: 1, toddlers: 1 }))).toBe(true);
  });
});
