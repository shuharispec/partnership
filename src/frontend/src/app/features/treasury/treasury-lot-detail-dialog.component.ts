import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { Component, computed, inject } from '@angular/core';
import { QuotaLotDto } from '../../core/models/treasury.models';
import { UiBadgeComponent, UiBadgeTone, UiButtonComponent, UiDialogComponent } from '../../shared/ui';

export interface TreasuryLotDetailResult {
  action: 'write-off';
}

@Component({
  selector: 'app-treasury-lot-detail-dialog',
  standalone: true,
  imports: [UiBadgeComponent, UiButtonComponent, UiDialogComponent],
  template: `
    <ui-dialog
      [title]="'Quota Lot ' + lot.id"
      description="Detailed quota breakdown and append-only audit notes."
      size="md"
      [dismissible]="true"
      (closed)="dialogRef.close(null)"
    >
      <div class="space-y-4 text-sm">
        <div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-edge">
          <div class="flex items-center gap-2">
            <ui-badge [tone]="lot.ownerType === 'Treasury' ? 'brand' : 'neutral'">
              {{ lot.ownerType === 'Treasury' ? 'Treasury' : lot.partnerName || 'Partner' }}
            </ui-badge>
            <ui-badge [tone]="statusTone()">{{ lot.status }}</ui-badge>
          </div>
          <span class="text-xs text-ink-muted font-mono">
            Origin: {{ lot.origin }} · Acquired {{ lot.acquisitionDate }}
          </span>
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div class="rounded-control bg-canvas-subtle border border-edge p-3">
            <span class="block text-[11px] text-ink-muted">Total</span>
            <strong class="font-mono tabular-nums text-base text-ink">
              {{ lot.totalQuotas.toLocaleString('en-US') }}
            </strong>
          </div>
          <div class="rounded-control bg-canvas-subtle border border-edge p-3">
            <span class="block text-[11px] text-ink-muted">Available</span>
            <strong class="font-mono tabular-nums text-base text-status-active">
              {{ lot.availableQuotas.toLocaleString('en-US') }}
            </strong>
          </div>
          <div class="rounded-control bg-canvas-subtle border border-edge p-3">
            <span class="block text-[11px] text-ink-muted">Locked</span>
            <strong class="font-mono tabular-nums text-base text-ink">
              {{ lot.lockedQuotas.toLocaleString('en-US') }}
            </strong>
          </div>
          <div class="rounded-control bg-canvas-subtle border border-edge p-3">
            <span class="block text-[11px] text-ink-muted">In Negotiation</span>
            <strong class="font-mono tabular-nums text-base text-status-pending">
              {{ lot.inNegotiationQuotas.toLocaleString('en-US') }}
            </strong>
          </div>
        </div>

        <div class="flex items-center justify-between text-xs text-ink-secondary">
          <span>Unit Accounting Value</span>
          <span class="font-mono tabular-nums font-semibold text-ink">
            {{ formattedUnitValue() }}
          </span>
        </div>

        <div>
          <h3 class="text-xs font-semibold uppercase tracking-wide text-ink-muted mb-1.5">
            Notes &amp; Write-Off History
          </h3>
          @if (noteLines().length > 0) {
            <ul class="rounded-control bg-canvas-subtle border border-edge p-3 space-y-1.5 text-xs text-ink-secondary font-mono">
              @for (line of noteLines(); track $index) {
                <li class="break-words">{{ line }}</li>
              }
            </ul>
          } @else {
            <p class="text-xs text-ink-muted italic">No notes or write-off entries recorded.</p>
          }
        </div>
      </div>

      <div uiDialogFooter class="flex items-center gap-2">
        <ui-button variant="secondary" size="sm" (clicked)="dialogRef.close(null)">
          Close
        </ui-button>
        @if (canWriteOff()) {
          <ui-button
            variant="danger"
            size="sm"
            (clicked)="dialogRef.close({ action: 'write-off' })"
          >
            Write-Off Quotas
          </ui-button>
        }
      </div>
    </ui-dialog>
  `
})
export class TreasuryLotDetailDialogComponent {
  readonly lot = inject<QuotaLotDto>(DIALOG_DATA);
  readonly dialogRef = inject<DialogRef<TreasuryLotDetailResult | null>>(DialogRef);

  readonly canWriteOff = computed(
    () =>
      this.lot.ownerType === 'Treasury' &&
      this.lot.status === 'Active' &&
      this.lot.availableQuotas > 0
  );

  readonly statusTone = computed<UiBadgeTone>(() => {
    switch (this.lot.status) {
      case 'Active':
        return 'active';
      case 'Exhausted':
        return 'pending';
      case 'Cancelled':
        return 'danger';
    }
  });

  readonly formattedUnitValue = computed(() =>
    this.lot.unitAccountingValue.toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    })
  );

  readonly noteLines = computed(() =>
    (this.lot.notes ?? '')
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0)
  );
}
