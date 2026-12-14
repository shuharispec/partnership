import { Component, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { AuthService } from './core/services/auth.service';
import { UiButtonComponent, UiLanguageSwitcherComponent, UiToastOutletComponent } from './shared/ui';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    TranslocoPipe,
    UiButtonComponent,
    UiLanguageSwitcherComponent,
    UiToastOutletComponent
  ],
  template: `
    @if (auth.isAuthenticated()) {
      <div class="min-h-screen flex flex-col bg-canvas text-ink">
        <!-- Homer top accent bar -->
        <div class="color-line sticky top-0 z-40 shrink-0"></div>

        <!-- Fixed #header (62px light Homer topbar) -->
        <header class="h-[62px] bg-chrome border-b border-chrome-border sticky top-[4px] z-30 flex items-center justify-between px-4 lg:px-0 shrink-0">
          <div class="flex items-center">
            <div class="lg:w-[197px] lg:px-5 lg:border-r lg:border-chrome-border h-[62px] flex items-center gap-2.5 shrink-0">
              <span class="inline-flex h-7 w-7 items-center justify-center rounded-control bg-brand text-surface font-bold tracking-tight text-xs">
                MX
              </span>
              <span class="font-bold text-sm tracking-tight text-ink">MiroX Solutions</span>
            </div>

            <button
              type="button"
              (click)="toggleSidebar()"
              [attr.aria-label]="'shell.toggleNavigation' | transloco"
              class="ml-2 lg:ml-4 inline-flex h-9 w-9 items-center justify-center rounded-control text-ink-secondary hover:bg-canvas-subtle hover:text-ink transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
          </div>

          <div class="flex items-center gap-3 lg:pr-6">
            <ui-language-switcher />
            <span class="hidden sm:inline text-xs text-ink-muted truncate max-w-[220px]" [title]="auth.userEmail()">
              {{ auth.userEmail() }}
            </span>
            <ui-button variant="secondary" size="sm" (clicked)="auth.logout()">
              {{ 'shell.signOut' | transloco }}
            </ui-button>
          </div>
        </header>

        <div class="flex flex-1 min-h-0">
          <!-- #menu (197px light Homer sidebar) -->
          @if (!sidebarCollapsed()) {
            <aside class="w-full lg:w-[197px] bg-chrome border-b lg:border-b-0 lg:border-r border-chrome-border flex flex-col shrink-0">
              <div class="px-4 py-4 border-b border-chrome-border text-center bg-chrome-elevated/50">
                <div class="mx-auto h-11 w-11 rounded-full bg-brand text-surface flex items-center justify-center font-semibold text-sm">
                  {{ userInitials() }}
                </div>
                <p class="mt-2 text-xs font-semibold text-ink uppercase tracking-wide truncate" [title]="auth.userEmail()">
                  {{ auth.userEmail() }}
                </p>
                <div class="mt-1.5 flex flex-wrap justify-center gap-1">
                  @for (role of auth.roles(); track role) {
                    <span class="inline-flex items-center rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-semibold text-brand border border-brand-border">
                      {{ ('enums.role.' + role) | transloco }}
                    </span>
                  }
                </div>
              </div>

              <nav [attr.aria-label]="'shell.primaryNavigation' | transloco" class="flex lg:flex-col overflow-x-auto">
                @if (auth.canAccessWorkspace()) {
                  <a
                    routerLink="/dashboard"
                    routerLinkActive="bg-canvas-subtle text-ink font-semibold border-l-[3px] border-l-brand"
                    class="flex items-center gap-2.5 px-4 py-3 text-[13px] font-medium text-ink-secondary hover:bg-canvas-subtle hover:text-ink border-b border-chrome-border/70 transition-colors whitespace-nowrap"
                  >
                    <svg class="h-4 w-4 shrink-0 text-ink-muted" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M11 3.055A9.001 9.001 0 1020.945 13H11V3.055z" />
                      <path stroke-linecap="round" stroke-linejoin="round" d="M20.488 9H15V3.512A9.025 9.025 0 0120.488 9z" />
                    </svg>
                    {{ 'shell.nav.dashboard' | transloco }}
                  </a>
                  <a
                    routerLink="/campaigns"
                    routerLinkActive="bg-canvas-subtle text-ink font-semibold border-l-[3px] border-l-brand"
                    class="flex items-center gap-2.5 px-4 py-3 text-[13px] font-medium text-ink-secondary hover:bg-canvas-subtle hover:text-ink border-b border-chrome-border/70 transition-colors whitespace-nowrap"
                  >
                    <svg class="h-4 w-4 shrink-0 text-ink-muted" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M11 5.882V19.24a1.76 1.76 0 01-3.417.592l-2.147-6.15M18 13a3 3 0 100-6M5.436 13.683A4.001 4.001 0 017 6h1.832c4.1 0 7.625-1.234 9.168-3v14c-1.543-1.766-5.067-3-9.168-3H7a3.988 3.988 0 01-1.564-.317z" />
                    </svg>
                    {{ 'shell.nav.campaigns' | transloco }}
                  </a>
                }
                @if (auth.isAdmin()) {
                  <a
                    routerLink="/approvals"
                    routerLinkActive="bg-canvas-subtle text-ink font-semibold border-l-[3px] border-l-brand"
                    class="flex items-center gap-2.5 px-4 py-3 text-[13px] font-medium text-ink-secondary hover:bg-canvas-subtle hover:text-ink border-b border-chrome-border/70 transition-colors whitespace-nowrap"
                  >
                    <svg class="h-4 w-4 shrink-0 text-ink-muted" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    {{ 'shell.nav.approvals' | transloco }}
                  </a>
                  <a
                    routerLink="/treasury"
                    routerLinkActive="bg-canvas-subtle text-ink font-semibold border-l-[3px] border-l-brand"
                    class="flex items-center gap-2.5 px-4 py-3 text-[13px] font-medium text-ink-secondary hover:bg-canvas-subtle hover:text-ink border-b border-chrome-border/70 transition-colors whitespace-nowrap"
                  >
                    <svg class="h-4 w-4 shrink-0 text-ink-muted" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    {{ 'shell.nav.treasury' | transloco }}
                  </a>
                  <a
                    routerLink="/partners"
                    routerLinkActive="bg-canvas-subtle text-ink font-semibold border-l-[3px] border-l-brand"
                    class="flex items-center gap-2.5 px-4 py-3 text-[13px] font-medium text-ink-secondary hover:bg-canvas-subtle hover:text-ink border-b border-chrome-border/70 transition-colors whitespace-nowrap"
                  >
                    <svg class="h-4 w-4 shrink-0 text-ink-muted" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                    {{ 'shell.nav.partners' | transloco }}
                  </a>
                }
                <a
                  routerLink="/design-system"
                  routerLinkActive="bg-canvas-subtle text-ink font-semibold border-l-[3px] border-l-brand"
                  class="flex items-center gap-2.5 px-4 py-3 text-[13px] font-medium text-ink-secondary hover:bg-canvas-subtle hover:text-ink border-b border-chrome-border/70 transition-colors whitespace-nowrap"
                >
                  <svg class="h-4 w-4 shrink-0 text-ink-muted" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M4 5a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1H5a1 1 0 01-1-1V5zm10 0a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 01-1-1V5zM4 15a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1H5a1 1 0 01-1-1v-4zm10 0a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 01-1-1v-4z" />
                  </svg>
                  {{ 'shell.nav.designSystem' | transloco }}
                </a>
              </nav>
            </aside>
          }

          <!-- #wrapper (Homer #f1f3f6 workspace + .footer) -->
          <div class="flex-1 min-w-0 flex flex-col bg-canvas">
            <main class="flex-1 p-5 lg:p-6">
              <router-outlet></router-outlet>
            </main>

            <footer class="bg-chrome border-t border-chrome-border px-5 py-2.5 text-xs text-ink-muted flex items-center justify-between">
              <span><strong>Copyright</strong> MiroX Solutions &copy; 2017–2026</span>
              <span>Partnership SPA</span>
            </footer>
          </div>
        </div>
      </div>
    } @else {
      <router-outlet></router-outlet>
    }
    <ui-toast-outlet />
  `
})
export class AppComponent {
  readonly auth = inject(AuthService);
  readonly sidebarCollapsed = signal(false);

  toggleSidebar(): void {
    this.sidebarCollapsed.update((v) => !v);
  }

  userInitials(): string {
    const email = this.auth.userEmail() || 'MX';
    return email.slice(0, 2).toUpperCase();
  }
}
