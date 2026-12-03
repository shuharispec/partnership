import { CommonModule } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ParsedApiError } from '../../core/models/partner.models';
import { AuthService } from '../../core/services/auth.service';
import { parseApiError } from '../../core/utils/api-error.util';

@Component({
  selector: 'app-login',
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
            <h1 class="text-xl font-bold tracking-tight text-slate-900">Sign in to Partnership</h1>
            <p class="text-xs text-slate-500">B2B Partner Management & Onboarding</p>
          </div>
        </div>

        @if (apiError()) {
          <div class="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800" role="alert">
            {{ apiError()!.message }}
          </div>
        }

        <form [formGroup]="form" (ngSubmit)="onSubmit()" class="space-y-4" novalidate>
          <div>
            <label for="login-email" class="block text-sm font-medium text-slate-700">Email</label>
            <input
              id="login-email"
              type="email"
              formControlName="email"
              autocomplete="email"
              placeholder="admin@partnership.local"
              class="mt-1.5 block w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
            @if (form.controls.email.touched && form.controls.email.invalid) {
              <p class="mt-1 text-xs text-rose-600">Enter a valid email address.</p>
            }
          </div>

          <div>
            <label for="login-password" class="block text-sm font-medium text-slate-700">Password</label>
            <input
              id="login-password"
              type="password"
              formControlName="password"
              autocomplete="current-password"
              placeholder="••••••••"
              class="mt-1.5 block w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
            @if (form.controls.password.touched && form.controls.password.invalid) {
              <p class="mt-1 text-xs text-rose-600">Password is required.</p>
            }
          </div>

          <button
            type="submit"
            [disabled]="submitting()"
            class="w-full rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50 shadow-sm transition-colors"
          >
            {{ submitting() ? 'Signing in…' : 'Sign in' }}
          </button>
        </form>

        <div class="rounded-lg bg-stone-50 border border-stone-200 px-3.5 py-2.5 text-xs text-slate-600 space-y-0.5">
          <p class="font-medium text-slate-700">Local Dev Demo Account:</p>
          <p class="font-mono">admin&#64;partnership.local / Admin123!ChangeMe</p>
        </div>

        <p class="text-center text-xs text-slate-500">
          Need an operator account?
          <a routerLink="/register" class="font-semibold text-teal-700 hover:text-teal-900">Create account</a>
        </p>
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
        void this.router.navigate(['/partners']);
      },
      error: (err) => {
        this.submitting.set(false);
        this.apiError.set(parseApiError(err));
      }
    });
  }
}
