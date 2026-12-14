import { inject, Injectable } from '@angular/core';
import { TranslocoLocaleService } from '@jsverse/transloco-locale';

@Injectable({ providedIn: 'root' })
export class LocaleFormatService {
  private readonly locale = inject(TranslocoLocaleService);

  formatNumber(value: number | null | undefined, maximumFractionDigits = 0): string {
    if (value === null || value === undefined || Number.isNaN(value)) {
      return '—';
    }
    return this.locale.localizeNumber(value, 'decimal', undefined, {
      minimumFractionDigits: 0,
      maximumFractionDigits
    });
  }

  formatCurrency(value: number | null | undefined): string {
    if (value === null || value === undefined || Number.isNaN(value)) {
      return '—';
    }
    return this.locale.localizeNumber(value, 'currency', undefined, {
      currency: 'BRL',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }

  formatPercent(value: number | null | undefined, fractionDigits = 2): string {
    if (value === null || value === undefined || Number.isNaN(value)) {
      return '—';
    }
    return `${this.locale.localizeNumber(value, 'decimal', undefined, {
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits
    })}%`;
  }

  formatDate(value: string | Date | null | undefined): string {
    if (!value) {
      return '—';
    }
    const parsed = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
      ? new Date(`${value}T00:00:00`)
      : new Date(value);
    if (Number.isNaN(parsed.getTime())) {
      return String(value);
    }
    return this.locale.localizeDate(parsed, undefined, {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    });
  }

  formatDateTime(value: string | Date | null | undefined): string {
    if (!value) {
      return '—';
    }
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
      return String(value);
    }
    return this.locale.localizeDate(parsed, undefined, {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }
}
