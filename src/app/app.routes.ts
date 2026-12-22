import { Routes } from '@angular/router';
import { HouseholdStepComponent } from './features/grocery-budget/steps/household-step.component';
import { QuickPickStepComponent } from './features/grocery-budget/steps/quick-pick-step.component';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'household' },
  { path: 'household', component: HouseholdStepComponent },
  { path: 'quick-pick', component: QuickPickStepComponent },
  { path: '**', redirectTo: 'household' },
];
