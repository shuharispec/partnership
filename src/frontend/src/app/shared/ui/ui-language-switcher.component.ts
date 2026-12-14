import { Component, inject } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { LanguageService, SupportedLang } from '../../core/i18n/language.service';

@Component({
  selector: 'ui-language-switcher',
  standalone: true,
  imports: [TranslocoPipe],
  template: `
    <div
      class="inline-flex items-center rounded-control border border-chrome-border bg-canvas-subtle p-0.5 text-xs font-semibold"
      role="group"
      [attr.aria-label]="'shell.languageSwitcher' | transloco"
      data-testid="language-switcher"
    >
      <button
        type="button"
        (click)="select('pt-BR')"
        [attr.aria-pressed]="langService.activeLang() === 'pt-BR'"
        data-testid="lang-pt-br"
        class="px-2 py-1 rounded-[3px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        [class.bg-brand]="langService.activeLang() === 'pt-BR'"
        [class.text-surface]="langService.activeLang() === 'pt-BR'"
        [class.text-ink-secondary]="langService.activeLang() !== 'pt-BR'"
        [class.hover:text-ink]="langService.activeLang() !== 'pt-BR'"
      >
        PT
      </button>
      <button
        type="button"
        (click)="select('en')"
        [attr.aria-pressed]="langService.activeLang() === 'en'"
        data-testid="lang-en"
        class="px-2 py-1 rounded-[3px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        [class.bg-brand]="langService.activeLang() === 'en'"
        [class.text-surface]="langService.activeLang() === 'en'"
        [class.text-ink-secondary]="langService.activeLang() !== 'en'"
        [class.hover:text-ink]="langService.activeLang() !== 'en'"
      >
        EN
      </button>
    </div>
  `
})
export class UiLanguageSwitcherComponent {
  readonly langService = inject(LanguageService);

  select(lang: SupportedLang): void {
    this.langService.setLanguage(lang);
  }
}
