import { AriaDescriber } from '@angular/cdk/a11y';
import { Overlay, OverlayRef } from '@angular/cdk/overlay';
import { ComponentPortal } from '@angular/cdk/portal';
import {
  Component,
  Directive,
  ElementRef,
  InjectionToken,
  Injector,
  OnDestroy,
  effect,
  inject,
  input,
  signal
} from '@angular/core';
import {
  UiTooltipPosition,
  getTooltipPositions,
  normalizeTooltipText
} from './ui-tooltip.util';

export { type UiTooltipPosition, getTooltipPositions } from './ui-tooltip.util';

export const UI_TOOLTIP_TEXT = new InjectionToken<string>('UI_TOOLTIP_TEXT');

const HOVER_DELAY_MS = 300;

@Component({
  selector: 'ui-tooltip-panel',
  standalone: true,
  template: `
    <div
      role="tooltip"
      class="pointer-events-none max-w-xs break-words rounded-md bg-chrome px-2.5 py-1.5 text-xs font-medium text-surface shadow-lg border border-chrome-border"
    >
      {{ text }}
    </div>
  `
})
export class UiTooltipPanelComponent {
  readonly text = inject(UI_TOOLTIP_TEXT);
}

@Directive({
  selector: '[uiTooltip]',
  standalone: true,
  host: {
    '(mouseenter)': 'onMouseEnter()',
    '(mouseleave)': 'onMouseLeave()',
    '(focusin)': 'onFocusIn()',
    '(focusout)': 'onFocusOut()',
    '(keydown.escape)': 'hide()'
  }
})
export class UiTooltipDirective implements OnDestroy {
  private readonly elementRef = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly overlay = inject(Overlay);
  private readonly ariaDescriber = inject(AriaDescriber);

  readonly tooltip = input<string | null>(null);
  readonly tooltipPosition = input<UiTooltipPosition>('top');
  readonly tooltipDisabled = input(false);

  /**
   * Exposes the CDK AriaDescriber message id(s) so wrapper primitives
   * can forward `aria-describedby` to their inner focusable element.
   */
  readonly ariaDescribedBy = signal<string | null>(null);

  private overlayRef: OverlayRef | null = null;
  private hoverTimer: ReturnType<typeof setTimeout> | null = null;
  private describedText: string | null = null;

  constructor() {
    effect(() => {
      const text = this.normalizedText();
      this.syncAriaDescription(text);
      if (!text && this.overlayRef?.hasAttached()) {
        this.hide();
      }
    });
  }

  onMouseEnter(): void {
    if (!this.canShow()) {
      return;
    }
    this.clearHoverTimer();
    this.hoverTimer = setTimeout(() => {
      this.show();
    }, HOVER_DELAY_MS);
  }

  onMouseLeave(): void {
    this.clearHoverTimer();
    this.hide();
  }

  onFocusIn(): void {
    if (!this.canShow()) {
      return;
    }
    this.clearHoverTimer();
    this.show();
  }

  onFocusOut(): void {
    this.clearHoverTimer();
    this.hide();
  }

  show(): void {
    const text = this.normalizedText();
    if (!text || this.tooltipDisabled()) {
      return;
    }

    if (this.overlayRef?.hasAttached()) {
      this.overlayRef.detach();
    }

    const positionStrategy = this.overlay
      .position()
      .flexibleConnectedTo(this.elementRef)
      .withPositions(getTooltipPositions(this.tooltipPosition()))
      .withPush(true);

    if (!this.overlayRef) {
      this.overlayRef = this.overlay.create({
        positionStrategy,
        scrollStrategy: this.overlay.scrollStrategies.close()
      });
    } else {
      this.overlayRef.updatePositionStrategy(positionStrategy);
    }

    const injector = Injector.create({
      providers: [{ provide: UI_TOOLTIP_TEXT, useValue: text }],
      parent: this.injector
    });
    const portal = new ComponentPortal(UiTooltipPanelComponent, null, injector);
    this.overlayRef.attach(portal);
  }

  hide(): void {
    this.clearHoverTimer();
    if (this.overlayRef?.hasAttached()) {
      this.overlayRef.detach();
    }
  }

  ngOnDestroy(): void {
    this.clearHoverTimer();
    this.syncAriaDescription(null);
    if (this.overlayRef) {
      this.overlayRef.dispose();
      this.overlayRef = null;
    }
  }

  private normalizedText(): string | null {
    return normalizeTooltipText(this.tooltip());
  }

  private canShow(): boolean {
    return this.normalizedText() !== null && !this.tooltipDisabled();
  }

  private clearHoverTimer(): void {
    if (this.hoverTimer !== null) {
      clearTimeout(this.hoverTimer);
      this.hoverTimer = null;
    }
  }

  private syncAriaDescription(nextText: string | null): void {
    const host = this.elementRef.nativeElement;
    if (this.describedText) {
      this.ariaDescriber.removeDescription(host, this.describedText);
      this.describedText = null;
    }
    if (nextText && !this.tooltipDisabled()) {
      this.ariaDescriber.describe(host, nextText);
      this.describedText = nextText;
      this.ariaDescribedBy.set(host.getAttribute('aria-describedby'));
    } else {
      this.ariaDescribedBy.set(null);
    }
  }
}
