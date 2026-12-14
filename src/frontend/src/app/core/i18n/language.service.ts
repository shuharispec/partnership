import { DOCUMENT } from '@angular/common';
import { inject, Injectable, signal } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';
import { TranslocoLocaleService } from '@jsverse/transloco-locale';
import { firstValueFrom } from 'rxjs';

export type SupportedLang = 'pt-BR' | 'en';

export const LANGUAGE_STORAGE_KEY = 'partnership.lang';
export const DEFAULT_LANGUAGE: SupportedLang = 'pt-BR';

const LOCALE_BY_LANG: Record<SupportedLang, string> = {
  'pt-BR': 'pt-BR',
  en: 'en-US'
};

@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly document = inject(DOCUMENT);
  private readonly transloco = inject(TranslocoService);
  private readonly localeService = inject(TranslocoLocaleService);

  readonly activeLang = signal<SupportedLang>(this.readStoredLang());
  readonly translationTick = signal(0);

  constructor() {
    this.transloco.events$.subscribe((ev) => {
      if (ev.type === 'translationLoadSuccess' || ev.type === 'langChanged') {
        this.translationTick.update((n) => n + 1);
      }
    });
  }

  async init(): Promise<void> {
    const lang = this.activeLang();
    this.applyLanguageSideEffects(lang);
    await firstValueFrom(this.transloco.load(lang));
  }

  setLanguage(lang: SupportedLang): void {
    if (this.activeLang() === lang) {
      return;
    }
    this.activeLang.set(lang);
    this.persistLang(lang);
    this.applyLanguageSideEffects(lang);
  }

  private applyLanguageSideEffects(lang: SupportedLang): void {
    this.transloco.setActiveLang(lang);
    this.localeService.setLocale(LOCALE_BY_LANG[lang]);
    if (this.document?.documentElement) {
      this.document.documentElement.lang = lang;
    }
  }

  private readStoredLang(): SupportedLang {
    try {
      const stored = globalThis.localStorage?.getItem(LANGUAGE_STORAGE_KEY);
      if (stored === 'pt-BR' || stored === 'en') {
        return stored;
      }
    } catch {
      // Ignore storage access errors in restricted environments
    }
    return DEFAULT_LANGUAGE;
  }

  private persistLang(lang: SupportedLang): void {
    try {
      globalThis.localStorage?.setItem(LANGUAGE_STORAGE_KEY, lang);
    } catch {
      // Ignore storage access errors in restricted environments
    }
  }
}
