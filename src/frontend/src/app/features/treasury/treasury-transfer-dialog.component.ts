import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { Component, computed, inject, signal } from '@angular/core';
import { LocaleFormatService } from '../../core/i18n/locale-format.service';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe } from '@jsverse/transloco';
import {
  LotTransferRequest,
  QuotaLotDto,
  QuotaLotOwnerType
} from '../../core/models/treasury.models';
import {
  UiAlertComponent,
  UiBadgeComponent,
  UiButtonComponent,
  UiComboboxComponent,
  UiComboboxOption,
  UiDialogComponent,
  UiInputComponent,
  UiSelectComponent,
  UiSelectOption,
  UiTextareaComponent
} from '../../shared/ui';

export interface TransferPartnerOption {
  id: string;
  name: string;
  email: string;
}

export interface TreasuryTransferDialogData {
  lot: QuotaLotDto;
  partners: readonly TransferPartnerOption[];
  unreservedTreasuryQuotas: number;
}

@Component({
  selector: 'app-treasury-transfer-dialog',
  standalone: true,
  imports: [
    FormsModule,
    TranslocoPipe,
    UiAlertComponent,
    UiBadgeComponent,
    UiButtonComponent,
    UiComboboxComponent,
    UiDialogComponent,
    UiInputComponent,
    UiSelectComponent,
    UiTextareaComponent
  ],
  template: `
    <ui-dialog
      [title]="'treasury.transferDialog.title' | transloco"
      [description]="'treasury.transferDialog.description' | transloco"
      size="md"
      [dismissible]="true"
      (closed)="dialogRef.close(null)"
    >
      <div class="space-y-4">
        <div class="rounded-control bg-canvas-subtle border border-edge px-3.5 py-3 text-xs space-y-2">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <span class="font-mono font-semibold text-ink">{{ data.lot.id }}</span>
              <ui-badge [tone]="data.lot.ownerType === 'Treasury' ? 'brand' : 'neutral'">
                {{ data.lot.ownerType === 'Treasury' ? ('enums.lotOwnerType.Treasury' | transloco) : data.lot.partnerName || ('enums.lotOwnerType.Partner' | transloco) }}
              </ui-badge>
            </div>
            <span class="font-mono text-ink-secondary">
              {{ ('enums.lotOrigin.' + data.lot.origin) | transloco }} · {{ fmt.formatDate(data.lot.acquisitionDate) }}
            </span>
          </div>

          <div class="grid grid-cols-4 gap-2 pt-1 text-ink-secondary">
            <div>
              <span class="block text-[11px] text-ink-muted">Total</span>
              <strong class="font-mono tabular-nums text-ink">
                {{ fmt.formatNumber(data.lot.totalQuotas) }}
              </strong>
            </div>
            <div>
              <span class="block text-[11px] text-ink-muted">Available</span>
              <strong class="font-mono tabular-nums text-status-active">
                {{ fmt.formatNumber(data.lot.availableQuotas) }}
              </strong>
            </div>
            <div>
              <span class="block text-[11px] text-ink-muted">Locked</span>
              <strong class="font-mono tabular-nums text-ink">
                {{ fmt.formatNumber(data.lot.lockedQuotas) }}
              </strong>
            </div>
            <div>
              <span class="block text-[11px] text-ink-muted">In Neg.</span>
              <strong class="font-mono tabular-nums text-status-pending">
                {{ fmt.formatNumber(data.lot.inNegotiationQuotas) }}
              </strong>
            </div>
          </div>
        </div>

        @if (data.lot.ownerType === 'Treasury' && maxAllowed() < data.lot.availableQuotas) {
          <ui-alert
            tone="warning"
            title="Active campaign reservation cap"
            [message]="campaignCapMessage()"
          />
        }

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <ui-select
            id="transfer-target-owner"
            label="Target Holder Type"
            [options]="targetOwnerOptions()"
            [ngModel]="targetOwnerType()"
            (ngModelChange)="onTargetOwnerTypeChange($event)"
          />

          @if (targetOwnerType() === 'Partner') {
            <ui-combobox
              id="transfer-target-partner"
              label="Target Partner"
              placeholder="Search active partner..."
              [options]="partnerOptions()"
              [errors]="partnerErrors()"
              [ngModel]="targetPartnerId()"
              (ngModelChange)="targetPartnerId.set($event)"
            />
          }
        </div>

        <div class="space-y-2">
          <div class="flex items-end gap-2">
            <div class="flex-1">
              <ui-input
                id="transfer-quantity"
                type="number"
                label="Quantity to Transfer"
                placeholder="e.g. 1000"
                [min]="1"
                [max]="maxAllowed()"
                [step]="1"
                [hint]="quantityHint()"
                [errors]="quantityErrors()"
                [ngModel]="quantityInput()"
                (ngModelChange)="quantityInput.set($event)"
              />
            </div>
            <ui-button
              variant="secondary"
              size="sm"
              tooltip="Fill maximum transferable quantity"
              (clicked)="fillMaxAvailable()"
            >
              Transfer All Available
            </ui-button>
          </div>

          @if (outcomePreview(); as preview) {
            <ui-alert
              tone="info"
              [title]="preview.title"
              [message]="preview.message"
            />
          }
        </div>

        <ui-textarea
          id="transfer-reason"
          label="Mandatory Justification"
          placeholder="Explain the business reason for this lot transfer..."
          [rows]="3"
          [autoResize]="true"
          [maxLength]="500"
          hint="Required (5 to 500 characters). Recorded in lot notes and Cap Table Movement Ledger."
          [errors]="reasonErrors()"
          [ngModel]="reason()"
          (ngModelChange)="reason.set($event)"
        />
      </div>

      <div uiDialogFooter class="flex items-center gap-2">
        <ui-button variant="secondary" size="sm" (clicked)="dialogRef.close(null)">
          Cancel
        </ui-button>
        <ui-button variant="primary" size="sm" (clicked)="submit()">
          {{ isFullTransfer() ? 'Confirm Full Transfer' : 'Confirm Split Transfer' }}
        </ui-button>
      </div>
    </ui-dialog>
  `
})
export class TreasuryTransferDialogComponent {
  readonly fmt = inject(LocaleFormatService);
  readonly data = inject<TreasuryTransferDialogData>(DIALOG_DATA);
  readonly dialogRef = inject<DialogRef<LotTransferRequest | null>>(DialogRef);

