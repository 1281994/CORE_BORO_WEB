import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CancellationReasonItem, OperationResponse, PaymentHistoryItem, PaymentHistoryResponse } from '../../credit/models/credit-request.type';
import { CreditService } from '../../credit/services/credit-request.service';
import { BreadcrumbItem, Breadcrumbs } from '../../../Shared/breadcrumbs/breadcrumbs';
import { NavigationStateService } from '../../../core/services/navigation-state.service';
import { NewPaymentForm, NewPaymentFormSubmitPayload } from '../new-payment-form/new-payment-form';
import { SessionService } from '../../login/Services/session.service';

@Component({
  selector: 'app-payment-history',
  standalone: true,
  imports: [CommonModule, Breadcrumbs, NewPaymentForm],
  templateUrl: './payment-history.html',
  styleUrl: './payment-history.css',
})
export class PaymentHistory {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly creditService = inject(CreditService);
  private readonly navigationState = inject(NavigationStateService);
  private readonly sessionService = inject(SessionService);

  protected readonly paymentHistory = signal<PaymentHistoryItem[]>([]);
  protected readonly totalPayments = signal(0);
  protected readonly lastResultingBalance = signal<number | null>(null);
  protected readonly pendingQuotaNumbers = signal<number[]>([]);
  protected readonly loading = signal(false);
  protected readonly errorMessage = signal('');
  protected readonly applicationId = signal<number | null>(null);
  protected readonly caseCode = signal('');
  protected readonly showNewPaymentModal = signal(false);
  protected readonly showCancelPaymentModal = signal(false);
  protected readonly pendingPaymentMessage = signal('');
  protected readonly submittingNewPayment = signal(false);
  protected readonly cancellingPaymentReceiptHistoryId = signal<number | null>(null);
  protected readonly cancellationReasons = signal<CancellationReasonItem[]>([]);
  protected readonly loadingCancellationReasons = signal(false);
  protected readonly selectedCancellationReasonId = signal<number | null>(null);
  protected readonly paymentToCancel = signal<PaymentHistoryItem | null>(null);
  protected readonly cancelPaymentMessage = signal('');

  protected readonly breadcrumbItems = computed<BreadcrumbItem[]>(() => {
    const caseCode = this.caseCode();
    return [
      { label: 'Inicio', href: '/home' },
      { label: 'Créditos' },
      { label: 'Historial de pagos' },
      ...(caseCode ? [{ label: `Caso ${caseCode}` }] : []),
    ];
  });

  protected readonly currentBalance = computed(() => this.lastResultingBalance());

  protected readonly quotaOptions = computed<number[]>(() => {
    return this.pendingQuotaNumbers();
  });

  protected readonly selectedCancellationReasonDescription = computed<string>(() => {
    const selectedReasonId = this.selectedCancellationReasonId();
    if (selectedReasonId === null) {
      return '';
    }

    return this.cancellationReasons().find((reason) => reason.reasonId === selectedReasonId)?.description ?? '';
  });

  constructor() {
    this.route.paramMap.subscribe((params) => {
      const rawId = params.get('applicationId');
      const parsedId = rawId ? Number(rawId) : NaN;

      if (!rawId || Number.isNaN(parsedId)) {
        this.applicationId.set(null);
        this.errorMessage.set('Identificador de crédito inválido.');
        this.paymentHistory.set([]);
        this.totalPayments.set(0);
        this.lastResultingBalance.set(null);
        this.pendingQuotaNumbers.set([]);
        return;
      }

      this.applicationId.set(parsedId);
      this.caseCode.set(this.route.snapshot.queryParamMap.get('caseCode') ?? '');
      this.loadPaymentHistory(parsedId);
    });
  }

