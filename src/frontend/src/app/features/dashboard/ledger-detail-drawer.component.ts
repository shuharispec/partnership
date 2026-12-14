import { Component, inject, input, output } from '@angular/core';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { LocaleFormatService } from '../../core/i18n/locale-format.service';
import { CapTableLedgerEntry, CapTableLedgerEventType } from '../../core/models/cap-table.models';
import {
  UiBadgeComponent,
  UiBadgeTone,
  UiButtonComponent,
  UiDrawerComponent,
  UiToastService
} from '../../shared/ui';

@Component({
  selector: 'app-ledger-detail-drawer',
  standalone: true,
  imports: [TranslocoPipe, UiBadgeComponent, UiButtonComponent, UiDrawerComponent],
  template: `
    @if (entry(); as item) {
      <ui-drawer
        [title]="'dashboard.drawer.title' | transloco: { seq: item.sequenceNumber }"
        [subtitle]="formatUtcTimestamp(item.occurredAt)"
        [ariaLabel]="'dashboard.drawer.aria' | transloco"
        (closed)="closed.emit()"
      >
        <div class="p-6 space-y-6">
          <!-- Event Header & Actor -->
          <section class="flex items-start justify-between gap-4 border-b border-edge pb-4">
            <div class="space-y-1">
              <p class="text-xs font-semibold uppercase tracking-wider text-ink-muted">{{ 'dashboard.drawer.eventType' | transloco }}</p>
              <ui-badge [tone]="eventBadgeTone(item.eventType)">{{ ('enums.ledgerEventType.' + item.eventType) | transloco }}</ui-badge>
            </div>
            <div class="text-right space-y-1">
              <p class="text-xs font-semibold uppercase tracking-wider text-ink-muted">{{ 'dashboard.drawer.quantity' | transloco }}</p>
              <p class="text-lg font-bold font-mono tabular-nums text-ink">
                {{ signedQuantity(item) }}
              </p>
            </div>
          </section>

          <!-- Core Audit Metadata -->
          <section class="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[13px]">
            <div>
              <p class="text-xs font-semibold uppercase tracking-wider text-ink-muted">{{ 'dashboard.drawer.recordedAt' | transloco }}</p>
              <p class="mt-0.5 font-mono text-ink">{{ formatUtcTimestamp(item.occurredAt) }}</p>
            </div>

            <div>
              <p class="text-xs font-semibold uppercase tracking-wider text-ink-muted">{{ 'dashboard.drawer.effectiveDate' | transloco }}</p>
              <p class="mt-0.5 font-mono text-ink">{{ item.effectiveDate ? fmt.formatDate(item.effectiveDate) : ('dashboard.drawer.sameAsRecorded' | transloco) }}</p>
            </div>

            <div>
              <p class="text-xs font-semibold uppercase tracking-wider text-ink-muted">{{ 'dashboard.drawer.recordedBy' | transloco }}</p>
              <p class="mt-0.5 font-medium text-ink">{{ item.actorDisplayName }}</p>
            </div>

            <div>
              <p class="text-xs font-semibold uppercase tracking-wider text-ink-muted">{{ 'dashboard.drawer.partner' | transloco }}</p>
              <p class="mt-0.5 font-medium text-ink">{{ item.partnerName ?? ('dashboard.ledger.companyTreasury' | transloco) }}</p>
            </div>

            <div>
              <p class="text-xs font-semibold uppercase tracking-wider text-ink-muted">{{ 'dashboard.drawer.unitValue' | transloco }}</p>
              <p class="mt-0.5 font-mono tabular-nums text-ink">
                {{ item.unitValue !== null ? fmt.formatCurrency(item.unitValue) : '—' }}
              </p>
            </div>

            <div>
              <p class="text-xs font-semibold uppercase tracking-wider text-ink-muted">{{ 'dashboard.drawer.referenceType' | transloco }}</p>
              <p class="mt-0.5 font-mono text-ink">{{ item.referenceType }}</p>
            </div>
          </section>

          <!-- Before -> After Balance Breakdown -->
          <section class="rounded-hpanel border border-edge bg-canvas-subtle p-4 space-y-3">
            <h3 class="text-xs font-semibold uppercase tracking-wider text-ink-muted">
              {{ 'dashboard.drawer.balanceSnapshot' | transloco }}
            </h3>
            <div class="space-y-2 text-[13px]">
              <div class="flex items-center justify-between gap-2">
                <span class="text-ink-secondary">{{ 'dashboard.kpi.totalAuthorized' | transloco }}</span>
                <span class="font-mono tabular-nums text-ink">
                  {{ fmt.formatNumber(item.totalAuthorizedBefore) }} →
                  <strong>{{ fmt.formatNumber(item.totalAuthorizedAfter) }}</strong>
                  <span class="ml-1 text-xs text-ink-muted">({{ formatDelta(item.totalAuthorizedAfter - item.totalAuthorizedBefore) }})</span>
                </span>
              </div>
              <div class="flex items-center justify-between gap-2">
                <span class="text-ink-secondary">{{ 'dashboard.kpi.inTreasury' | transloco }}</span>
                <span class="font-mono tabular-nums text-ink">
                  {{ fmt.formatNumber(item.inTreasuryBefore) }} →
                  <strong>{{ fmt.formatNumber(item.inTreasuryAfter) }}</strong>
                  <span class="ml-1 text-xs text-ink-muted">({{ formatDelta(item.inTreasuryAfter - item.inTreasuryBefore) }})</span>
                </span>
              </div>
              <div class="flex items-center justify-between gap-2">
                <span class="text-ink-secondary">{{ 'dashboard.kpi.distributed' | transloco }}</span>
                <span class="font-mono tabular-nums text-ink">
                  {{ fmt.formatNumber(item.distributedBefore) }} →
                  <strong>{{ fmt.formatNumber(item.distributedAfter) }}</strong>
                  <span class="ml-1 text-xs text-ink-muted">({{ formatDelta(item.distributedAfter - item.distributedBefore) }})</span>
                </span>
              </div>
            </div>
          </section>

          <!-- Notes / Justification -->
          <section class="space-y-1.5">
            <h3 class="text-xs font-semibold uppercase tracking-wider text-ink-muted">{{ 'dashboard.drawer.notesTitle' | transloco }}</h3>
            <p class="rounded-hpanel border border-edge bg-surface p-3 text-[13px] text-ink-secondary whitespace-pre-wrap">
              {{ item.notes || ('dashboard.drawer.noNotes' | transloco) }}
            </p>
          </section>

          <!-- Traceability IDs with Copy Actions -->
          <section class="space-y-2.5 border-t border-edge pt-4">
            <h3 class="text-xs font-semibold uppercase tracking-wider text-ink-muted">{{ 'dashboard.drawer.traceabilityTitle' | transloco }}</h3>

            <div class="space-y-2">
              <div class="flex items-center justify-between gap-2 rounded-control border border-edge bg-canvas px-3 py-2">
                <div class="min-w-0">
                  <p class="text-[11px] font-semibold uppercase text-ink-muted">{{ 'dashboard.drawer.entryId' | transloco }}</p>
                  <p class="font-mono text-xs text-ink truncate">{{ item.id }}</p>
                </div>
                <ui-button variant="ghost" size="sm" (clicked)="copyId('dashboard.drawer.entryId', item.id)">{{ 'dashboard.drawer.copy' | transloco }}</ui-button>
              </div>

              @if (item.referenceId) {
                <div class="flex items-center justify-between gap-2 rounded-control border border-edge bg-canvas px-3 py-2">
                  <div class="min-w-0">
                    <p class="text-[11px] font-semibold uppercase text-ink-muted">{{ 'dashboard.drawer.referenceId' | transloco: { type: item.referenceType } }}</p>
                    <p class="font-mono text-xs text-ink truncate">{{ item.referenceId }}</p>
                  </div>
                  <ui-button variant="ghost" size="sm" (clicked)="copyId('dashboard.drawer.referenceType', item.referenceId!)">{{ 'dashboard.drawer.copy' | transloco }}</ui-button>
                </div>
              }

              @if (item.sourceLotId) {
                <div class="flex items-center justify-between gap-2 rounded-control border border-edge bg-canvas px-3 py-2">
                  <div class="min-w-0">
                    <p class="text-[11px] font-semibold uppercase text-ink-muted">{{ 'dashboard.drawer.sourceLotId' | transloco }}</p>
                    <p class="font-mono text-xs text-ink truncate">{{ item.sourceLotId }}</p>
                  </div>
                  <ui-button variant="ghost" size="sm" (clicked)="copyId('dashboard.drawer.sourceLotId', item.sourceLotId!)">{{ 'dashboard.drawer.copy' | transloco }}</ui-button>
                </div>
              }

              @if (item.targetLotId) {
                <div class="flex items-center justify-between gap-2 rounded-control border border-edge bg-canvas px-3 py-2">
                  <div class="min-w-0">
                    <p class="text-[11px] font-semibold uppercase text-ink-muted">{{ 'dashboard.drawer.targetLotId' | transloco }}</p>
                    <p class="font-mono text-xs text-ink truncate">{{ item.targetLotId }}</p>
                  </div>
                  <ui-button variant="ghost" size="sm" (clicked)="copyId('dashboard.drawer.targetLotId', item.targetLotId!)">{{ 'dashboard.drawer.copy' | transloco }}</ui-button>
                </div>
              }
            </div>
          </section>
        </div>
      </ui-drawer>
    }
  `
})
export class LedgerDetailDrawerComponent {
  readonly fmt = inject(LocaleFormatService);
  private readonly toast = inject(UiToastService);
  private readonly transloco = inject(TranslocoService);

