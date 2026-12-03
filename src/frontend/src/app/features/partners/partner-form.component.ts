import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  CreatePartnerRequest,
  PARTNER_STATUSES,
  PARTNER_TIERS,
  ParsedApiError,
  Partner,
  PartnerStatus,
  PartnerTier,
  UpdatePartnerRequest
} from '../../core/models/partner.models';

@Component({
  selector: 'app-partner-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <div
      class="fixed inset-0 z-40 bg-slate-950/40 backdrop-blur-[1px] flex justify-end"
      role="dialog"
      aria-modal="true"
      [attr.aria-label]="partner ? 'Edit Partner' : 'Register Partner'"
    >
      <div class="w-full max-w-lg bg-white h-full shadow-2xl border-l border-stone-200 flex flex-col overflow-hidden">
        <header class="px-6 py-5 border-b border-stone-200 flex items-center justify-between bg-stone-50/70">
          <div>
            <h2 class="text-lg font-semibold text-slate-900 tracking-tight">
              {{ partner ? 'Edit Partner' : 'Register New Partner' }}
            </h2>
            <p class="text-xs text-slate-500 mt-0.5">
              {{ partner ? 'Update company profile, tier, or lifecycle status.' : 'Onboard a B2B partner into the directory.' }}
            </p>
          </div>
          <button
            type="button"
            (click)="cancelled.emit()"
            class="rounded-lg p-2 text-slate-400 hover:text-slate-700 hover:bg-stone-200/60 transition-colors"
            aria-label="Close drawer"
          >
            <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </header>

        <form [formGroup]="form" (ngSubmit)="onSubmit()" class="flex-1 overflow-y-auto p-6 space-y-5" novalidate>
          @if (apiError()) {
            <div class="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800" role="alert">
              <p class="font-medium">{{ apiError()!.message }}</p>
              @if (apiError()!.code) {
                <p class="text-xs font-mono text-rose-600 mt-1">Code: {{ apiError()!.code }}</p>
              }
            </div>
          }

          <div>
            <label for="partner-name" class="block text-sm font-medium text-slate-700">Company Name</label>
            <input
              id="partner-name"
              type="text"
              formControlName="name"
              placeholder="Acme Logistics Ltd."
              class="mt-1.5 block w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
            @for (err of getFieldErrors('name'); track err) {
              <p class="mt-1 text-xs text-rose-600">{{ err }}</p>
            }
          </div>

          <div>
            <label for="partner-taxId" class="block text-sm font-medium text-slate-700">Tax ID</label>
            <input
              id="partner-taxId"
              type="text"
              formControlName="taxId"
              placeholder="12.345.678/0001-99"
              class="mt-1.5 block w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2.5 text-sm font-mono text-slate-900 shadow-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
            <p class="mt-1 text-xs text-slate-400">Alphanumeric characters are normalized automatically (max 32).</p>
            @for (err of getFieldErrors('taxId'); track err) {
              <p class="mt-1 text-xs text-rose-600">{{ err }}</p>
            }
          </div>

          <div>
            <label for="partner-email" class="block text-sm font-medium text-slate-700">Contact Email</label>
            <input
              id="partner-email"
              type="email"
              formControlName="email"
              placeholder="onboarding@acmelogistics.com"
              class="mt-1.5 block w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
            @for (err of getFieldErrors('email'); track err) {
              <p class="mt-1 text-xs text-rose-600">{{ err }}</p>
            }
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label for="partner-tier" class="block text-sm font-medium text-slate-700">Tier</label>
              <select
                id="partner-tier"
                formControlName="tier"
                class="mt-1.5 block w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              >
                @for (tier of tiers; track tier) {
                  <option [value]="tier">{{ tier }}</option>
                }
              </select>
              @for (err of getFieldErrors('tier'); track err) {
                <p class="mt-1 text-xs text-rose-600">{{ err }}</p>
              }
            </div>

            <div>
              <label for="partner-status" class="block text-sm font-medium text-slate-700">Status</label>
              <select
                id="partner-status"
                formControlName="status"
                class="mt-1.5 block w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              >
                @for (status of statuses; track status) {
                  <option [value]="status">{{ status }}</option>
                }
              </select>
              @for (err of getFieldErrors('status'); track err) {
                <p class="mt-1 text-xs text-rose-600">{{ err }}</p>
              }
            </div>
          </div>

          <footer class="pt-4 border-t border-stone-200 flex items-center justify-end gap-3">
            <button
              type="button"
              (click)="cancelled.emit()"
              [disabled]="saving"
              class="rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-stone-50 disabled:opacity-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              [disabled]="saving"
              class="rounded-lg bg-teal-700 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50 shadow-sm transition-colors"
            >
              {{ saving ? 'Saving…' : (partner ? 'Save Changes' : 'Create Partner') }}
            </button>
          </footer>
        </form>
      </div>
    </div>
  `
})
export class PartnerFormComponent implements OnChanges {
  private readonly fb = inject(FormBuilder);

  @Input() partner: Partner | null = null;
  @Input() saving = false;
  @Input() set error(value: ParsedApiError | null) {
    this.apiError.set(value);
  }

  @Output() savedCreate = new EventEmitter<CreatePartnerRequest>();
  @Output() savedUpdate = new EventEmitter<{ id: string; request: UpdatePartnerRequest }>();
  @Output() cancelled = new EventEmitter<void>();

  readonly tiers = PARTNER_TIERS;
  readonly statuses = PARTNER_STATUSES;
  readonly apiError = signal<ParsedApiError | null>(null);

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(200)]],
    taxId: ['', [Validators.required, Validators.maxLength(32)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(254)]],
    tier: ['Bronze' as PartnerTier, [Validators.required]],
    status: ['Pending' as PartnerStatus, [Validators.required]]
  });

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['partner']) {
      if (this.partner) {
        this.form.reset({
          name: this.partner.name,
          taxId: this.partner.taxId,
          email: this.partner.email,
          tier: this.partner.tier,
          status: this.partner.status
        });
      } else {
        this.form.reset({
          name: '',
          taxId: '',
          email: '',
          tier: 'Bronze',
          status: 'Pending'
        });
      }
    }
  }

  onSubmit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      return;
    }

    const raw = this.form.getRawValue();
    if (this.partner) {
      this.savedUpdate.emit({
        id: this.partner.id,
        request: {
          name: raw.name.trim(),
          taxId: raw.taxId.trim(),
          email: raw.email.trim(),
          tier: raw.tier,
          status: raw.status
        }
      });
    } else {
      this.savedCreate.emit({
        name: raw.name.trim(),
        taxId: raw.taxId.trim(),
        email: raw.email.trim(),
        tier: raw.tier,
        status: raw.status
      });
    }
  }

  getFieldErrors(field: 'name' | 'taxId' | 'email' | 'tier' | 'status'): string[] {
    const errors: string[] = [];
    const control = this.form.controls[field];

    if (control.touched && control.errors) {
      if (control.errors['required']) {
        errors.push(`${field.charAt(0).toUpperCase() + field.slice(1)} is required.`);
      }
      if (control.errors['email']) {
        errors.push('Enter a valid email address.');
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