  readonly targetOwnerType = signal<QuotaLotOwnerType>(
    this.data.lot.ownerType === 'Treasury' ? 'Partner' : 'Partner'
  );
  readonly targetPartnerId = signal<string | null>(null);
  readonly quantityInput = signal<string>('');
  readonly reason = signal<string>('');
  readonly attemptedSubmit = signal(false);

  readonly targetOwnerOptions = computed<readonly UiSelectOption[]>(() => {
    if (this.data.lot.ownerType === 'Treasury') {
      return [{ value: 'Partner', label: 'Partner' }];
    }
    return [
      { value: 'Partner', label: 'Partner' },
      { value: 'Treasury', label: 'Treasury (Buyback / Return)' }
    ];
  });

  readonly partnerOptions = computed<readonly UiComboboxOption<string>[]>(() =>
    this.data.partners
      .filter((p) => !(this.data.lot.ownerType === 'Partner' && p.id === this.data.lot.partnerId))
      .map((p) => ({
        value: p.id,
        label: p.name,
        description: p.email
      }))
  );

  readonly maxAllowed = computed(() => {
    if (this.data.lot.ownerType === 'Treasury') {
      return Math.max(0, Math.min(this.data.lot.availableQuotas, this.data.unreservedTreasuryQuotas));
    }
    return this.data.lot.availableQuotas;
  });

  readonly parsedQuantity = computed(() => Number(this.quantityInput()));

