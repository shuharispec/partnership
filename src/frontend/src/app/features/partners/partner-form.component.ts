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
import {
  UiAlertComponent,
  UiButtonComponent,
  UiDrawerComponent,
  UiInputComponent,
  UiSelectComponent
} from '../../shared/ui';

@Component({
  selector: 'app-partner-form',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    UiAlertComponent,
    UiButtonComponent,
    UiDrawerComponent,
    UiInputComponent,
    UiSelectComponent
  ],
  template: `
    <ui-drawer
      [title]="partner ? 'Edit Partner' : 'Register New Partner'"
      [subtitle]="partner ? 'Update company profile, tier, or lifecycle status.' : 'Onboard a B2B partner into the directory.'"
      [ariaLabel]="partner ? 'Edit Partner' : 'Register Partner'"
      (closed)="cancelled.emit()"
    >
      <form [formGroup]="form" (ngSubmit)="onSubmit()" class="p-6 space-y-5" novalidate>
        @if (apiError()) {
          <ui-alert
            tone="error"
            [message]="apiError()!.message"
            [code]="apiError()!.code"
          />
        }

        <ui-input
          id="partner-name"
          label="Company Name"
          type="text"
          formControlName="name"
          placeholder="Acme Logistics Ltd."
          [errors]="getFieldErrors('name')"
        />

        <ui-input
          id="partner-taxId"
          label="Tax ID"
          type="text"
          mask="taxId"
          formControlName="taxId"
          placeholder="12.345.678/0001-99"
          hint="Alphanumeric characters are normalized automatically (max 32)."
          [monospace]="true"
          [errors]="getFieldErrors('taxId')"
        />

        <ui-input
          id="partner-email"
          label="Contact Email"
          type="email"
          formControlName="email"
          placeholder="onboarding@acmelogistics.com"
          [errors]="getFieldErrors('email')"
        />

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <ui-select
            id="partner-tier"
            label="Tier"
            formControlName="tier"
            [options]="tiers"
            [errors]="getFieldErrors('tier')"
          />

          <ui-select
            id="partner-status"
            label="Status"
            formControlName="status"
            [options]="statuses"
            [errors]="getFieldErrors('status')"
          />
        </div>

        <footer class="pt-4 border-t border-edge flex items-center justify-end gap-3">
          <ui-button variant="secondary" [disabled]="saving" (clicked)="cancelled.emit()">
            Cancel
          </ui-button>
          <ui-button type="submit" variant="primary" [loading]="saving">
            {{ saving ? 'Saving…' : (partner ? 'Save Changes' : 'Create Partner') }}
          </ui-button>
        </footer>
      </form>
    </ui-drawer>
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
