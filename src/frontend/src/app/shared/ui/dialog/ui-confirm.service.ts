import { Dialog, DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { Component, Injectable, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';
import { UiButtonComponent } from '../ui-button.component';
import { UiInputComponent } from '../ui-input.component';
import { UiDialogComponent } from './ui-dialog.component';

export interface UiConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'default' | 'danger';
  requireText?: string;
}

@Component({
  selector: 'ui-confirm-dialog',
  standalone: true,
  imports: [FormsModule, TranslocoPipe, UiButtonComponent, UiDialogComponent, UiInputComponent],
  template: `
    <ui-dialog
      [title]="data.title"
      size="sm"
      [dismissible]="true"
      (closed)="dialogRef.close(false)"
    >
      <p class="text-sm text-ink-secondary">{{ data.message }}</p>

      @if (data.requireText) {
        <div class="mt-4">
          <ui-input
            label="Type {{ data.requireText }} to confirm"
            [placeholder]="data.requireText"
            [ngModel]="typedText()"
            (ngModelChange)="typedText.set($event)"
          />
        </div>
      }

      <div uiDialogFooter class="flex items-center gap-2">
        <ui-button variant="secondary" size="sm" (clicked)="dialogRef.close(false)">
          {{ data.cancelLabel || ('common.cancel' | transloco) }}
        </ui-button>
        <ui-button
          [variant]="data.tone === 'danger' ? 'danger' : 'primary'"
          size="sm"
          [disabled]="!canConfirm()"
          (clicked)="dialogRef.close(true)"
        >
          {{ data.confirmLabel || ('common.confirm' | transloco) }}
        </ui-button>
      </div>
    </ui-dialog>
  `
})
export class UiConfirmDialogComponent {
  readonly data = inject<UiConfirmOptions>(DIALOG_DATA);
  readonly dialogRef = inject<DialogRef<boolean>>(DialogRef);

  readonly typedText = signal('');
  readonly canConfirm = computed(() =>
    this.data.requireText ? this.typedText().trim() === this.data.requireText : true
  );
}

@Injectable({ providedIn: 'root' })
export class UiConfirmService {
  private readonly dialog = inject(Dialog);

  async confirm(options: UiConfirmOptions): Promise<boolean> {
    const ref = this.dialog.open<boolean, UiConfirmOptions>(UiConfirmDialogComponent, {
      data: options,
      hasBackdrop: true,
      backdropClass: ['fixed', 'inset-0', 'bg-ink/40', 'backdrop-blur-[1px]'],
      panelClass: ['w-full', 'max-w-sm', 'mx-4']
    });
    const result = await firstValueFrom(ref.closed);
    return result === true;
  }
}
