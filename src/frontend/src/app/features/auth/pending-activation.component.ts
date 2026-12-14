import { Component, inject } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { AuthService } from '../../core/services/auth.service';
import { UiAlertComponent, UiButtonComponent, UiCardComponent } from '../../shared/ui';

@Component({
  selector: 'app-pending-activation',
  standalone: true,
  imports: [TranslocoPipe, UiAlertComponent, UiButtonComponent, UiCardComponent],
  template: `
    <div class="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <ui-card padding="lg">
        <div class="space-y-5">
          <div>
            <h1 class="text-xl font-bold tracking-tight text-ink">{{ 'auth.pendingActivation.title' | transloco }}</h1>
            <p class="text-sm text-ink-muted mt-1">
              {{ 'auth.pendingActivation.signedInAs' | transloco }} <span class="font-mono text-ink">{{ auth.userEmail() }}</span>
            </p>
          </div>

          <ui-alert
            tone="info"
            [title]="'auth.pendingActivation.alertTitle' | transloco"
            [message]="'auth.pendingActivation.alertMessage' | transloco"
          />

          <p class="text-xs text-ink-muted">
            {{ 'auth.pendingActivation.hint' | transloco }}
          </p>

          <div class="flex justify-end">
            <ui-button variant="secondary" (clicked)="auth.logout()">
              {{ 'shell.signOut' | transloco }}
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