  readonly isFullTransfer = computed(
    () => Number.isInteger(this.parsedQuantity()) && this.parsedQuantity() === this.data.lot.totalQuotas
  );

  readonly campaignCapMessage = computed(
    () =>
      `Aggregate unreserved Treasury is ${this.fmt.formatNumber(this.data.unreservedTreasuryQuotas)} quotas due to active campaigns.`
  );

  readonly quantityHint = computed(
    () => `Allowed range: 1 to ${this.fmt.formatNumber(this.maxAllowed())} available quotas.`
  );

  readonly outcomePreview = computed<{ title: string; message: string } | null>(() => {
    const qty = this.parsedQuantity();
    if (!Number.isInteger(qty) || qty <= 0 || qty > this.maxAllowed()) {
      return null;
    }

    const targetName =
      this.targetOwnerType() === 'Treasury'
        ? 'Treasury'
        : this.data.partners.find((p) => p.id === this.targetPartnerId())?.name ?? 'selected partner';

    if (qty === this.data.lot.totalQuotas) {
      return {
        title: 'Full Transfer (Ledger: Transfer)',
        message: `Lot ${this.data.lot.id} will be reassigned in place to ${targetName}. No child lot will be created.`
      };
    }

    const remaining = this.data.lot.totalQuotas - qty;
    return {
      title: 'Partial Transfer (Ledger: Split)',
      message: `Creates a new child lot of ${this.fmt.formatNumber(qty)} quotas for ${targetName} (parent: ${this.data.lot.id}); source lot keeps ${this.fmt.formatNumber(remaining)} quotas.`
    };
  });

  readonly partnerErrors = computed<readonly string[]>(() => {
    if (!this.attemptedSubmit() || this.targetOwnerType() !== 'Partner') {
      return [];
    }
    if (!this.targetPartnerId()) {
      return ['Please select a target partner.'];
    }
    return [];
  });

  readonly quantityErrors = computed<readonly string[]>(() => {
    if (!this.attemptedSubmit()) {
      return [];
    }
    const qty = this.parsedQuantity();
    if (!Number.isInteger(qty) || qty <= 0) {
      return ['Quantity must be a whole number greater than 0.'];
    }
    if (qty > this.data.lot.availableQuotas) {
      return [
        `Cannot exceed lot available quotas (${this.fmt.formatNumber(this.data.lot.availableQuotas)}).`
      ];
    }
    if (this.data.lot.ownerType === 'Treasury' && qty > this.data.unreservedTreasuryQuotas) {
      return [
        `Cannot exceed unreserved Treasury (${this.fmt.formatNumber(this.data.unreservedTreasuryQuotas)}) reserved by active campaigns.`
      ];
    }
    return [];
  });

  readonly reasonErrors = computed<readonly string[]>(() => {
    if (!this.attemptedSubmit()) {
      return [];
    }
    const trimmed = this.reason().trim();
    if (trimmed.length < 5) {
      return ['Justification must be at least 5 characters.'];
    }
    if (trimmed.length > 500) {
      return ['Justification must not exceed 500 characters.'];
    }
    return [];
  });

  onTargetOwnerTypeChange(next: QuotaLotOwnerType): void {
    this.targetOwnerType.set(next);
    if (next === 'Treasury') {
      this.targetPartnerId.set(null);
    }
  }

  fillMaxAvailable(): void {
    this.quantityInput.set(String(this.maxAllowed()));
  }

  submit(): void {
    this.attemptedSubmit.set(true);
    if (
      this.partnerErrors().length > 0 ||
      this.quantityErrors().length > 0 ||
      this.reasonErrors().length > 0
    ) {
      return;
    }

    this.dialogRef.close({
      quantity: this.parsedQuantity(),
      targetOwnerType: this.targetOwnerType(),
      targetPartnerId: this.targetOwnerType() === 'Partner' ? this.targetPartnerId() : null,
      reason: this.reason().trim()
    });
  }
}
