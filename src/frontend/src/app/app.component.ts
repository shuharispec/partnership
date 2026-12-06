import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from './core/services/auth.service';
import { UiButtonComponent, UiToastOutletComponent } from './shared/ui';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, UiButtonComponent, UiToastOutletComponent],
  template: `
    @if (auth.isAuthenticated()) {
      <div class="min-h-screen flex flex-col lg:flex-row bg-canvas text-ink">
        <aside class="w-full lg:w-64 bg-chrome text-stone-100 flex flex-col border-b lg:border-b-0 lg:border-r border-chrome-border shrink-0">
          <div class="px-6 py-5 border-b border-chrome-border/80 flex items-center justify-between lg:block">
            <div class="flex items-center gap-3">
              <span class="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-brand text-surface font-bold tracking-tight text-sm shadow-sm">
                PS
              </span>
              <div>
                <p class="font-semibold text-base tracking-tight text-surface leading-tight">Partnership</p>
                <p class="text-xs text-stone-400">B2B Partner Ledger</p>
              </div>
            </div>
            <div class="lg:hidden">
              <ui-button variant="chrome" size="sm" (clicked)="auth.logout()">Sign out</ui-button>
            </div>
          </div>

          <nav aria-label="Primary Navigation" class="p-3 flex lg:flex-col gap-1 overflow-x-auto">
            <a
              routerLink="/partners"
              routerLinkActive="bg-brand/20 text-teal-200 border-teal-500/40"
              class="flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium text-stone-300 hover:bg-chrome-elevated hover:text-surface border border-transparent transition-colors whitespace-nowrap"
            >
              <svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              Partners
            </a>
            <a
              routerLink="/design-system"
              routerLinkActive="bg-brand/20 text-teal-200 border-teal-500/40"
              class="flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium text-stone-300 hover:bg-chrome-elevated hover:text-surface border border-transparent transition-colors whitespace-nowrap"
            >
              <svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M4 5a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1H5a1 1 0 01-1-1V5zm10 0a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 01-1-1V5zM4 15a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1H5a1 1 0 01-1-1v-4zm10 0a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 01-1-1v-4z" />
              </svg>
              Design System
            </a>
          </nav>

          <div class="hidden lg:block mt-auto p-4 border-t border-chrome-border/80 space-y-3">
            <div class="rounded-lg bg-chrome-elevated/80 border border-chrome-border p-3 text-xs">
              <p class="font-medium text-stone-100 truncate" [title]="auth.userEmail()">{{ auth.userEmail() }}</p>
              <div class="mt-1.5 flex flex-wrap gap-1">
                @for (role of auth.roles(); track role) {
                  <span class="inline-flex items-center rounded-full bg-teal-950 px-2 py-0.5 text-[11px] font-medium text-teal-300 border border-teal-800">
                    {{ role }}
                  </span>
                }
              </div>
            </div>
            <ui-button variant="chrome" size="sm" [fullWidth]="true" (clicked)="auth.logout()">
              Sign out
            </ui-button>
          </div>
        </aside>

        <main class="flex-1 min-w-0">
          <router-outlet></router-outlet>
        </main>
      </div>
    } @else {
      <router-outlet></router-outlet>
    }
    <ui-toast-outlet />
  `
})
export class AppComponent {
  readonly auth = inject(AuthService);
}
