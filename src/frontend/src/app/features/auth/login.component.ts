import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ParsedApiError } from '../../core/models/partner.models';
import { AuthService } from '../../core/services/auth.service';
import { parseApiError } from '../../core/utils/api-error.util';
import { UiAlertComponent, UiButtonComponent, UiCardComponent, UiInputComponent } from '../../shared/ui';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, UiAlertComponent, UiButtonComponent, UiCardComponent, UiInputComponent],
  template: `
    <div class="min-h-screen bg-canvas flex items-center justify-center px-4 py-12">
      <div class="w-full max-w-md">
        <ui-card padding="lg">
          <div class="space-y-6">
            <div class="flex items-center gap-3">
              <span class="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-brand text-surface font-bold text-sm shadow-sm">
                PS
              </span>
              <div>
                <h1 class="text-xl font-bold tracking-tight text-ink">Sign in to Partnership</h1>
                <p class="text-xs text-ink-muted">B2B Partner Management & Onboarding</p>
              </div>
            </div>

            @if (apiError()) {
              <ui-alert tone="error" [message]="apiError()!.message" />
            }

            <form [formGroup]="form" (ngSubmit)="onSubmit()" class="space-y-4" novalidate>
              <ui-input
                id="login-email"
                label="Email"
                type="email"
                formControlName="email"
                autocomplete="email"
                placeholder="admin@partnership.local"
                [errors]="form.controls.email.touched && form.controls.email.invalid ? ['Enter a valid email address.'] : []"
              />

              <ui-input
                id="login-password"
                label="Password"
                type="password"
                formControlName="password"
                autocomplete="current-password"
                placeholder="••••••••"
                [errors]="form.controls.password.touched && form.controls.password.invalid ? ['Password is required.'] : []"
              />

              <ui-button type="submit" variant="primary" [fullWidth]="true" [loading]="submitting()">
                {{ submitting() ? 'Signing in…' : 'Sign in' }}
              </ui-button>
            </form>

            <div class="rounded-lg bg-canvas border border-edge p-3 text-xs text-ink-secondary space-y-2">
              <p class="font-medium text-ink">Local Dev Demo Accounts (click to fill):</p>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                @for (demo of demoAccounts; track demo.email) {
                  <ui-button
                    variant="secondary"
                    size="sm"
                    [fullWidth]="true"
                    [tooltip]="demo.email + ' / ' + demo.password"
                    (clicked)="fillDemoCredentials(demo.email, demo.password)"
                  >
                    {{ demo.label }}
                  </ui-button>
                }
              </div>
              <div class="space-y-0.5 text-[11px] font-mono text-ink-muted">
                @for (demo of demoAccounts; track demo.email) {
                  <p>{{ demo.label }}: {{ demo.email }} / {{ demo.password }}</p>
                }
              </div>
            </div>

            <p class="text-center text-xs text-ink-muted">
              Need an account?
              <a routerLink="/register" class="font-semibold text-brand hover:text-brand-hover">Create account</a>
            </p>
          </div>
        </ui-card>
      </div>
    </div>
  `
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly submitting = signal(false);
  readonly apiError = signal<ParsedApiError | null>(null);

  readonly demoAccounts = [
    { label: 'Use Admin', email: 'admin@partnership.local', password: 'Admin123!ChangeMe' },
    { label: 'Use Partner', email: 'partner@partnership.local', password: 'Partner123!ChangeMe' }
  ] as const;

  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]]
  });

  fillDemoCredentials(email: string, password: string): void {
    this.form.setValue({ email, password });
    this.form.markAsDirty();
    this.apiError.set(null);
  }

  onSubmit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      return;
    }

    this.submitting.set(true);
    this.apiError.set(null);

    const { email, password } = this.form.getRawValue();
    this.auth.login({ email: email.trim(), password }).subscribe({
      next: () => {
        this.submitting.set(false);
        const target = this.auth.canAccessWorkspace() ? '/dashboard' : '/pending-activation';
        void this.router.navigate([target]);
      },
      error: (err) => {
        this.submitting.set(false);
        this.apiError.set(parseApiError(err));
      }
    });
  }
}
