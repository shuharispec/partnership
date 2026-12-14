import { Routes } from '@angular/router';
import { provideTranslocoScope } from '@jsverse/transloco';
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
  { path: 'login', component: LoginComponent, canActivate: [guestGuard], providers: [provideTranslocoScope('auth')] },
  { path: 'register', component: RegisterComponent, canActivate: [guestGuard], providers: [provideTranslocoScope('auth')] },
  { path: 'pending-activation', component: PendingActivationComponent, canActivate: [authGuard], providers: [provideTranslocoScope('auth')] },
  { path: 'dashboard', component: DashboardComponent, canActivate: [workspaceGuard], providers: [provideTranslocoScope('dashboard')] },
  { path: 'campaigns', component: CampaignsComponent, canActivate: [workspaceGuard], providers: [provideTranslocoScope('campaigns')] },
  { path: 'campaigns/:id', component: CampaignDetailComponent, canActivate: [workspaceGuard], providers: [provideTranslocoScope('campaigns')] },
  { path: 'approvals', component: ApprovalsComponent, canActivate: [adminGuard], providers: [provideTranslocoScope('approvals')] },
  { path: 'treasury', component: TreasuryComponent, canActivate: [adminGuard], providers: [provideTranslocoScope('treasury')] },
  { path: 'partners', component: PartnerListComponent, canActivate: [adminGuard], providers: [provideTranslocoScope('partners')] },
  { path: 'design-system', component: DesignSystemShowcaseComponent, providers: [provideTranslocoScope({ scope: 'design-system', alias: 'designSystem' })] },
  { path: '**', redirectTo: 'dashboard' }
];
