import { Routes } from '@angular/router';
import { GroceryBudgetShellComponent } from './features/grocery-budget/grocery-budget-shell.component';
import { HomePageComponent } from './features/grocery-budget/home/home-page.component';
import { HouseholdStepComponent } from './features/grocery-budget/steps/household-step.component';
import { QuickPickStepComponent } from './features/grocery-budget/steps/quick-pick-step.component';
import { BasketWorkspaceComponent } from './features/grocery-budget/steps/basket-workspace.component';

export const routes: Routes = [
  { path: '', component: HomePageComponent, pathMatch: 'full' },
  {
    path: '',
    component: GroceryBudgetShellComponent,
    children: [
      { path: 'household', component: HouseholdStepComponent },
      { path: 'quick-pick', component: QuickPickStepComponent },
      { path: 'basket', component: BasketWorkspaceComponent },
    ],
  },
  { path: '**', redirectTo: '' },
];
