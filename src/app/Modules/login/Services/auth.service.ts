import { HttpResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable, tap, throwError } from 'rxjs';
import { AuthenticateApi } from './authenticate.api';
import { ApiResponse, LoginSuccessData } from '../Models/auth.types';
import { DeauthenticateApi } from './deauthenticate.api';
import { FindUserApi } from './find-user.api';
import { SessionService } from './session.service';
import { RefreshTokenApi } from './refresh-token.api';
export type { ApiResponse, LoginSuccessData } from '../Models/auth.types';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly findUserApi = inject(FindUserApi);
  private readonly authenticateApi = inject(AuthenticateApi);
  private readonly deauthenticateApi = inject(DeauthenticateApi);
  private readonly sessionService = inject(SessionService);
  private readonly refreshTokenApi = inject(RefreshTokenApi);
  readonly authenticatedUserName = this.sessionService.authenticatedUserName;

  findUser(userName: string): Observable<HttpResponse<ApiResponse<unknown>>> {
    return this.findUserApi.execute(userName);
  }

  authenticate(
    userName: string,
    password: string,
    ipAddress: string
  ): Observable<HttpResponse<ApiResponse<LoginSuccessData>>> {
    return this.authenticateApi.execute(userName, password, ipAddress).pipe(
      tap((response) => {
        const body = response.body;

        if (body?.success && body.data) {
          this.sessionService.setAuthenticatedUserName(body.data.userName);
          this.sessionService.setUserId(body.data.userId ?? '');
          this.sessionService.setToken(body.data.token);
          this.sessionService.setRefreshToken(body.data.refreshToken);
        }
      })
    );
  }

  deauthenticate(userName: string): Observable<HttpResponse<ApiResponse<unknown>>> {
    return this.deauthenticateApi.execute(userName).pipe(
      tap(() => {
        this.sessionService.clearSession();
      })
    );
  }

  refreshToken(): Observable<ApiResponse<LoginSuccessData>> {
    const userName = this.sessionService.authenticatedUserName();
    const refreshToken = this.sessionService.refreshToken();

    if (!userName || !refreshToken) {
      return throwError(() => new Error('No hay sesión activa para refrescar'));
    }

    return this.refreshTokenApi.execute(userName, refreshToken).pipe(
      tap((response) => {
        if (response.success && response.data) {
          this.sessionService.setToken(response.data.token);
          this.sessionService.setRefreshToken(response.data.refreshToken);
        }
      })
    );
  }

  setAuthenticatedUserName(userName: string): void {
    this.sessionService.setAuthenticatedUserName(userName);
  }

  clearAuthenticatedUserName(): void {
    this.sessionService.clearAuthenticatedUserName();
  }
}
