import { DialogRef } from '@angular/cdk/dialog';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe } from '@jsverse/transloco';
import { QuotaLotOrigin, TreasuryIntakeRequest } from '../../core/models/treasury.models';
import {
  UiButtonComponent,
  UiDatepickerComponent,
  UiDialogComponent,
  UiInputComponent,
  UiSelectComponent,
  UiSelectOption,
  UiTextareaComponent
} from '../../shared/ui';

const ORIGIN_OPTIONS: readonly UiSelectOption[] = [
  { value: 'Founding', label: 'Founding' },
  { value: 'CapitalIncrease', label: 'Capital Increase' },
  { value: 'Buyback', label: 'Buyback' },
  { value: 'Adjustment', label: 'Adjustment' },
  { value: 'Other', label: 'Other' }
];

function todayIsoUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

@Component({
  selector: 'app-treasury-intake-dialog',
  standalone: true,
  imports: [
    FormsModule,
    TranslocoPipe,
    UiButtonComponent,
    UiDatepickerComponent,
    UiDialogComponent,
    UiInputComponent,
    UiSelectComponent,
    UiTextareaComponent
  ],
  template: `
    <ui-dialog
      [title]="'treasury.intakeDialog.title' | transloco"
      [description]="'treasury.intakeDialog.description' | transloco"
      size="md"
      [dismissible]="true"
      (closed)="dialogRef.close(null)"
    >
      <div class="space-y-4">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <ui-input
            id="intake-total-quotas"
            type="number"
            [label]="'treasury.intakeDialog.totalQuotas' | transloco"
            [placeholder]="'treasury.intakeDialog.totalQuotasPlaceholder' | transloco"
            [min]="1"
            [step]="1"
            [hint]="'treasury.intakeDialog.totalQuotasHint' | transloco"
            [errors]="totalQuotasErrors()"
            [ngModel]="totalQuotasInput()"
            (ngModelChange)="totalQuotasInput.set($event)"
          />

          <ui-input
            id="intake-unit-value"
            type="number"
            [label]="'treasury.intakeDialog.unitValue' | transloco"
            [placeholder]="'treasury.intakeDialog.unitValuePlaceholder' | transloco"
            [min]="0"
            [step]="0.01"
            [hint]="'treasury.intakeDialog.unitValueHint' | transloco"
            [errors]="unitValueErrors()"
            [ngModel]="unitValueInput()"
            (ngModelChange)="unitValueInput.set($event)"
          />
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <ui-select
            id="intake-origin"
            [label]="'treasury.intakeDialog.origin' | transloco"
            [options]="originOptions"
            [ngModel]="origin()"
            (ngModelChange)="origin.set($event)"
          />

          <ui-datepicker
            id="intake-acquisition-date"
            [label]="'treasury.intakeDialog.acquisitionDate' | transloco"
            [hint]="'treasury.intakeDialog.acquisitionDateHint' | transloco"
            [errors]="acquisitionDateErrors()"
            [ngModel]="acquisitionDate()"
            (ngModelChange)="acquisitionDate.set($event)"
          />
        </div>

        <ui-textarea
          id="intake-notes"
          [label]="'treasury.intakeDialog.notes' | transloco"
          [placeholder]="'treasury.intakeDialog.notesPlaceholder' | transloco"
          [rows]="3"
          [autoResize]="true"
          [maxLength]="500"
          [ngModel]="notes()"
          (ngModelChange)="notes.set($event)"
        />
      </div>

      <div uiDialogFooter class="flex items-center gap-2">
        <ui-button variant="secondary" size="sm" (clicked)="dialogRef.close(null)">
          {{ 'common.cancel' | transloco }}
        </ui-button>
        <ui-button variant="primary" size="sm" (clicked)="submit()">
          {{ 'treasury.intakeDialog.submit' | transloco }}
        </ui-button>
      </div>
    </ui-dialog>
  `
})
export class TreasuryIntakeDialogComponent {
  readonly dialogRef = inject<DialogRef<TreasuryIntakeRequest | null>>(DialogRef);
  readonly originOptions = ORIGIN_OPTIONS;
  readonly todayIso = todayIsoUtc();

  readonly totalQuotasInput = signal<string>('1000');
  readonly unitValueInput = signal<string>('10.00');
  readonly origin = signal<QuotaLotOrigin>('CapitalIncrease');
  readonly acquisitionDate = signal<string>(this.todayIso);
  readonly notes = signal<string>('');
  readonly attemptedSubmit = signal(false);

  readonly totalQuotasErrors = computed<readonly string[]>(() => {
    if (!this.attemptedSubmit()) {
      return [];
    }
    const parsed = Number(this.totalQuotasInput());
    if (!Number.isInteger(parsed) || parsed <= 0) {
      return ['Total quotas must be a whole number greater than 0.'];
    }
    return [];
  });

  readonly unitValueErrors = computed<readonly string[]>(() => {
    if (!this.attemptedSubmit()) {
      return [];
    }
    const parsed = Number(this.unitValueInput());
    if (Number.isNaN(parsed) || parsed < 0) {
      return ['Unit accounting value must be 0 or greater.'];
    }
    return [];
  });

  readonly acquisitionDateErrors = computed<readonly string[]>(() => {
    if (!this.attemptedSubmit()) {
      return [];
    }
    const date = this.acquisitionDate().trim();
    if (!date) {
      return ['Acquisition date is required.'];
    }
    if (date > this.todayIso) {
      return ['Acquisition date cannot be in the future.'];
    }
    return [];
  });

  submit(): void {
    this.attemptedSubmit.set(true);
    if (
      this.totalQuotasErrors().length > 0 ||
      this.unitValueErrors().length > 0 ||
      this.acquisitionDateErrors().length > 0
    ) {
      return;
    }

    const trimmedNotes = this.notes().trim();
    this.dialogRef.close({
      totalQuotas: Number(this.totalQuotasInput()),
      unitAccountingValue: Number(this.unitValueInput()),
      acquisitionDate: this.acquisitionDate(),
      origin: this.origin(),
      notes: trimmedNotes.length > 0 ? trimmedNotes : null
    });
  }
}
