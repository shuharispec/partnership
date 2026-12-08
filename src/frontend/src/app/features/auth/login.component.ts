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

            <div class="rounded-lg bg-canvas border border-edge px-3.5 py-2.5 text-xs text-ink-secondary space-y-1">
              <p class="font-medium text-ink">Local Dev Demo Accounts:</p>
              <p class="font-mono"><span class="font-semibold text-ink">Admin:</span> admin&#64;partnership.local / Admin123!ChangeMe</p>
              <p class="font-mono"><span class="font-semibold text-ink">Partner:</span> partner&#64;partnership.local / Partner123!ChangeMe</p>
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

  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]]
  });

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
