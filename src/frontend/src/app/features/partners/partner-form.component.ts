import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  CreatePartnerRequest,
  PARTNER_STATUSES,
  PARTNER_TIERS,
  ParsedApiError,
  Partner,
  PartnerStatus,
  PartnerTier,
  PersonSummary,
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
      [title]="partner ? 'Edit Partner' : 'Promote Person to Partner'"
      [subtitle]="partner ? 'Update personal profile, tier, or lifecycle status.' : 'Select a registered person and assign their initial Partner tier and status.'"
      [ariaLabel]="partner ? 'Edit Partner' : 'Promote Person to Partner'"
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

        @if (!partner) {
          @if (peopleOptions().length === 0) {
            <ui-alert
              tone="info"
              title="No unpromoted people available"
              message="Users must register first via /register before an Admin can promote them to Partner."
            />
          } @else {
            <ui-select
              id="partner-personId"
              label="Registered Person"
              emptyOptionLabel="Select a registered person..."
              formControlName="personId"
              [options]="peopleOptions()"
              [errors]="getFieldErrors('personId')"
            />
          }
        } @else {
          <ui-input
            id="partner-name"
            label="Full Name"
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
        }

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
          <ui-button
            type="submit"
            variant="primary"
            [loading]="saving"
            [disabled]="!partner && peopleOptions().length === 0"
          >
            {{ saving ? 'Saving…' : (partner ? 'Save Changes' : 'Promote to Partner') }}
          </ui-button>
        </footer>
      </form>
    </ui-drawer>
  `
})
export class PartnerFormComponent implements OnChanges {
  private readonly fb = inject(FormBuilder);

  @Input() partner: Partner | null = null;
  @Input() set availablePeople(value: readonly PersonSummary[]) {
    this._availablePeople.set(value);
  }
  @Input() preselectedPersonId: string | null = null;
  @Input() saving = false;
  @Input() set error(value: ParsedApiError | null) {
    this.apiError.set(value);
  }

  @Output() savedCreate = new EventEmitter<CreatePartnerRequest>();
  @Output() savedUpdate = new EventEmitter<{ id: string; request: UpdatePartnerRequest }>();
  @Output() cancelled = new EventEmitter<void>();

  private readonly _availablePeople = signal<readonly PersonSummary[]>([]);
  readonly peopleOptions = computed(() =>
    this._availablePeople().map((p) => ({
      label: `${p.name} (${p.email})`,
      value: p.id
    }))
  );

  readonly tiers = PARTNER_TIERS;
  readonly statuses = PARTNER_STATUSES;
  readonly apiError = signal<ParsedApiError | null>(null);

  readonly form = this.fb.nonNullable.group({
    personId: [''],
    name: [''],
    taxId: [''],
    email: [''],
    tier: ['Bronze' as PartnerTier, [Validators.required]],
    status: ['Active' as PartnerStatus, [Validators.required]]
  });

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['partner'] || changes['preselectedPersonId']) {
      this.configureValidators();
      if (this.partner) {
        this.form.reset({
          personId: this.partner.personId ?? '',
          name: this.partner.name,
          taxId: this.partner.taxId,
          email: this.partner.email,
          tier: this.partner.tier,
          status: this.partner.status
        });
      } else {
        this.form.reset({
          personId: this.preselectedPersonId ?? '',
          name: '',
          taxId: '',
          email: '',
          tier: 'Bronze',
          status: 'Active'
        });
      }
    }
  }

  onSubmit(): void {
    this.configureValidators();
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
        personId: raw.personId,
        tier: raw.tier,
        status: raw.status
      });
    }
  }

  getFieldErrors(field: 'personId' | 'name' | 'taxId' | 'email' | 'tier' | 'status'): string[] {
    const errors: string[] = [];
    const control = this.form.controls[field];

    if (control.touched && control.errors) {
      if (control.errors['required']) {
        errors.push(`${field === 'personId' ? 'Registered person' : field.charAt(0).toUpperCase() + field.slice(1)} is required.`);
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

  private configureValidators(): void {
    if (this.partner) {
      this.form.controls.personId.clearValidators();
      this.form.controls.name.setValidators([Validators.required, Validators.maxLength(200)]);
      this.form.controls.taxId.setValidators([Validators.required, Validators.maxLength(32)]);
      this.form.controls.email.setValidators([Validators.required, Validators.email, Validators.maxLength(254)]);
    } else {
      this.form.controls.personId.setValidators([Validators.required]);
      this.form.controls.name.clearValidators();
      this.form.controls.taxId.clearValidators();
      this.form.controls.email.clearValidators();
    }

    this.form.controls.personId.updateValueAndValidity({ emitEvent: false });
    this.form.controls.name.updateValueAndValidity({ emitEvent: false });
    this.form.controls.taxId.updateValueAndValidity({ emitEvent: false });
    this.form.controls.email.updateValueAndValidity({ emitEvent: false });
  }
}
