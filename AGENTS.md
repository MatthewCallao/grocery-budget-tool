# Grocery Budget Tool — Engineering Rules

- Target: Philippine household grocery planner (Mandaue/Cebu baseline, ₱).
- Folder boundaries:
  - `core/models/*` & `core/domain/*`: Pure TypeScript only. Zero Angular imports, zero `localStorage`.
  - `core/data/*`: Starter baselines (`starter-basket.ts`).
  - `core/state/*`: `GroceryBudgetStore` (Signals, `schemaVersion` migration, `localStorage`).
  - `features/grocery-budget/*`: Standalone UI components.
- Cutoff labels: Use `Buy once (Days 1–15)` (`frontload_c1`) and `Split 50/50` (`split_even`). Never revert to `Front-loaded C1`.
- Reconciliation: Cutoff 1 + Cutoff 2 quantities must reconcile to `monthlyQty`.
- Household guards: Require >=1 adult/senior if infants > 0; hide infant formula slots when `infants + toddlers === 0`.
- Persistence invariants:
  - Preserve `priceLocked: true` options on store-tier switches (_palengke_ ↔ _supermarket_).
  - Keep run-level overrides (`skippedSlotIds`, `checkedOffIds`) separate so `startNewCutoff()` clears only temporary skips.
- Nutrition meter: 5-pillar Slot-Balance Meter (0–100). On Cutoff 2, front-loaded formula counts as `Formula covered in C1` without penalty.
