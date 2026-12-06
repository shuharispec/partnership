import { CommonModule } from '@angular/common';
import {
  Component,
  TemplateRef,
  computed,
  contentChildren,
  input,
  model,
  signal,
  viewChild
} from '@angular/core';
import { UiTooltipDirective } from '../ui-tooltip.directive';

export type UiTabsVariant = 'underline' | 'pill';

let nextTabUid = 0;

@Component({
  selector: 'ui-tab',
  standalone: true,
  template: `
    <ng-template #content>
      <ng-content></ng-content>
    </ng-template>
  `
})
export class UiTabComponent {
  readonly uid = ++nextTabUid;
  readonly label = input.required<string>();
  readonly badge = input<number | null>(null);
  readonly disabled = input(false);
  readonly tooltip = input<string | null>(null);

  readonly templateRef = viewChild.required<TemplateRef<unknown>>('content');
}

@Component({
  selector: 'ui-tabs',
  standalone: true,
  imports: [CommonModule, UiTooltipDirective],
  template: `
    <div class="w-full">
      <div
        role="tablist"
        [class]="tablistClasses()"
      >
        @for (tab of tabs(); track tab.uid; let i = $index) {
          <button
            type="button"
            role="tab"
            [id]="'ui-tab-' + tab.uid"
            [attr.aria-selected]="selectedIndex() === i"
            [attr.aria-controls]="'ui-tabpanel-' + tab.uid"
            [tabindex]="selectedIndex() === i ? 0 : -1"
            [disabled]="tab.disabled()"
            uiTooltip
            [tooltip]="tab.tooltip()"
            [class]="tabClasses(i, tab.disabled())"
            (click)="selectTab(i, tab.disabled())"
            (keydown)="onKeyDown($event, i)"
          >
            <span>{{ tab.label() }}</span>
            @if (tab.badge() !== null) {
              <span
                class="ml-1.5 inline-flex items-center rounded-full bg-canvas-subtle px-2 py-0.5 text-[11px] font-semibold tabular-nums text-ink-secondary"
              >
                {{ tab.badge() }}
              </span>
            }
          </button>
        }
      </div>

      <div class="pt-4">
        @for (tab of tabs(); track tab.uid; let i = $index) {
          @if (shouldRenderPanel(i)) {
            <div
              role="tabpanel"
              [id]="'ui-tabpanel-' + tab.uid"
              [attr.aria-labelledby]="'ui-tab-' + tab.uid"
              [hidden]="selectedIndex() !== i"
            >
              <ng-container [ngTemplateOutlet]="tab.templateRef()" />
            </div>
          }
        }
      </div>
    </div>
  `
})
export class UiTabsComponent {
  readonly tabs = contentChildren(UiTabComponent);

  readonly selectedIndex = model(0);
  readonly variant = input<UiTabsVariant>('underline');
  readonly lazy = input(true);

  private readonly activatedIndices = signal<Set<number>>(new Set([0]));

  readonly tablistClasses = computed(() =>
    this.variant() === 'pill'
      ? 'inline-flex flex-wrap items-center gap-1 rounded-popover bg-canvas-subtle p-1'
      : 'flex flex-wrap items-center gap-4 border-b border-edge'
  );

  tabClasses(index: number, disabled: boolean): string {
    const active = this.selectedIndex() === index;
    const base =
      'inline-flex items-center text-[13px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 disabled:opacity-40 disabled:cursor-not-allowed';

    if (this.variant() === 'pill') {
      const state = active
        ? 'bg-surface text-ink'
        : disabled
          ? 'text-ink-muted'
          : 'text-ink-secondary hover:text-ink';
      return `${base} rounded-control px-3 py-1.5 ${state}`;
    }

    const state = active
      ? 'border-b-2 border-brand text-brand -mb-px'
      : 'border-b-2 border-transparent text-ink-secondary hover:text-ink -mb-px';
    return `${base} pb-2.5 px-1 ${state}`;
  }

  shouldRenderPanel(index: number): boolean {
    if (!this.lazy()) return true;
    return this.selectedIndex() === index || this.activatedIndices().has(index);
  }

  selectTab(index: number, disabled: boolean): void {
    if (disabled) return;
    this.selectedIndex.set(index);
    this.activatedIndices.update((prev) => new Set(prev).add(index));
  }

  onKeyDown(event: KeyboardEvent, currentIndex: number): void {
    const all = this.tabs();
    if (all.length === 0) return;

    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') {
      nextIndex = this.findNextEnabled(currentIndex, 1);
    } else if (event.key === 'ArrowLeft') {
      nextIndex = this.findNextEnabled(currentIndex, -1);
    } else if (event.key === 'Home') {
      nextIndex = this.findNextEnabled(-1, 1);
    } else if (event.key === 'End') {
      nextIndex = this.findNextEnabled(all.length, -1);
    }

    if (nextIndex !== null) {
      event.preventDefault();
      this.selectTab(nextIndex, false);
    }
  }

  private findNextEnabled(start: number, delta: number): number | null {
    const all = this.tabs();
    for (let step = 1; step <= all.length; step++) {
      const idx = (start + delta * step + all.length) % all.length;
      if (!all[idx]?.disabled()) {
        return idx;
      }
    }
    return null;
  }
}
