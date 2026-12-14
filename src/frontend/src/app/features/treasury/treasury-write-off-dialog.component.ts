import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { Component, computed, inject, signal } from '@angular/core';
import { LocaleFormatService } from '../../core/i18n/locale-format.service';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe } from '@jsverse/transloco';
import { QuotaLotDto, TreasuryWriteOffRequest } from '../../core/models/treasury.models';
import {
  UiAlertComponent,
  UiButtonComponent,
  UiDialogComponent,
  UiInputComponent,
  UiTextareaComponent
} from '../../shared/ui';

export interface TreasuryWriteOffDialogData {
  lot: QuotaLotDto;
  unreservedTreasuryQuotas: number;
}

@Component({
  selector: 'app-treasury-write-off-dialog',
  standalone: true,
  imports: [
    FormsModule,
    TranslocoPipe,
    UiAlertComponent,
    UiButtonComponent,
    UiDialogComponent,
    UiInputComponent,
    UiTextareaComponent
  ],
  template: `
    <ui-dialog
      [title]="'treasury.writeOffDialog.title' | transloco"
      [description]="'treasury.writeOffDialog.description' | transloco"
      size="md"
      [dismissible]="true"
      (closed)="dialogRef.close(null)"
    >
      <div class="space-y-4">
        <div class="rounded-control bg-canvas-subtle border border-edge px-3.5 py-3 text-xs space-y-1.5">
          <div class="flex items-center justify-between gap-2">
            <span class="font-semibold text-ink">{{ data.lot.id }} · {{ ('enums.lotOrigin.' + data.lot.origin) | transloco }}</span>
            <span class="font-mono tabular-nums text-ink-secondary">
              {{ fmt.formatDate(data.lot.acquisitionDate) }}
            </span>
          </div>
          <div class="grid grid-cols-3 gap-2 pt-1 text-ink-secondary">
            <div>
              <span class="block text-[11px] text-ink-muted">{{ 'treasury.writeOffDialog.available' | transloco }}</span>
              <strong class="font-mono tabular-nums text-ink">
                {{ fmt.formatNumber(data.lot.availableQuotas) }}
              </strong>
            </div>
            <div>
              <span class="block text-[11px] text-ink-muted">{{ 'treasury.writeOffDialog.locked' | transloco }}</span>
              <strong class="font-mono tabular-nums text-ink">
                {{ fmt.formatNumber(data.lot.lockedQuotas) }}
              </strong>
            </div>
            <div>
              <span class="block text-[11px] text-ink-muted">{{ 'treasury.writeOffDialog.inNegotiation' | transloco }}</span>
              <strong class="font-mono tabular-nums text-ink">
                {{ fmt.formatNumber(data.lot.inNegotiationQuotas) }}
              </strong>
            </div>
          </div>
        </div>

        @if (maxAllowed() < data.lot.availableQuotas) {
          <ui-alert
            tone="warning"
            [title]="'treasury.writeOffDialog.campaignCapTitle' | transloco"
            [message]="campaignCapMessage()"
          />
        }

        <ui-input
          id="writeoff-quantity"
          type="number"
          [label]="'treasury.writeOffDialog.quantity' | transloco"
          [placeholder]="'treasury.writeOffDialog.quantityPlaceholder' | transloco"
          [min]="1"
          [max]="maxAllowed()"
          [step]="1"
          [hint]="quantityHint()"
          [errors]="quantityErrors()"
          [ngModel]="quantityInput()"
          (ngModelChange)="quantityInput.set($event)"
        />

        <ui-textarea
          id="writeoff-reason"
          [label]="'treasury.writeOffDialog.reason' | transloco"
          [placeholder]="'treasury.writeOffDialog.reasonPlaceholder' | transloco"
          [rows]="3"
          [autoResize]="true"
          [maxLength]="500"
          [hint]="'treasury.writeOffDialog.reasonHint' | transloco"
          [errors]="reasonErrors()"
          [ngModel]="reason()"
          (ngModelChange)="reason.set($event)"
        />
      </div>

      <div uiDialogFooter class="flex items-center gap-2">
        <ui-button variant="secondary" size="sm" (clicked)="dialogRef.close(null)">
          {{ 'common.cancel' | transloco }}
        </ui-button>
        <ui-button variant="danger" size="sm" (clicked)="submit()">
          {{ 'treasury.writeOffDialog.confirm' | transloco }}
        </ui-button>
      </div>
    </ui-dialog>
  `
})
export class TreasuryWriteOffDialogComponent {
  readonly fmt = inject(LocaleFormatService);
  readonly data = inject<TreasuryWriteOffDialogData>(DIALOG_DATA);
  readonly dialogRef = inject<DialogRef<TreasuryWriteOffRequest | null>>(DialogRef);

  readonly quantityInput = signal<string>('');
  readonly reason = signal<string>('');
  readonly attemptedSubmit = signal(false);

  readonly maxAllowed = computed(() =>
    Math.max(0, Math.min(this.data.lot.availableQuotas, this.data.unreservedTreasuryQuotas))
  );

  readonly campaignCapMessage = computed(
    () =>
      `Aggregate unreserved Treasury is ${this.fmt.formatNumber(this.data.unreservedTreasuryQuotas)} quotas due to active campaigns.`
  );

  readonly quantityHint = computed(
    () => `Allowed range: 1 to ${this.fmt.formatNumber(this.maxAllowed())} quotas.`
  );

  readonly quantityErrors = computed<readonly string[]>(() => {
    if (!this.attemptedSubmit()) {
      return [];
    }
    const parsed = Number(this.quantityInput());
    if (!Number.isInteger(parsed) || parsed <= 0) {
      return ['Quantity must be a whole number greater than 0.'];
    }
    if (parsed > this.data.lot.availableQuotas) {
      return [
        `Cannot exceed lot available quotas (${this.fmt.formatNumber(this.data.lot.availableQuotas)}).`
      ];
    }
    if (parsed > this.data.unreservedTreasuryQuotas) {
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

  submit(): void {
    this.attemptedSubmit.set(true);
    if (this.quantityErrors().length > 0 || this.reasonErrors().length > 0) {
      return;
    }

    this.dialogRef.close({
      quantity: Number(this.quantityInput()),
      reason: this.reason().trim()
    });
  }
}
