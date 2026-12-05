import { Component, computed, input } from '@angular/core';
import { UiTooltipDirective } from './ui-tooltip.directive';

export type UiBadgeTone =
  | 'active'
  | 'pending'
  | 'danger'
  | 'gold'
  | 'silver'
  | 'bronze'
  | 'brand'
  | 'neutral';

@Component({
  selector: 'ui-badge',
  standalone: true,
  hostDirectives: [
    {
      directive: UiTooltipDirective,
      inputs: ['tooltip', 'tooltipPosition']
    }
  ],
  template: `
    <span [class]="badgeClasses()">
      <ng-content></ng-content>
    </span>
  `
})
export class UiBadgeComponent {
  readonly tone = input<UiBadgeTone>('neutral');

  readonly badgeClasses = computed(() => {
    const base =
      'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold leading-tight';

    const tones: Record<UiBadgeTone, string> = {
      active: 'bg-status-active-bg text-status-active border-emerald-200',
      pending: 'bg-status-pending-bg text-status-pending border-amber-200',
      danger: 'bg-status-danger-bg text-status-danger border-rose-200',
      gold: 'bg-tier-gold-bg text-tier-gold border-yellow-200',
      silver: 'bg-tier-silver-bg text-tier-silver border-slate-200',
      bronze: 'bg-tier-bronze-bg text-tier-bronze border-orange-200',
      brand: 'bg-brand-soft text-brand border-brand-border',
      neutral: 'bg-canvas-subtle text-ink-secondary border-edge'
    };

    return `${base} ${tones[this.tone()]}`;
  });
}
