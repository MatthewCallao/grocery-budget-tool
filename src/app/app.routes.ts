import { Routes } from '@angular/router';
import { GroceryBudgetShellComponent } from './features/grocery-budget/grocery-budget-shell.component';
import { HouseholdStepComponent } from './features/grocery-budget/steps/household-step.component';
import { QuickPickStepComponent } from './features/grocery-budget/steps/quick-pick-step.component';
import { BasketWorkspaceComponent } from './features/grocery-budget/steps/basket-workspace.component';

export const routes: Routes = [
  {
    path: '',
    component: GroceryBudgetShellComponent,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'household' },
      { path: 'household', component: HouseholdStepComponent },
      { path: 'quick-pick', component: QuickPickStepComponent },
      { path: 'basket', component: BasketWorkspaceComponent },
      { path: '**', redirectTo: 'household' },
    ],
  },
];
