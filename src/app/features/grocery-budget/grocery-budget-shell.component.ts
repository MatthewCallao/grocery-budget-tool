import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { EditUsualsDrawerComponent } from './components/edit-usuals-drawer.component';
import { ExportChecklistModalComponent } from './components/export-checklist-modal.component';

@Component({
  selector: 'app-grocery-budget-shell',
  standalone: true,
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    EditUsualsDrawerComponent,
    ExportChecklistModalComponent,
  ],
  templateUrl: './grocery-budget-shell.component.html',
  styleUrl: './grocery-budget-shell.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GroceryBudgetShellComponent {
  readonly editOpen = signal(false);
  readonly exportOpen = signal(false);
}
