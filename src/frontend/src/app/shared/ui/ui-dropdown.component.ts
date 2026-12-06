import { CdkMenu, CdkMenuItem, CdkMenuTrigger } from '@angular/cdk/menu';
import { ConnectedPosition } from '@angular/cdk/overlay';
import { Component, computed, input, output } from '@angular/core';
import { UiTooltipDirective } from './ui-tooltip.directive';

export interface UiDropdownItem {
  label: string;
  value: string;
  tone?: 'default' | 'danger';
  disabled?: boolean;
  dividerBefore?: boolean;
}

export type UiDropdownTriggerVariant = 'button' | 'icon';
export type UiDropdownAlign = 'start' | 'end';

@Component({
  selector: 'ui-dropdown',
  standalone: true,
  imports: [CdkMenuTrigger, CdkMenu, CdkMenuItem],
  hostDirectives: [
    {
      directive: UiTooltipDirective,
      inputs: ['tooltip', 'tooltipPosition']
    }
  ],
  template: `
    <button
      type="button"
      [cdkMenuTriggerFor]="menuTpl"
      [cdkMenuPosition]="menuPositions()"
      [attr.aria-label]="triggerVariant() === 'icon' ? ariaLabel() || 'Actions' : ariaLabel() || null"
      [class]="triggerClasses()"
    >
      @if (triggerVariant() === 'icon') {
        <span aria-hidden="true" class="text-base leading-none">⋮</span>
      } @else {
        <span>{{ triggerLabel() }}</span>
        <span aria-hidden="true" class="text-xs">▾</span>
      }
    </button>

    <ng-template #menuTpl>
      <div
        cdkMenu
        class="min-w-[10rem] rounded-popover border border-edge bg-surface py-1 shadow-xl focus:outline-none"
      >
        @for (item of items(); track item.value) {
          @if (item.dividerBefore) {
            <div class="my-1 border-t border-edge"></div>
          }
          <button
            type="button"
            cdkMenuItem
            [disabled]="item.disabled"
            class="w-full px-3.5 py-2 text-left text-[13px] transition-colors hover:bg-canvas-subtle focus-visible:outline-none focus-visible:bg-brand-soft disabled:opacity-40 disabled:cursor-not-allowed"
            [class.text-status-danger]="item.tone === 'danger'"
            [class.text-ink]="item.tone !== 'danger'"
            (cdkMenuItemTriggered)="itemSelected.emit(item.value)"
          >
            {{ item.label }}
          </button>
        }
      </div>
    </ng-template>
  `
})
export class UiDropdownComponent {
  readonly items = input.required<readonly UiDropdownItem[]>();
  readonly triggerLabel = input('Actions');
  readonly triggerVariant = input<UiDropdownTriggerVariant>('button');
  readonly ariaLabel = input<string | undefined>(undefined);
  readonly align = input<UiDropdownAlign>('end');

  readonly itemSelected = output<string>();

  readonly menuPositions = computed<ConnectedPosition[]>(() => {
    const x = this.align() === 'end' ? 'end' : 'start';
    return [
      { originX: x, originY: 'bottom', overlayX: x, overlayY: 'top', offsetY: 4 },
      { originX: x, originY: 'top', overlayX: x, overlayY: 'bottom', offsetY: -4 }
    ];
  });

  readonly triggerClasses = computed(() => {
    const base =
      'inline-flex items-center justify-center rounded-control border border-edge-strong bg-surface text-[13px] font-medium text-ink hover:bg-canvas-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40';
    return this.triggerVariant() === 'icon' ? `${base} h-8 w-8` : `${base} gap-1.5 px-3 py-1.5`;
  });
}
