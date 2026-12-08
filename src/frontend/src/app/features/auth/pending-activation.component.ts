import { Component, inject } from '@angular/core';
import { AuthService } from '../../core/services/auth.service';
import { UiAlertComponent, UiButtonComponent, UiCardComponent } from '../../shared/ui';

@Component({
  selector: 'app-pending-activation',
  standalone: true,
  imports: [UiAlertComponent, UiButtonComponent, UiCardComponent],
  template: `
    <div class="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <ui-card padding="lg">
        <div class="space-y-5">
          <div>
            <h1 class="text-xl font-bold tracking-tight text-ink">Account Registered — Pending Promotion</h1>
            <p class="text-sm text-ink-muted mt-1">
              Signed in as <span class="font-mono text-ink">{{ auth.userEmail() }}</span>
            </p>
          </div>

          <ui-alert
            tone="info"
            title="Awaiting Admin Approval"
            message="Your personal account is active in the system, but an Administrator must promote you to Partner or Admin before you can access the Cap Table, Campaigns, or Adhesion Simulator."
          />

          <p class="text-xs text-ink-muted">
            Once an Administrator promotes your account, sign out and sign back in to refresh your session permissions.
          </p>

          <div class="flex justify-end">
            <ui-button variant="secondary" (clicked)="auth.logout()">
              Sign out
            </ui-button>
          </div>
        </div>
      </ui-card>
    </div>
  `
})
export class PendingActivationComponent {
  readonly auth = inject(AuthService);
}
