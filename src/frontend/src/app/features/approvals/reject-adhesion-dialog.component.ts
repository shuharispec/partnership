import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { LocaleFormatService } from '../../core/i18n/locale-format.service';
import { AdhesionQueueItem } from '../../core/models/approval.models';
import { UiButtonComponent, UiDialogComponent, UiTextareaComponent } from '../../shared/ui';

@Component({
  selector: 'app-reject-adhesion-dialog',
  standalone: true,
  imports: [FormsModule, TranslocoPipe, UiButtonComponent, UiDialogComponent, UiTextareaComponent],
  template: `
    <ui-dialog
      [title]="'approvals.rejectDialog.title' | transloco"
      [description]="'approvals.rejectDialog.subtitle' | transloco"
      size="md"
      [dismissible]="true"
      (closed)="dialogRef.close(null)"
    >
      <div class="space-y-4">
        <div class="rounded-control bg-canvas-subtle border border-edge px-3.5 py-2.5 text-xs text-ink-secondary flex flex-wrap justify-between gap-2">
          <span>
            <strong class="text-ink">{{ data.partnerName }}</strong> · {{ data.campaignName }}
          </span>
          <span class="font-mono tabular-nums text-ink">
            {{ fmt.formatNumber(data.requestedQuotas) }} {{ 'common.quotas' | transloco }}
          </span>
        </div>

        <ui-textarea
          id="rejection-reason"
          [label]="'approvals.rejectDialog.label' | transloco"
          [placeholder]="'approvals.rejectDialog.placeholder' | transloco"
          [rows]="4"
          [autoResize]="true"
          [maxLength]="500"
          [hint]="'approvals.rejectDialog.hint' | transloco"
          [errors]="reasonErrors()"
          [ngModel]="reason()"
          (ngModelChange)="onReasonChange($event)"
        />
      </div>

      <div uiDialogFooter class="flex items-center gap-2">
        <ui-button variant="secondary" size="sm" (clicked)="dialogRef.close(null)">
          {{ 'common.cancel' | transloco }}
        </ui-button>
        <ui-button variant="danger" size="sm" (clicked)="submit()">
          {{ 'approvals.rejectDialog.confirm' | transloco }}
        </ui-button>
      </div>
    </ui-dialog>
  `
})
export class RejectAdhesionDialogComponent {
  readonly data = inject<AdhesionQueueItem>(DIALOG_DATA);
  readonly dialogRef = inject<DialogRef<string | null>>(DialogRef);
  readonly fmt = inject(LocaleFormatService);
  private readonly transloco = inject(TranslocoService);

  readonly reason = signal('');
  readonly attemptedSubmit = signal(false);

  readonly reasonErrors = computed<readonly string[]>(() => {
    if (!this.attemptedSubmit()) {
      return [];
    }
    const trimmed = this.reason().trim();
    if (trimmed.length < 3) {
      return [this.transloco.translate('approvals.rejectDialog.minLength')];
    }
    if (trimmed.length > 500) {
      return [this.transloco.translate('approvals.rejectDialog.maxLength')];
    }
    return [];
  });

  onReasonChange(value: string): void {
    this.reason.set(value);
  }

  submit(): void {
    this.attemptedSubmit.set(true);
    const trimmed = this.reason().trim();
    if (trimmed.length < 3 || trimmed.length > 500) {
      return;
    }
    this.dialogRef.close(trimmed);
  }
}
