import { Routes } from '@angular/router';
import { adminGuard, authGuard, guestGuard, workspaceGuard } from './core/guards/auth.guard';
import { ApprovalsComponent } from './features/approvals/approvals.component';
import { LoginComponent } from './features/auth/login.component';
import { PendingActivationComponent } from './features/auth/pending-activation.component';
import { RegisterComponent } from './features/auth/register.component';
import { CampaignDetailComponent } from './features/campaigns/campaign-detail.component';
import { CampaignsComponent } from './features/campaigns/campaigns.component';
import { DashboardComponent } from './features/dashboard/dashboard.component';
import { DesignSystemShowcaseComponent } from './features/design-system/design-system-showcase.component';
import { PartnerListComponent } from './features/partners/partner-list.component';
import { TreasuryComponent } from './features/treasury/treasury.component';

export const routes: Routes = [
  { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
  { path: 'login', component: LoginComponent, canActivate: [guestGuard] },
  { path: 'register', component: RegisterComponent, canActivate: [guestGuard] },
  { path: 'pending-activation', component: PendingActivationComponent, canActivate: [authGuard] },
  { path: 'dashboard', component: DashboardComponent, canActivate: [workspaceGuard] },
  { path: 'campaigns', component: CampaignsComponent, canActivate: [workspaceGuard] },
  { path: 'campaigns/:id', component: CampaignDetailComponent, canActivate: [workspaceGuard] },
  { path: 'approvals', component: ApprovalsComponent, canActivate: [adminGuard] },
  { path: 'treasury', component: TreasuryComponent, canActivate: [adminGuard] },
  { path: 'partners', component: PartnerListComponent, canActivate: [adminGuard] },
  { path: 'design-system', component: DesignSystemShowcaseComponent },
  { path: '**', redirectTo: 'dashboard' }
];
