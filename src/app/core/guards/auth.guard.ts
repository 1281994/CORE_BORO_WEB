import { inject } from '@angular/core';
import { CanActivateFn, Router, UrlTree } from '@angular/router';
import { SessionService } from '../../Modules/login/Services/session.service';

const hasActiveSession = (sessionService: SessionService): boolean => sessionService.authenticatedUserName().trim().length > 0;

export const authGuard: CanActivateFn = (): boolean | UrlTree => {
  const sessionService = inject(SessionService);
  const router = inject(Router);

  if (hasActiveSession(sessionService)) {
    return true;
  }

  return router.createUrlTree(['/login']);
};

export const loginRedirectGuard: CanActivateFn = (): boolean | UrlTree => {
  const sessionService = inject(SessionService);
  const router = inject(Router);

  if (hasActiveSession(sessionService)) {
    return router.createUrlTree(['/home']);
  }

  return true;
};

