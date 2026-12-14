import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { TranslocoPipe } from '@jsverse/transloco';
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
    TranslocoPipe,
    UiAlertComponent,
    UiButtonComponent,
    UiDrawerComponent,
    UiInputComponent,
    UiSelectComponent
  ],
  template: `
    <ui-drawer
      [title]="(partner ? 'partners.form.editTitle' : 'partners.form.promoteTitle') | transloco"
      [subtitle]="(partner ? 'partners.form.editSubtitle' : 'partners.form.promoteSubtitle') | transloco"
      [ariaLabel]="(partner ? 'partners.form.editTitle' : 'partners.form.promoteTitle') | transloco"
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

        @if (!partner && promotingPerson) {
          <div class="rounded-lg border border-edge bg-canvas/60 p-4 space-y-1">
            <p class="text-xs font-medium uppercase tracking-wider text-ink-muted">{{ 'partners.form.selectedPerson' | transloco }}</p>
            <p class="text-sm font-semibold text-ink">{{ promotingPerson.name }}</p>
            <p class="text-xs text-ink-muted">{{ promotingPerson.email }}</p>
            <p class="font-mono text-xs text-ink-secondary">{{ 'partners.form.taxIdPrefix' | transloco }} {{ promotingPerson.taxId }}</p>
          </div>
        } @else if (partner) {
          <ui-input
            id="partner-name"
            [label]="'partners.form.fullName' | transloco"
            type="text"
            formControlName="name"
            [placeholder]="'partners.form.fullNamePlaceholder' | transloco"
            [errors]="getFieldErrors('name')"
          />

          <ui-input
            id="partner-taxId"
            [label]="'partners.form.taxId' | transloco"
            type="text"
            mask="taxId"
            formControlName="taxId"
            placeholder="12.345.678/0001-99"
            [hint]="'partners.form.taxIdHint' | transloco"
            [monospace]="true"
            [errors]="getFieldErrors('taxId')"
          />

          <ui-input
            id="partner-email"
            [label]="'partners.form.contactEmail' | transloco"
            type="email"
            formControlName="email"
            placeholder="onboarding@acmelogistics.com"
            [errors]="getFieldErrors('email')"
          />
        }

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <ui-select
            id="partner-tier"
            [label]="'partners.form.tier' | transloco"
            formControlName="tier"
            [options]="tiers"
            [errors]="getFieldErrors('tier')"
          />

          <ui-select
            id="partner-status"
            [label]="'partners.form.status' | transloco"
            formControlName="status"
            [options]="statuses"
            [errors]="getFieldErrors('status')"
          />
        </div>

        <footer class="pt-4 border-t border-edge flex items-center justify-end gap-3">
          <ui-button variant="secondary" [disabled]="saving" (clicked)="cancelled.emit()">
            {{ 'common.cancel' | transloco }}
          </ui-button>
          <ui-button type="submit" variant="primary" [loading]="saving">
            {{ (saving ? 'common.saving' : (partner ? 'partners.form.saveChanges' : 'partners.form.promoteSubmit')) | transloco }}
          </ui-button>
        </footer>
      </form>
    </ui-drawer>
  `
})
export class PartnerFormComponent implements OnChanges {
  private readonly fb = inject(FormBuilder);

  @Input() partner: Partner | null = null;
  @Input() promotingPerson: PersonSummary | null = null;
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
    name: [''],
    taxId: [''],
    email: [''],
    tier: ['Bronze' as PartnerTier, [Validators.required]],
    status: ['Active' as PartnerStatus, [Validators.required]]
  });

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['partner'] || changes['promotingPerson']) {
      this.configureValidators();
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
    } else if (this.promotingPerson) {
      this.savedCreate.emit({
        personId: this.promotingPerson.id,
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

  private configureValidators(): void {
    if (this.partner) {
      this.form.controls.name.setValidators([Validators.required, Validators.maxLength(200)]);
      this.form.controls.taxId.setValidators([Validators.required, Validators.maxLength(32)]);
      this.form.controls.email.setValidators([Validators.required, Validators.email, Validators.maxLength(254)]);
    } else {
      this.form.controls.name.clearValidators();
      this.form.controls.taxId.clearValidators();
      this.form.controls.email.clearValidators();
    }

    this.form.controls.name.updateValueAndValidity({ emitEvent: false });
    this.form.controls.taxId.updateValueAndValidity({ emitEvent: false });
    this.form.controls.email.updateValueAndValidity({ emitEvent: false });
  }
}
