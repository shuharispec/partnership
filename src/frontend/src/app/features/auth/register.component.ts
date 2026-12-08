import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ParsedApiError } from '../../core/models/partner.models';
import { AuthService } from '../../core/services/auth.service';
import { parseApiError } from '../../core/utils/api-error.util';
import { UiAlertComponent, UiButtonComponent, UiCardComponent, UiInputComponent } from '../../shared/ui';

@Component({
  selector: 'app-register',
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
                <h1 class="text-xl font-bold tracking-tight text-ink">Create Account</h1>
                <p class="text-xs text-ink-muted">Register as a person to request partnership access</p>
              </div>
            </div>

            @if (apiError()) {
              <ui-alert tone="error" [message]="apiError()!.message" />
            }

            <form [formGroup]="form" (ngSubmit)="onSubmit()" class="space-y-4" novalidate>
              <ui-input
                id="register-fullName"
                label="Full Name"
                type="text"
                formControlName="fullName"
                placeholder="Alex Rivera"
                [errors]="getFieldErrors('fullName')"
              />

              <ui-input
                id="register-taxId"
                label="Tax ID"
                type="text"
                mask="taxId"
                formControlName="taxId"
                placeholder="123.456.789-00"
                [monospace]="true"
                [errors]="getFieldErrors('taxId')"
              />

              <ui-input
                id="register-email"
                label="Email"
                type="email"
                formControlName="email"
                autocomplete="email"
                placeholder="alex@company.com"
                [errors]="getFieldErrors('email')"
              />

              <ui-input
                id="register-password"
                label="Password"
                type="password"
                formControlName="password"
                autocomplete="new-password"
                placeholder="Min 8 chars, upper, lower & digit"
                [errors]="getFieldErrors('password')"
              />

              <ui-button type="submit" variant="primary" [fullWidth]="true" [loading]="submitting()">
                {{ submitting() ? 'Creating account…' : 'Create account' }}
              </ui-button>
            </form>

            <p class="text-center text-xs text-ink-muted">
              Already have an account?
              <a routerLink="/login" class="font-semibold text-brand hover:text-brand-hover">Sign in</a>
            </p>
          </div>
        </ui-card>
      </div>
    </div>
  `
})
export class RegisterComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly submitting = signal(false);
  readonly apiError = signal<ParsedApiError | null>(null);

  readonly form = this.fb.nonNullable.group({
    fullName: ['', [Validators.maxLength(150)]],
    taxId: ['', [Validators.required, Validators.maxLength(32)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]]
  });

  onSubmit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      return;
    }

    this.submitting.set(true);
    this.apiError.set(null);

    const { fullName, taxId, email, password } = this.form.getRawValue();
    this.auth
      .register({
        email: email.trim(),
        password,
        taxId: taxId.trim(),
        fullName: fullName.trim() || undefined
      })
      .subscribe({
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

  getFieldErrors(field: 'fullName' | 'taxId' | 'email' | 'password'): string[] {
    const errors: string[] = [];
    const control = this.form.controls[field];

    if (control.touched && control.errors) {
      if (control.errors['required']) {
        errors.push(`${field === 'taxId' ? 'Tax ID' : field.charAt(0).toUpperCase() + field.slice(1)} is required.`);
      }
      if (control.errors['email']) {
        errors.push('Enter a valid email address.');
      }
      if (control.errors['minlength']) {
        errors.push(`Password must be at least ${control.errors['minlength'].requiredLength} characters.`);
      }
      if (control.errors['maxlength']) {
        errors.push(`Maximum length is ${control.errors['maxlength'].requiredLength} characters.`);
      }
    }

    const serverErrors = this.apiError()?.fieldErrors[field];
    if (serverErrors) {
      for (const msg of serverErrors) {
        if (!errors.includes(msg)) {
          errors.push(msg);
        }
      }
    }

    return errors;
  }
}
