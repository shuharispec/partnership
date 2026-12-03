import { Routes } from '@angular/router';
import { PartnerListComponent } from './features/partners/partner-list.component';

export const routes: Routes = [
  { path: '', redirectTo: 'partners', pathMatch: 'full' },
  { path: 'partners', component: PartnerListComponent },
  { path: '**', redirectTo: 'partners' }
];
