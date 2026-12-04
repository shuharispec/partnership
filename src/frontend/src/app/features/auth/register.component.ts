import { CommonModule } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ParsedApiError } from '../../core/models/partner.models';
import { AuthService } from '../../core/services/auth.service';
import { parseApiError } from '../../core/utils/api-error.util';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  template: `
    <div class="min-h-screen bg-stone-50 flex items-center justify-center px-4 py-12">
      <div class="w-full max-w-md bg-white rounded-2xl border border-stone-200 shadow-sm p-8 space-y-6">
        <div class="flex items-center gap-3">
          <span class="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-teal-700 text-white font-bold text-sm shadow-sm">
            PS
          </span>
          <div>
            <h1 class="text-xl font-bold tracking-tight text-slate-900">Create Operator Account</h1>
            <p class="text-xs text-slate-500">Register to manage B2B partners</p>
          </div>
        </div>

        @if (apiError()) {
          <div class="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800" role="alert">
            {{ apiError()!.message }}
          </div>
        }

        <form [formGroup]="form" (ngSubmit)="onSubmit()" class="space-y-4" novalidate>
          <div>
            <label for="register-fullName" class="block text-sm font-medium text-slate-700">Full Name (optional)</label>
            <input
              id="register-fullName"
              type="text"
              formControlName="fullName"
              placeholder="Alex Rivera"
              class="mt-1.5 block w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div>
            <label for="register-email" class="block text-sm font-medium text-slate-700">Email</label>
            <input
              id="register-email"
              type="email"
              formControlName="email"
              autocomplete="email"
              placeholder="operator@company.com"
              class="mt-1.5 block w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
            @for (err of getFieldErrors('email'); track err) {
              <p class="mt-1 text-xs text-rose-600">{{ err }}</p>
            }
          </div>

          <div>
            <label for="register-password" class="block text-sm font-medium text-slate-700">Password</label>
            <input
              id="register-password"
              type="password"
              formControlName="password"
              autocomplete="new-password"
              placeholder="Min 8 chars, upper, lower & digit"
              class="mt-1.5 block w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
            @for (err of getFieldErrors('password'); track err) {
              <p class="mt-1 text-xs text-rose-600">{{ err }}</p>
            }
          </div>

          <button
            type="submit"
            [disabled]="submitting()"
            class="w-full rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50 shadow-sm transition-colors"
          >
            {{ submitting() ? 'Creating account…' : 'Create account' }}
          </button>
        </form>

        <p class="text-center text-xs text-slate-500">
          Already have an account?
          <a routerLink="/login" class="font-semibold text-teal-700 hover:text-teal-900">Sign in</a>
        </p>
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

    const { fullName, email, password } = this.form.getRawValue();
    this.auth
      .register({
        email: email.trim(),
        password,
        fullName: fullName.trim() || undefined
      })
      .subscribe({
        next: () => {
          this.submitting.set(false);
          void this.router.navigate(['/partners']);
        },
        error: (err) => {
          this.submitting.set(false);
          this.apiError.set(parseApiError(err));
        }
      });
  }

  getFieldErrors(field: 'email' | 'password'): string[] {
    const errors: string[] = [];
    const control = this.form.controls[field];

    if (control.touched && control.errors) {
      if (control.errors['required']) {
        errors.push(`${field.charAt(0).toUpperCase() + field.slice(1)} is required.`);
      }
      if (control.errors['email']) {
        errors.push('Enter a valid email address.');
      }
      if (control.errors['minlength']) {
        errors.push(`Minimum length is ${control.errors['minlength'].requiredLength} characters.`);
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