  readonly entry = input<CapTableLedgerEntry | null>(null);
  readonly closed = output<void>();

  eventBadgeTone(type: CapTableLedgerEventType): UiBadgeTone {
    switch (type) {
      case 'Intake':
        return 'active';
      case 'WriteOff':
        return 'danger';
      case 'AdhesionAllocation':
        return 'brand';
      case 'Transfer':
        return 'gold';
      case 'Split':
        return 'silver';
    }
  }

  eventLabel(type: CapTableLedgerEventType): string {
    switch (type) {
      case 'AdhesionAllocation':
        return 'Adhesion Allocation';
      case 'WriteOff':
        return 'Write-Off';
      default:
        return type;
    }
  }

  signedQuantity(item: CapTableLedgerEntry): string {
    const qty = this.fmt.formatNumber(item.quantity);
    if (item.eventType === 'Intake') return `+${qty}`;
    if (item.eventType === 'WriteOff') return `-${qty}`;
    return qty;
  }

  formatDelta(delta: number): string {
    if (delta > 0) return `+${this.fmt.formatNumber(delta)}`;
    if (delta < 0) return this.fmt.formatNumber(delta);
    return '0';
  }

  formatUtcTimestamp(iso: string): string {
    return iso.replace('T', ' ').replace('Z', ' UTC');
  }

  async copyId(labelKey: string, value: string): Promise<void> {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(value);
      const label = this.transloco.translate(labelKey);
      this.toast.success(this.transloco.translate('dashboard.drawer.copiedToast', { label }));
    }
  }
}
