import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { Component, computed, inject } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { LocaleFormatService } from '../../core/i18n/locale-format.service';
import { QuotaLotDto } from '../../core/models/treasury.models';
import { UiBadgeComponent, UiBadgeTone, UiButtonComponent, UiDialogComponent } from '../../shared/ui';

export interface TreasuryLotDetailDialogData {
  lot: QuotaLotDto;
  parentLot: QuotaLotDto | null;
  childLots: readonly QuotaLotDto[];
}

export type TreasuryLotDetailResult =
  | { action: 'write-off' }
  | { action: 'transfer' }
  | { action: 'inspect'; lotId: string };

@Component({
  selector: 'app-treasury-lot-detail-dialog',
  standalone: true,
  imports: [TranslocoPipe, UiBadgeComponent, UiButtonComponent, UiDialogComponent],
  template: `
    <ui-dialog
      [title]="('treasury.detailDialog.title' | transloco) + ' · ' + lot.id"
      [description]="'treasury.detailDialog.description' | transloco"
      size="md"
      [dismissible]="true"
      (closed)="dialogRef.close(null)"
    >
      <div class="space-y-4 text-sm">
        <div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-edge">
          <div class="flex items-center gap-2">
            <ui-badge [tone]="lot.ownerType === 'Treasury' ? 'brand' : 'neutral'">
              {{ lot.ownerType === 'Treasury' ? ('enums.lotOwnerType.Treasury' | transloco) : lot.partnerName || ('enums.lotOwnerType.Partner' | transloco) }}
            </ui-badge>
            <ui-badge [tone]="statusTone()">{{ ('enums.lotStatus.' + lot.status) | transloco }}</ui-badge>
            @if (lot.parentLotId) {
              <ui-badge tone="silver">{{ 'treasury.table.splitBadge' | transloco }}</ui-badge>
            }
          </div>
          <span class="text-xs text-ink-muted font-mono">
            {{ ('enums.lotOrigin.' + lot.origin) | transloco }} · {{ fmt.formatDate(lot.acquisitionDate) }}
          </span>
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div class="rounded-control bg-canvas-subtle border border-edge p-3">
            <span class="block text-[11px] text-ink-muted">Total</span>
            <strong class="font-mono tabular-nums text-base text-ink">
              {{ fmt.formatNumber(lot.totalQuotas) }}
            </strong>
          </div>
          <div class="rounded-control bg-canvas-subtle border border-edge p-3">
            <span class="block text-[11px] text-ink-muted">{{ 'treasury.writeOffDialog.available' | transloco }}</span>
            <strong class="font-mono tabular-nums text-base text-status-active">
              {{ fmt.formatNumber(lot.availableQuotas) }}
            </strong>
          </div>
          <div class="rounded-control bg-canvas-subtle border border-edge p-3">
            <span class="block text-[11px] text-ink-muted">{{ 'treasury.writeOffDialog.locked' | transloco }}</span>
            <strong class="font-mono tabular-nums text-base text-ink">
              {{ fmt.formatNumber(lot.lockedQuotas) }}
            </strong>
          </div>
          <div class="rounded-control bg-canvas-subtle border border-edge p-3">
            <span class="block text-[11px] text-ink-muted">{{ 'treasury.writeOffDialog.inNegotiation' | transloco }}</span>
            <strong class="font-mono tabular-nums text-base text-status-pending">
              {{ fmt.formatNumber(lot.inNegotiationQuotas) }}
            </strong>
          </div>
        </div>

        <div class="flex items-center justify-between text-xs text-ink-secondary">
          <span>Unit Accounting Value</span>
          <span class="font-mono tabular-nums font-semibold text-ink">
            {{ formattedUnitValue() }}
          </span>
        </div>

        @if (lot.ownerType === 'Treasury') {
          <div class="rounded-control bg-canvas-subtle border border-edge p-3 space-y-2.5">
            <div class="flex items-center justify-between gap-2">
              <h3 class="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                Campaign Reservations
              </h3>
              <span class="text-xs font-mono tabular-nums text-ink-secondary">
                Reserved: <strong class="text-status-pending">{{ fmt.formatNumber(reservedByCampaigns()) }}</strong>
                · Free: <strong class="text-status-active">{{ fmt.formatNumber(freeQuotas()) }}</strong>
              </span>
            </div>

            @if (campaignReservations().length > 0) {
              <ul class="space-y-1.5 pt-1 border-t border-edge">
                @for (res of campaignReservations(); track res.campaignId) {
                  <li class="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div class="flex items-center gap-2 min-w-0">
                      <span class="font-medium text-ink truncate">{{ res.campaignName }}</span>
                      <ui-badge [tone]="res.campaignStatus === 'Active' ? 'active' : 'pending'">
                        {{ res.campaignStatus }}
                      </ui-badge>
                    </div>
                    <span class="font-mono tabular-nums text-ink-secondary shrink-0">
                      {{ fmt.formatNumber(res.remainingQuotas) }} rem
                      ({{ fmt.formatNumber(res.consumedQuotas) }} / {{ fmt.formatNumber(res.allocatedQuotas) }})
                    </span>
                  </li>
                }
              </ul>
            } @else {
              <p class="text-xs text-ink-muted italic">
                No Draft or Active campaigns currently reserving this Treasury lot.
              </p>
            }
          </div>
        }

        <div class="rounded-control bg-canvas-subtle border border-edge p-3 space-y-2">
          <h3 class="text-xs font-semibold uppercase tracking-wide text-ink-muted">
            Lot Lineage
          </h3>

          <div class="flex items-center justify-between text-xs">
            <span class="text-ink-secondary">Parent Lot</span>
            @if (data.parentLot) {
              <ui-button
                variant="ghost"
                size="sm"
                tooltip="Inspect parent quota lot"
                (clicked)="dialogRef.close({ action: 'inspect', lotId: data.parentLot!.id })"
              >
                {{ data.parentLot.id }} ({{ data.parentLot.ownerType === 'Treasury' ? 'Treasury' : data.parentLot.partnerName }})
              </ui-button>
            } @else {
              <span class="text-ink-muted italic">Root lot (no parent)</span>
            }
          </div>

          <div class="space-y-1.5 pt-1 border-t border-edge">
            <span class="block text-xs text-ink-secondary">
              Child Lots ({{ data.childLots.length }})
            </span>
            @if (data.childLots.length > 0) {
              <ul class="space-y-1">
                @for (child of data.childLots; track child.id) {
                  <li class="flex items-center justify-between gap-2 text-xs">
                    <span class="font-mono text-ink">
                      {{ child.id }} · {{ child.ownerType === 'Treasury' ? 'Treasury' : child.partnerName }}
                      ({{ fmt.formatNumber(child.totalQuotas) }} quotas)
                    </span>
                    <ui-button
                      variant="ghost"
                      size="sm"
                      tooltip="Inspect child quota lot"
                      (clicked)="dialogRef.close({ action: 'inspect', lotId: child.id })"
                    >
                      Inspect
                    </ui-button>
                  </li>
                }
              </ul>
            } @else {
              <p class="text-xs text-ink-muted italic">No split child lots created from this lot.</p>
            }
          </div>
        </div>

        <div>
          <h3 class="text-xs font-semibold uppercase tracking-wide text-ink-muted mb-1.5">
            Notes &amp; Audit History
          </h3>
          @if (noteLines().length > 0) {
            <ul class="rounded-control bg-canvas-subtle border border-edge p-3 space-y-1.5 text-xs text-ink-secondary font-mono">
              @for (line of noteLines(); track $index) {
                <li class="break-words">{{ line }}</li>
              }
            </ul>
          } @else {
            <p class="text-xs text-ink-muted italic">No notes or audit entries recorded.</p>
          }
        </div>
      </div>

      <div uiDialogFooter class="flex items-center gap-2">
        <ui-button variant="secondary" size="sm" (clicked)="dialogRef.close(null)">
          Close
        </ui-button>
        @if (canTransfer()) {
          <ui-button
            variant="primary"
            size="sm"
            [disabled]="isFullyReserved()"
            [tooltip]="isFullyReserved() ? 'All available quotas are reserved by bound campaigns' : null"
            (clicked)="dialogRef.close({ action: 'transfer' })"
          >
            Transfer / Split
          </ui-button>
        }
        @if (canWriteOff()) {
          <ui-button
            variant="danger"
            size="sm"
            [disabled]="isFullyReserved()"
            [tooltip]="isFullyReserved() ? 'All available quotas are reserved by bound campaigns' : null"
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
  readonly fmt = inject(LocaleFormatService);
  readonly data = inject<TreasuryLotDetailDialogData>(DIALOG_DATA);
  readonly dialogRef = inject<DialogRef<TreasuryLotDetailResult | null>>(DialogRef);

  get lot(): QuotaLotDto {
    return this.data.lot;
  }

  readonly canTransfer = computed(
    () => this.lot.status === 'Active' && this.lot.availableQuotas > 0
  );

  readonly canWriteOff = computed(
    () =>
      this.lot.ownerType === 'Treasury' &&
      this.lot.status === 'Active' &&
      this.lot.availableQuotas > 0
  );

  readonly campaignReservations = computed(() => this.lot.campaignReservations ?? []);

  readonly reservedByCampaigns = computed(() => this.lot.reservedByCampaigns ?? 0);

  readonly freeQuotas = computed(() =>
    this.lot.freeQuotas !== undefined
      ? this.lot.freeQuotas
      : Math.max(0, this.lot.availableQuotas - this.reservedByCampaigns())
  );

  readonly isFullyReserved = computed(
    () => this.lot.ownerType === 'Treasury' && this.lot.availableQuotas > 0 && this.freeQuotas() === 0
  );

  readonly statusLabel = computed(() =>
    this.lot.status === 'Exhausted' ? 'Depleted' : this.lot.status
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
    this.fmt.formatCurrency(
      this.lot.unitAccountingValue
    )
  );

  readonly noteLines = computed(() =>
    (this.lot.notes ?? '')
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0)
  );
}