  protected formatMoney(value: number | null): string {
    if (value === null || value === undefined) return '-';

    return new Intl.NumberFormat('es-NI', {
      style: 'currency',
      currency: 'NIO',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  }

  protected formatDate(value: string | null): string {
    if (!value) return '-';
    const date = this.parseUtcDate(value);
    if (isNaN(date.getTime())) return value;

    return new Intl.DateTimeFormat('es-NI', {
      dateStyle: 'short',
      timeStyle: 'short',
      timeZone: 'UTC',
    }).format(date);
  }

  private parseUtcDate(value: string): Date {
    const hasTimezone = /([zZ]|[+-]\d{2}:?\d{2})$/.test(value);
    return new Date(hasTimezone ? value : `${value}Z`);
  }

  protected goBack(): void {
    const branch = this.route.snapshot.queryParamMap.get('branch');
    this.navigationState.setModule('credit-list');
    void this.router.navigate(['/home'], {
      queryParams: {
        ...(branch ? { branch } : {}),
      },
    });
  }

  protected getReceptionChannelLabel(value: boolean | null): string {
    if (value === null || value === undefined) return '-';
    return value ? 'En campo' : 'Oficina';
  }

  protected getStatusClass(status: string): string {
    const normalized = status.toLowerCase();

    if (normalized.includes('declin') || normalized.includes('anulad') || normalized.includes('rechaz')) {
      return 'rounded-full bg-red-100 px-2 py-1 text-xs font-semibold text-red-700';
    }

    if (normalized.includes('proces') || normalized.includes('pendiente')) {
      return 'rounded-full bg-amber-100 px-2 py-1 text-xs font-semibold text-amber-700';
    }

    return 'rounded-full bg-blue-100 px-2 py-1 text-xs font-semibold text-(--color-brand-default)';
  }

  protected canCancelPayment(item: PaymentHistoryItem): boolean {
    const normalized = item.status.toLowerCase();
    return !(normalized.includes('declin') || normalized.includes('anulad') || normalized.includes('rechaz'));
  }

  protected isCancellingPayment(item: PaymentHistoryItem): boolean {
    return this.cancellingPaymentReceiptHistoryId() === item.paymentReceiptHistoryId;
  }

  protected onCancelPayment(item: PaymentHistoryItem): void {
    if (!this.canCancelPayment(item)) {
      return;
    }

    this.openCancelPaymentModal(item);
  }

  protected closeCancelPaymentModal(): void {
    if (this.cancellingPaymentReceiptHistoryId() !== null) {
      return;
    }

    this.showCancelPaymentModal.set(false);
    this.paymentToCancel.set(null);
    this.selectedCancellationReasonId.set(null);
    this.cancelPaymentMessage.set('');
  }

  protected onCancellationReasonChange(event: Event): void {
    const select = event.target as HTMLSelectElement | null;
    const rawValue = select?.value ?? '';
    const parsedReasonId = Number(rawValue);

    this.selectedCancellationReasonId.set(Number.isFinite(parsedReasonId) && parsedReasonId > 0 ? parsedReasonId : null);
    this.cancelPaymentMessage.set('');
  }

  protected submitCancelPayment(): void {
    const item = this.paymentToCancel();
    if (!item) {
      return;
    }

    const reasonId = this.selectedCancellationReasonId();
    if (reasonId === null) {
      this.cancelPaymentMessage.set('Selecciona un motivo de anulación.');
      return;
    }

    const userId = this.resolveUserId();
    if (userId === null) {
      this.cancelPaymentMessage.set('No se encontró userId en sesión. Vuelve a iniciar sesión para anular pagos.');
      return;
    }

    this.cancelPaymentMessage.set('');
    this.pendingPaymentMessage.set('');
    this.cancellingPaymentReceiptHistoryId.set(item.paymentReceiptHistoryId);

    this.creditService
      .cancelPayment({
        paymentReceiptHistoryId: item.paymentReceiptHistoryId,
        reasonId,
        userId,
      })
      .subscribe({
        next: (response) => {
          this.cancellingPaymentReceiptHistoryId.set(null);

          if (!response?.success) {
            this.cancelPaymentMessage.set(this.buildOperationMessage(response, 'No se pudo anular el pago.'));
            return;
          }

          this.pendingPaymentMessage.set(this.buildOperationMessage(response, 'Pago anulado correctamente.'));
          this.showCancelPaymentModal.set(false);
          this.paymentToCancel.set(null);
          this.selectedCancellationReasonId.set(null);
          this.cancelPaymentMessage.set('');
          const currentApplicationId = this.applicationId();
          if (currentApplicationId !== null) {
            this.loadPaymentHistory(currentApplicationId);
          }
        },
        error: (error: HttpErrorResponse) => {
          this.cancellingPaymentReceiptHistoryId.set(null);
          this.cancelPaymentMessage.set(this.buildOperationErrorMessage(error, 'No se pudo anular el pago.'));
        },
      });
  }

  protected openNewPaymentModal(): void {
    this.pendingPaymentMessage.set('');
    this.showNewPaymentModal.set(true);
  }

  protected closeNewPaymentModal(): void {
    this.showNewPaymentModal.set(false);
  }

  protected onRegisterNewPayment(payload: NewPaymentFormSubmitPayload): void {
    const userId = this.resolveUserId();
    if (userId === null) {
      this.pendingPaymentMessage.set(
        'No se encontró userId en sesión. Vuelve a iniciar sesión para registrar pagos.'
      );
      return;
    }

    this.submittingNewPayment.set(true);
    this.pendingPaymentMessage.set('');

    this.creditService
      .registerPayment({
        applicationId: payload.applicationId,
        quotaNumber: payload.quotaNumber,
        userId,
        paidAmount: payload.paidAmount,
        receptionChannel: false,
      })
      .subscribe({
        next: (response) => {
          this.submittingNewPayment.set(false);

          if (!response?.success) {
            this.pendingPaymentMessage.set(this.buildRegisterPaymentMessage(response));
            return;
          }

          this.pendingPaymentMessage.set(this.buildRegisterPaymentMessage(response, 'Pago registrado correctamente.'));
          this.showNewPaymentModal.set(false);
          this.loadPaymentHistory(payload.applicationId);
        },
        error: (error: HttpErrorResponse) => {
          this.submittingNewPayment.set(false);
          this.pendingPaymentMessage.set(this.buildRegisterPaymentErrorMessage(error));
        },
      });
  }

  private resolveUserId(): number | null {
    const raw = this.sessionService.userId().trim();
    if (!raw) return null;

    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed <= 0) return null;

    return Math.trunc(parsed);
  }

  private buildRegisterPaymentMessage(
    response: OperationResponse<unknown> | null | undefined,
    fallback = 'No se pudo registrar el pago.'
  ): string {
    if (!response) return fallback;

    const messages = [response.message, ...(response.errors ?? [])]
      .map((item) => (item ?? '').trim())
      .filter((item) => item.length > 0);

    return messages.length ? messages.join(' ') : fallback;
  }

  private buildRegisterPaymentErrorMessage(error: HttpErrorResponse): string {
    return this.buildOperationErrorMessage(error);
  }

  private buildOperationMessage(
    response: OperationResponse<unknown> | null | undefined,
    fallback = 'No se pudo procesar la operación.'
  ): string {
    return this.buildRegisterPaymentMessage(response, fallback);
  }

  private buildOperationErrorMessage(error: HttpErrorResponse, fallback?: string): string {
    if (error.status === 0) {
      return 'No se pudo conectar con el servidor.';
    }

    const body = error.error as OperationResponse<unknown> | null | undefined;
    return this.buildOperationMessage(body, fallback);
  }

  private openCancelPaymentModal(item: PaymentHistoryItem): void {
    this.showCancelPaymentModal.set(true);
    this.paymentToCancel.set(item);
    this.selectedCancellationReasonId.set(null);
    this.cancelPaymentMessage.set('');

    if (this.cancellationReasons().length > 0) {
      return;
    }

    this.loadingCancellationReasons.set(true);
    this.creditService.getCancellationReasons().subscribe({
      next: (reasons) => {
        this.loadingCancellationReasons.set(false);
        this.cancellationReasons.set(reasons ?? []);
      },
      error: (error: HttpErrorResponse) => {
        this.loadingCancellationReasons.set(false);
        this.cancellationReasons.set([]);
        this.cancelPaymentMessage.set(this.buildOperationErrorMessage(error, 'No se pudieron cargar los motivos de anulación.'));
      },
    });
  }

  private loadPaymentHistory(applicationId: number): void {
    this.loading.set(true);
    this.errorMessage.set('');
    this.paymentHistory.set([]);
    this.totalPayments.set(0);
    this.lastResultingBalance.set(null);
    this.pendingQuotaNumbers.set([]);

    this.creditService.getPaymentHistory(applicationId).subscribe({
      next: (response: PaymentHistoryResponse) => {
        this.paymentHistory.set(response?.payments ?? []);
        this.totalPayments.set(response?.totalPayments ?? 0);
        this.lastResultingBalance.set(response?.lastResultingBalance ?? null);
        this.pendingQuotaNumbers.set(response?.pendingQuotaNumbers ?? []);
        this.loading.set(false);
      },
      error: (error: HttpErrorResponse) => {
        this.paymentHistory.set([]);
        this.totalPayments.set(0);
        this.lastResultingBalance.set(null);
        this.pendingQuotaNumbers.set([]);
        this.loading.set(false);
        this.errorMessage.set(
          error.status === 0
            ? 'No se pudo conectar con el servidor.'
            : 'Error al cargar el historial de pagos.'
        );
      },
    });
  }
}
