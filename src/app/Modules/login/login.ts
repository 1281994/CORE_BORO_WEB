import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { ApiResponse, AuthService, LoginSuccessData } from './Services/auth.service';
import { AppFooter } from '../../Shared/footer/footer';
import { Loader } from '../../components/loader/loader';

type LoginStep = 'username' | 'password';
type ValidationErrorResponse = {
  errors?: Record<string, string[]>;
};

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [Loader, AppFooter],
  templateUrl: './login.html',
  styleUrl: './login.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Login {
  private readonly ipLookupUrl = 'https://api.ipify.org?format=json';
  private readonly ipLookupTimeoutMs = 1500;
  private readonly incorrectPasswordPattern = /incorrect password,\s*please try again\.\s*attempt\s*(\d+)\s*of\s*(\d+)\.?/i;
  private readonly accountLockedPattern = /your account is temporarily locked due to multiple failed login attempts\.\s*please try again after\s*(\d+)\s*minutes\.?/i;
  private readonly userNotFoundPattern = /User not found or inactive/i;
  private readonly networkErrorMessage = 'No se pudo establecer conexión con el servidor. Verifica tu red o intenta más tarde.';
  private readonly serverErrorMessage = 'Estamos presentando inconvenientes. Intenta de nuevo en unos minutos.';
  protected readonly isLoading = signal(false);
  private readonly router = inject(Router);
  protected readonly loginStep = signal<LoginStep>('username');
  protected readonly username = signal('');
  protected readonly password = signal('');
  protected readonly showPassword = signal(false);
  protected readonly loginErrorMessage = signal('');
  protected readonly hasLoginError = computed(() => this.loginErrorMessage().length > 0);
  private readonly authService = inject(AuthService);
  protected datos: ApiResponse<unknown>['data'] | null = null;

  protected onUsernameInput(usernameValue: string): void {
    this.username.set(usernameValue);

    if (this.hasLoginError()) {
      this.loginErrorMessage.set('');
    }
  }

  protected onPasswordInput(passwordValue: string): void {
    this.password.set(passwordValue);

    if (this.hasLoginError()) {
      this.loginErrorMessage.set('');
    }
  }

  protected goToPasswordStep(usernameValue: string): void {
    const normalizedUsername = usernameValue.trim();

    if (normalizedUsername.length > 0) {
      this.username.set(normalizedUsername);
    }

    this.loginErrorMessage.set('');
    this.loginStep.set('password');
    this.password.set('');
    this.showPassword.set(false);
  }

  protected togglePasswordVisibility(): void {
    this.showPassword.update((isVisible) => !isVisible);
  }
  protected openRecoveryUrl(): void {
    window.open('https://example.com/recover-password', '_blank');
  }

  protected async goToHome(): Promise<void> {
    await this.router.navigate(['/home']);
  }
  protected goToLogin(): void {
    this.router.navigate(['/login']).then(r => {
        if (!r) {
          console.error('Error navigating to login page');
        }
    });
  }

  protected findUser(userNameToFind: string): void {
    const normalizedUsername = userNameToFind.trim();

    if (normalizedUsername.length === 0) {
      return;
    }

    this.username.set(normalizedUsername);
    this.loginErrorMessage.set('');
    this.isLoading.set(true);
    this.authService.findUser(normalizedUsername).subscribe({
      next: (response) => {
        this.datos = response.body?.data ?? null;
        //console.log('Datos recibidos:', this.datos);
        this.isLoading.set(false);
        if (response.status === 200 && response.body?.success) {
          this.goToPasswordStep(normalizedUsername);
          return;
        }
        this.loginErrorMessage.set('No existe una cuenta asociada al usuario');
      },
      error: (error: HttpErrorResponse) => {
        //console.error('Error al obtener datos:', error);
        this.isLoading.set(false);
        this.loginErrorMessage.set(this.resolveHttpErrorMessage(error, 'Error al verificar el usuario. Por favor, intenta nuevamente.'));
      }
    });
  }
  // Login method to authenticate the user
  protected async login(password: string): Promise<void> {
    const currentUsername = this.username();
    const normalizedPassword = password.trim();

    if (normalizedPassword.length === 0) {
      this.loginErrorMessage.set('Por favor, ingresa tu contraseña.');
      return;
    }

    this.password.set(password);
    this.loginErrorMessage.set('');
    this.isLoading.set(true);
    const ipAddress = await this.resolveClientIpAddress();

    this.authService.authenticate(currentUsername, normalizedPassword, ipAddress).subscribe({
      next: (response) => {
        this.isLoading.set(false);
        if (response.status === 200 && response.body?.success) {
          // Authentication successful, navigate to home
          const loginData: LoginSuccessData = response.body.data;
          this.datos = loginData;
         // console.log('Datos recibidos:', this.datos);
          this.authService.setAuthenticatedUserName(loginData.userName || currentUsername);
          this.goToHome();
          return;
        }

        const backendMessage = response.body?.message?.trim() ?? '';
        this.loginErrorMessage.set(this.mapAuthBackendMessage(backendMessage) || backendMessage || 'Error al autenticar usuario.');
      },
      error: (error: HttpErrorResponse) => {
        //console.error('Error during authentication:', error);
        this.isLoading.set(false);

        if (error.status === 400) {
          const backendMessage = this.extractBackendMessage(error);
          if (backendMessage) {
            this.loginErrorMessage.set(this.mapAuthBackendMessage(backendMessage));
            return;
          }

          const validationError = error.error as ValidationErrorResponse | null;
          const userNameError = validationError?.errors?.['UserName']?.[0];
          const passwordError = validationError?.errors?.['Password']?.[0];

          this.loginErrorMessage.set(userNameError || passwordError || 'Error de validación. Verifica tus datos e intenta nuevamente.');
          return;
        }

        this.loginErrorMessage.set(this.resolveHttpErrorMessage(error, 'Error al autenticar usuario.'));
      }
    });
  }

  // Logout the user and navigate back to login page
  protected logout(userName: string): void {
    this.authService.deauthenticate(userName).subscribe({
      next: (response) => {
        if (response.status === 200 && response.body?.success) {
          this.resetLoginState();
          // go to login page after successful logout
          this.goToLogin();
          return;
        }

        this.loginErrorMessage.set(response.body?.message || 'No fue posible cerrar sesión en este momento.');
      },
      error: (error: HttpErrorResponse) => {
        //console.error('Error during logout:', error);
        // Even if logout fails, reset the login state to ensure the user is logged out on the client side
        this.resetLoginState();
      }
    });
  }

  private resetLoginState(): void {
    this.authService.clearAuthenticatedUserName();
    this.username.set('');
    this.password.set('');
    this.loginStep.set('username');
    this.showPassword.set(false);
    this.loginErrorMessage.set('');
    this.goToLogin();
  }

  private resolveHttpErrorMessage(error: HttpErrorResponse, fallbackMessage: string): string {
    if (error.status === 0) {
      return this.networkErrorMessage;
    }

    if (error.status === 500) {
      return this.serverErrorMessage;
    }
    if (error.status === 400) {
      const backendMessage = this.extractBackendMessage(error);
      if (backendMessage) {
        if (this.userNotFoundPattern.test(backendMessage)) {
          return 'No existe una cuenta asociada al usuario.';
        }
        return this.mapAuthBackendMessage(backendMessage);
      }
    }

    const backendMessage = this.extractBackendMessage(error);
    if (backendMessage) {
      return this.mapAuthBackendMessage(backendMessage);
    }

    return fallbackMessage;
  }

  private extractBackendMessage(error: HttpErrorResponse): string {
    if (typeof error.error === 'string' && error.error.trim().length > 0) {
      return error.error.trim();
    }

    const apiError = error.error as { message?: string; detail?: string; error?: string } | null;
    if (typeof apiError?.message === 'string' && apiError.message.trim().length > 0) {
      return apiError.message.trim();
    }

    if (typeof apiError?.detail === 'string' && apiError.detail.trim().length > 0) {
      return apiError.detail.trim();
    }

    if (typeof apiError?.error === 'string' && apiError.error.trim().length > 0) {
      return apiError.error.trim();
    }

    return '';
  }

  private mapAuthBackendMessage(rawMessage: string): string {
    const normalizedMessage = rawMessage.trim();

    const incorrectPasswordMatch = normalizedMessage.match(this.incorrectPasswordPattern);
    if (incorrectPasswordMatch) {
      const attempt = Number(incorrectPasswordMatch[1]);
      const totalAttempts = Number(incorrectPasswordMatch[2]);

      if (Number.isFinite(attempt) && Number.isFinite(totalAttempts) && totalAttempts > 0) {
        const remainingAttempts = Math.max(totalAttempts - attempt, 0);
        return `Contraseña incorrecta. Intento ${attempt} de ${totalAttempts}. Te quedan ${remainingAttempts} intento${remainingAttempts === 1 ? '' : 's'}.`;
      }

      return 'Contraseña incorrecta. Inténtalo nuevamente.';
    }

    const accountLockedMatch = normalizedMessage.match(this.accountLockedPattern);
    if (accountLockedMatch) {
      const minutes = Number(accountLockedMatch[1]);
      if (Number.isFinite(minutes) && minutes > 0) {
        return `Tu cuenta está bloqueada temporalmente por múltiples intentos fallidos. Intenta nuevamente en ${minutes} minutos.`;
      }

      return 'Tu cuenta está bloqueada temporalmente por múltiples intentos fallidos. Intenta nuevamente más tarde.';
    }

    return normalizedMessage;
  }

  private async resolveClientIpAddress(): Promise<string> {
    if (typeof window === 'undefined') {
      return '';
    }

    const abortController = new AbortController();
    const timeoutId = window.setTimeout(() => abortController.abort(), this.ipLookupTimeoutMs);

    try {
      const response = await fetch(this.ipLookupUrl, {
        method: 'GET',
        signal: abortController.signal,
      });

      if (!response.ok) {
        return '';
      }

      const data = (await response.json()) as { ip?: unknown };
      if (typeof data.ip === 'string' && data.ip.trim().length > 0) {
        return data.ip.trim();
      }

      return '';
    } catch {
      return '';
    } finally {
      window.clearTimeout(timeoutId);
    }
  }

}
