# Project memory

## Product intent & audience

- Philippine household grocery budgeting tool (Mandaue/Cebu baseline, PHP pricing).
- Targets households with mixed age members, incl. infants/toddlers; supports palengke vs supermarket price comparison.
- Built in slices; Slice A delivered: pure domain layer (models, household multiplier, cutoff splitter, slot-balance meter, starter basket seed) + 36 passing unit tests.

## Brand personality & voice

- Practical, budget-conscious, family-oriented; friendly Filipino-household context (palengke terminology, peso amounts).

## Visual design & UX direction

- Concepts in domain model that will shape UI: cadence labels "Buy once (Days 1–15)" and "Split 50/50"; Slot-Balance Meter as a 0–100 score across 5 pillars; "Formula covered in C1" pill on Cutoff 2.
- No concrete visual design decisions yet.

## Decisions, constraints & rationale

- Stack: Angular CLI (router, forms, rxjs, zone.js).
- `src/app/core/{models,domain,data}` must stay pure: zero Angular imports, no services, no localStorage.
- Exact model contracts exported from `grocery-models.ts`: `PeriodMode`, `CutoffPolicy`, `SlotCategory`, `MultiplierBucket`, `HouseholdCounts`, `SlotOption`, `GrocerySlot`, `CutoffRow`, `SlotBalanceResult`.
- Household multiplier: age-bracket multipliers relative to 1.0 adult; pantry floor `Math.max(1, Math.ceil(raw))` when ≥1 non-infant member (0 if infants-only); validation rejects 0 members and infants with zero non-infants; hide `infant_items` when infants + toddlers === 0.
- Cutoff splitter: `frontload_c1` → Cutoff 1 gets full monthlyQty; `split_even` rounds odd qty up on Cutoff 1 (`Math.ceil(qty/2)`) so cutoff1 + cutoff2 === monthlyQty.
- Slot-Balance Meter: 5 pillars × 20 pts (Grains & Staples, Protein Variety requiring 2+ active protein slots, Leafy Greens, Other Veg & Fruit, Dairy & Infant); custom items never penalize score (tracked via `customCount`); front-loaded formula on Cutoff 2 with adult milk active scores full points with 'covered_in_c1' status.
- Tests run via Vitest with globals enabled (spec files free of framework imports); 36 tests across three spec files; full Angular build compiles.
- Test scripts added to package.json: `npm run test` (single run) and `npm run test:watch` (watch mode); verified not to break the build.

## Open questions & assumptions

- Store/UI layers (state store, localStorage wiring, Angular components) deferred to next slice.
- Specific age-bracket multiplier values and starter-basket prices are seeded baselines; may need tuning after user feedback.