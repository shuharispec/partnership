import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/guards/auth.guard';
import { LoginComponent } from './features/auth/login.component';
import { RegisterComponent } from './features/auth/register.component';
import { DesignSystemShowcaseComponent } from './features/design-system/design-system-showcase.component';
import { DashboardComponent } from './features/dashboard/dashboard.component';
import { PartnerListComponent } from './features/partners/partner-list.component';

export const routes: Routes = [
  { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
  { path: 'login', component: LoginComponent, canActivate: [guestGuard] },
  { path: 'register', component: RegisterComponent, canActivate: [guestGuard] },
  { path: 'dashboard', component: DashboardComponent, canActivate: [authGuard] },
  { path: 'partners', component: PartnerListComponent, canActivate: [authGuard] },
  { path: 'design-system', component: DesignSystemShowcaseComponent },
  { path: '**', redirectTo: 'dashboard' }
];
