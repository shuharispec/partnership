import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { ApiErrorTranslatorService } from '../../core/i18n/api-error-translator.service';
import { ParsedApiError } from '../../core/models/partner.models';
import { AuthService } from '../../core/services/auth.service';
import {
  UiAlertComponent,
  UiButtonComponent,
  UiCardComponent,
  UiInputComponent,
  UiLanguageSwitcherComponent
} from '../../shared/ui';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    TranslocoPipe,
    UiAlertComponent,
    UiButtonComponent,
    UiCardComponent,
    UiInputComponent,
    UiLanguageSwitcherComponent
  ],
  template: `
    <div class="min-h-screen bg-canvas flex items-center justify-center px-4 py-12">
      <div class="w-full max-w-md">
        <ui-card padding="lg">
          <div class="space-y-6">
            <div class="flex items-start justify-between gap-3">
              <div class="flex items-center gap-3">
                <span class="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-brand text-surface font-bold text-sm shadow-sm shrink-0">
                  PS
                </span>
                <div>
                  <h1 class="text-xl font-bold tracking-tight text-ink">{{ 'auth.register.title' | transloco }}</h1>
                  <p class="text-xs text-ink-muted">{{ 'auth.register.subtitle' | transloco }}</p>
                </div>
              </div>
              <ui-language-switcher />
            </div>

            @if (apiError()) {
              <ui-alert tone="error" [message]="apiError()!.message" />
            }

            <form [formGroup]="form" (ngSubmit)="onSubmit()" class="space-y-4" novalidate>
              <ui-input
                id="register-fullName"
                [label]="'auth.register.fullName' | transloco"
                type="text"
                formControlName="fullName"
                [placeholder]="'auth.register.fullNamePlaceholder' | transloco"
                [errors]="getFieldErrors('fullName')"
              />

              <ui-input
                id="register-taxId"
                [label]="'auth.register.taxId' | transloco"
                type="text"
                mask="taxId"
                formControlName="taxId"
                [placeholder]="'auth.register.taxIdPlaceholder' | transloco"
                [monospace]="true"
                [errors]="getFieldErrors('taxId')"
              />

              <ui-input
                id="register-email"
                [label]="'auth.register.email' | transloco"
                type="email"
                formControlName="email"
                autocomplete="email"
                [placeholder]="'auth.register.emailPlaceholder' | transloco"
                [errors]="getFieldErrors('email')"
              />

              <ui-input
                id="register-password"
                [label]="'auth.register.password' | transloco"
                type="password"
                formControlName="password"
                autocomplete="new-password"
                [placeholder]="'auth.register.passwordPlaceholder' | transloco"
                [errors]="getFieldErrors('password')"
              />

              <ui-button type="submit" variant="primary" [fullWidth]="true" [loading]="submitting()">
                {{ (submitting() ? 'auth.register.submitting' : 'auth.register.submit') | transloco }}
              </ui-button>
            </form>

            <p class="text-center text-xs text-ink-muted">
              {{ 'auth.register.alreadyHaveAccount' | transloco }}
              <a routerLink="/login" class="font-semibold text-brand hover:text-brand-hover">{{ 'auth.register.signIn' | transloco }}</a>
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
  private readonly apiErrors = inject(ApiErrorTranslatorService);
  private readonly transloco = inject(TranslocoService);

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
          this.apiError.set(this.apiErrors.parse(err));
        }
      });
  }

  getFieldErrors(field: 'fullName' | 'taxId' | 'email' | 'password'): string[] {
    const errors: string[] = [];
    const control = this.form.controls[field];

    if (control.touched && control.errors) {
      const fieldLabel = this.transloco.translate(`auth.register.${field}`);
      if (control.errors['required']) {
        errors.push(this.transloco.translate('auth.register.validation.required', { field: fieldLabel }));
      }
      if (control.errors['email']) {
        errors.push(this.transloco.translate('auth.register.validation.email'));
      }
      if (control.errors['minlength']) {
        errors.push(
          this.transloco.translate('auth.register.validation.minLength', {
            min: control.errors['minlength'].requiredLength
          })
        );
      }
      if (control.errors['maxlength']) {
        errors.push(
          this.transloco.translate('auth.register.validation.maxLength', {
            max: control.errors['maxlength'].requiredLength
          })
        );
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
