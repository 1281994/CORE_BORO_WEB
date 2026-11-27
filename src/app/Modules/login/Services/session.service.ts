import { Injectable, signal } from '@angular/core';

@Injectable({
  providedIn: 'root',
})
export class SessionService {
  private readonly userNameStorageKey = 'auth.userName';
  private readonly userIdStorageKey = 'auth.userId';
  private readonly tokenStorageKey = 'auth.token';
  private readonly refreshTokenStorageKey = 'auth.refreshToken';

  readonly authenticatedUserName = signal('');
  /** Id devuelto al autenticar (p. ej. empleado / usuario transaccional para PIC). */
  readonly userId = signal('');
  readonly token = signal('');
  readonly refreshToken = signal('');

  constructor() {
    if (typeof window === 'undefined') {
      return;
    }

    const storedUserName = localStorage.getItem(this.userNameStorageKey) ?? '';
    const storedUserId = localStorage.getItem(this.userIdStorageKey) ?? '';
    const storedToken = localStorage.getItem(this.tokenStorageKey) ?? '';
    const storedRefreshToken = localStorage.getItem(this.refreshTokenStorageKey) ?? '';

    this.authenticatedUserName.set(storedUserName);
    this.userId.set(storedUserId);
    this.token.set(storedToken);
    this.refreshToken.set(storedRefreshToken);
  }

  setAuthenticatedUserName(userName: string): void {
    const normalizedUserName = userName.trim();
    this.authenticatedUserName.set(normalizedUserName);

    if (typeof window !== 'undefined') {
      localStorage.setItem(this.userNameStorageKey, normalizedUserName);
    }
  }

  clearAuthenticatedUserName(): void {
    this.authenticatedUserName.set('');

    if (typeof window !== 'undefined') {
      localStorage.removeItem(this.userNameStorageKey);
    }
  }

  setUserId(userId: string): void {
    const normalized = userId.trim();
    this.userId.set(normalized);

    if (typeof window !== 'undefined') {
      if (normalized) {
        localStorage.setItem(this.userIdStorageKey, normalized);
      } else {
        localStorage.removeItem(this.userIdStorageKey);
      }
    }
  }

  clearUserId(): void {
    this.userId.set('');

    if (typeof window !== 'undefined') {
      localStorage.removeItem(this.userIdStorageKey);
    }
  }

  setToken(token: string): void {
    this.token.set(token);

    if (typeof window !== 'undefined') {
      localStorage.setItem(this.tokenStorageKey, token);
    }
  }

  clearToken(): void {
    this.token.set('');

    if (typeof window !== 'undefined') {
      localStorage.removeItem(this.tokenStorageKey);
    }
  }

  setRefreshToken(refreshToken: string): void {
    this.refreshToken.set(refreshToken);

    if (typeof window !== 'undefined') {
      localStorage.setItem(this.refreshTokenStorageKey, refreshToken);
    }
  }

  clearRefreshToken(): void {
    this.refreshToken.set('');

    if (typeof window !== 'undefined') {
      localStorage.removeItem(this.refreshTokenStorageKey);
    }
  }

  clearSession(): void {
    this.clearAuthenticatedUserName();
    this.clearUserId();
    this.clearToken();
    this.clearRefreshToken();
  }
}
