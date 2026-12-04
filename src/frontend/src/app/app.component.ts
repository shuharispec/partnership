import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from './core/services/auth.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    @if (auth.isAuthenticated()) {
      <div class="min-h-screen flex flex-col lg:flex-row bg-stone-50 text-slate-900">
        <aside class="w-full lg:w-64 bg-slate-950 text-stone-100 flex flex-col border-b lg:border-b-0 lg:border-r border-slate-800 shrink-0">
          <div class="px-6 py-5 border-b border-slate-800/80 flex items-center justify-between lg:block">
            <div class="flex items-center gap-3">
              <span class="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-teal-600 text-white font-bold tracking-tight text-sm shadow-sm">
                PS
              </span>
              <div>
                <p class="font-semibold text-base tracking-tight text-white leading-tight">Partnership</p>
                <p class="text-xs text-stone-400">B2B Partner Ledger</p>
              </div>
            </div>
            <button
              type="button"
              (click)="auth.logout()"
              class="lg:hidden rounded-md border border-slate-700 px-2.5 py-1 text-xs font-medium text-stone-200 hover:bg-slate-800"
            >
              Sign out
            </button>
          </div>

          <nav aria-label="Primary Navigation" class="p-3 flex lg:flex-col gap-1 overflow-x-auto">
            <a
              routerLink="/partners"
              routerLinkActive="bg-teal-600/20 text-teal-200 border-teal-500/40"
              class="flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium text-stone-300 hover:bg-slate-900 hover:text-white border border-transparent transition-colors whitespace-nowrap"
            >
              <svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              Partners
            </a>
          </nav>

          <div class="hidden lg:block mt-auto p-4 border-t border-slate-800/80 space-y-3">
            <div class="rounded-lg bg-slate-900/80 border border-slate-800 p-3 text-xs">
              <p class="font-medium text-stone-100 truncate" [title]="auth.userEmail()">{{ auth.userEmail() }}</p>
              <div class="mt-1.5 flex flex-wrap gap-1">
                @for (role of auth.roles(); track role) {
                  <span class="inline-flex items-center rounded-full bg-teal-950 px-2 py-0.5 text-[11px] font-medium text-teal-300 border border-teal-800">
                    {{ role }}
                  </span>
                }
              </div>
            </div>
            <button
              type="button"
              (click)="auth.logout()"
              class="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-stone-200 hover:bg-slate-800 transition-colors"
            >
              Sign out
            </button>
          </div>
        </aside>

        <main class="flex-1 min-w-0">
          <router-outlet></router-outlet>
        </main>
      </div>
    } @else {
      <router-outlet></router-outlet>
    }
  `
})
export class AppComponent {
  readonly auth = inject(AuthService);
}
