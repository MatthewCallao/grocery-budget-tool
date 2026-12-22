import { Component, inject } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideRouter, Router, RouterOutlet } from '@angular/router';
import { routes } from './app/app.routes';
import { GroceryBudgetStore } from './app/core/state/grocery-budget.store';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet],
  template: `<router-outlet />`,
})
export class App {
  private readonly router = inject(Router);
  private readonly store = inject(GroceryBudgetStore);

  continueToQuickPick(): void {
    if (this.store.validation().valid) {
      void this.router.navigateByUrl('/quick-pick');
    }
  }

  backToHousehold(): void {
    void this.router.navigateByUrl('/household');
  }
}

bootstrapApplication(App, {
  providers: [
    provideRouter(routes),
    GroceryBudgetStore,
  ],
});
