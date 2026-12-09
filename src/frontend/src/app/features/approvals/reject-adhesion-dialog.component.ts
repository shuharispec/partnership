import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdhesionQueueItem } from '../../core/models/approval.models';
import { UiButtonComponent, UiDialogComponent, UiTextareaComponent } from '../../shared/ui';

@Component({
  selector: 'app-reject-adhesion-dialog',
  standalone: true,
  imports: [FormsModule, UiButtonComponent, UiDialogComponent, UiTextareaComponent],
  template: `
    <ui-dialog
      title="Reject Adhesion Request"
      [description]="subtitle()"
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
            {{ data.requestedQuotas.toLocaleString('en-US') }} quotas
          </span>
        </div>

        <ui-textarea
          id="rejection-reason"
          label="Rejection justification"
          placeholder="Explain why this adhesion request is being rejected..."
          [rows]="4"
          [autoResize]="true"
          [maxLength]="500"
          hint="Required (3 to 500 characters). Cap Table and campaign balance will remain unchanged."
          [errors]="reasonErrors()"
          [ngModel]="reason()"
          (ngModelChange)="onReasonChange($event)"
        />
      </div>

      <div uiDialogFooter class="flex items-center gap-2">
        <ui-button variant="secondary" size="sm" (clicked)="dialogRef.close(null)">
          Cancel
        </ui-button>
        <ui-button variant="danger" size="sm" (clicked)="submit()">
          Confirm Rejection
        </ui-button>
      </div>
    </ui-dialog>
  `
})
export class RejectAdhesionDialogComponent {
  readonly data = inject<AdhesionQueueItem>(DIALOG_DATA);
  readonly dialogRef = inject<DialogRef<string | null>>(DialogRef);

  readonly reason = signal('');
  readonly attemptedSubmit = signal(false);

  readonly subtitle = computed(
    () => 'Provide a clear justification for rejecting this adhesion request.'
  );

  readonly reasonErrors = computed<readonly string[]>(() => {
    if (!this.attemptedSubmit()) {
      return [];
    }
    const trimmed = this.reason().trim();
    if (trimmed.length < 3) {
      return ['Justification must be at least 3 characters.'];
    }
    if (trimmed.length > 500) {
      return ['Justification must not exceed 500 characters.'];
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
