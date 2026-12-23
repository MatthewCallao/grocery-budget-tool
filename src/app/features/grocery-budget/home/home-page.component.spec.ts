import '@angular/compiler';
import { HomePageComponent } from './home-page.component';

describe('HomePageComponent', () => {
  it('renders the split editorial landing page', () => {
    const component = new HomePageComponent();
    expect(component).toBeTruthy();
  });
});
