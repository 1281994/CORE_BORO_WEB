import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError, from, BehaviorSubject, filter, take } from 'rxjs';
import { Router } from '@angular/router';
import { AuthService } from '../../Modules/login/Services/auth.service';
import { ConfirmService } from '../services/confirm.service';
import { SessionService } from '../../Modules/login/Services/session.service';

let isRefreshing = false;
let refreshTokenSubject = new BehaviorSubject<string | null>(null);

export const tokenRefreshInterceptor: HttpInterceptorFn = (req, next) => {
    const authService = inject(AuthService);
    const confirmService = inject(ConfirmService);
    const sessionService = inject(SessionService);
    const router = inject(Router);

    // No interceptar requests de autenticación
    if (req.url.includes('/Auth/Login') || req.url.includes('/Auth/Refresh')) {
        return next(req);
    }

    return next(req).pipe(
        catchError((error: HttpErrorResponse) => {
            console.log('Error interceptado:', error.status, req.url);

            if ((error.status === 401 || error.status === 403) && sessionService.refreshToken()) {
                return handle401Error(req, next, authService, confirmService, sessionService, router);
            }

            return throwError(() => error);
        })
    );
};

function handle401Error(
    req: import('@angular/common/http').HttpRequest<any>,
    next: import('@angular/common/http').HttpHandlerFn,
    authService: AuthService,
    confirmService: ConfirmService,
    sessionService: SessionService,
    router: Router
): import('rxjs').Observable<import('@angular/common/http').HttpEvent<any>> {
    if (!isRefreshing) {
        isRefreshing = true;
        refreshTokenSubject.next(null);

        // Mostrar diálogo de confirmación
        return from(
            confirmService.confirm(
                'Sesión expirada',
                'Tu sesión ha expirado. ¿Deseas renovarla?',
                'Renovar',
                'Cerrar sesión'
            )
        ).pipe(
            switchMap((confirmed) => {
                if (!confirmed) {
                    isRefreshing = false;
                    handleLogout(authService, sessionService, router);
                    return throwError(() => new Error('Usuario canceló la renovación de sesión'));
                }

                return authService.refreshToken().pipe(
                    switchMap((response) => {
                        if (response.success && response.data) {
                            isRefreshing = false;
                            refreshTokenSubject.next(response.data.token);
                            const authReq = req.clone({
                                setHeaders: {
                                    Authorization: `Bearer ${response.data.token}`,
                                },
                            });
                            return next(authReq);
                        } else {
                            isRefreshing = false;
                            handleLogout(authService, sessionService, router);
                            return throwError(() => new Error('No se pudo renovar la sesión'));
                        }
                    }),
                    catchError((refreshError) => {
                        isRefreshing = false;
                        handleLogout(authService, sessionService, router);
                        return throwError(() => refreshError);
                    })
                );
            })
        );
    } else {
        // Esperar a que termine el refresh
        return refreshTokenSubject.pipe(
            filter((token) => token !== null),
            take(1),
            switchMap((token) => {
                const authReq = req.clone({
                    setHeaders: {
                        Authorization: `Bearer ${token}`,
                    },
                });
                return next(authReq);
            })
        );
    }
}

function handleLogout(
    authService: AuthService,
    sessionService: SessionService,
    router: Router
): void {
    const userName = sessionService.authenticatedUserName();

    if (userName) {
        authService.deauthenticate(userName).subscribe({
            next: () => {
                router.navigate(['/login']);
            },
            error: () => {
                router.navigate(['/login']);
            },
        });
    } else {
        router.navigate(['/login']);
    }
}