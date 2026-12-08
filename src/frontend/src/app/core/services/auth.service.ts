import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { AuthResponse, AuthSession, LoginRequest, RegisterRequest } from '../models/auth.models';
import { isSessionExpired, parseStoredSession } from '../utils/auth-session.util';

const STORAGE_KEY = 'partnership.auth.session';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly baseUrl = '/api/v1/auth';

  private readonly _session = signal<AuthSession | null>(this.loadInitialSession());

  readonly session = this._session.asReadonly();
  readonly isAuthenticated = computed(() => !isSessionExpired(this._session()));
  readonly userEmail = computed(() => this._session()?.email ?? '');
  readonly roles = computed(() => this._session()?.roles ?? []);
  readonly personId = computed(() => this._session()?.personId ?? null);
  readonly partnerId = computed(() => this._session()?.partnerId ?? null);
  readonly isAdmin = computed(() => this.roles().includes('Admin'));
  readonly isPartner = computed(() => this.roles().includes('Partner'));
  readonly canAccessWorkspace = computed(() => this.isAdmin() || this.isPartner());
  readonly isPendingPromotion = computed(() => this.isAuthenticated() && !this.canAccessWorkspace());

  getAccessToken(): string | null {
    const current = this._session();
    if (isSessionExpired(current)) {
      if (current !== null) {
        this.clearSession();
      }
      return null;
    }

    return current!.accessToken;
  }

  login(request: LoginRequest): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${this.baseUrl}/login`, request)
      .pipe(tap((response) => this.persistSession(response)));
  }

  register(request: RegisterRequest): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${this.baseUrl}/register`, request)
      .pipe(tap((response) => this.persistSession(response)));
  }

  logout(redirectToLogin = true): void {
    this.clearSession();
    if (redirectToLogin) {
      void this.router.navigate(['/login']);
    }
  }

  private persistSession(response: AuthResponse): void {
    const session: AuthSession = {
      accessToken: response.accessToken,
      expiresAt: response.expiresAt,
      userId: response.userId,
      email: response.email,
      roles: response.roles,
      personId: response.personId,
      partnerId: response.partnerId ?? null
    };
    this._session.set(session);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    } catch {
      // Ignore storage quota / private mode errors
    }
  }

  private clearSession(): void {
    this._session.set(null);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }

  private loadInitialSession(): AuthSession | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const valid = parseStoredSession(raw);
      if (!valid && raw) {
        localStorage.removeItem(STORAGE_KEY);
      }
      return valid;
    } catch {
      return null;
    }
  }
}
