import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { BreadcrumbItem, Breadcrumbs } from '../../../../Shared/breadcrumbs/breadcrumbs';
import { CreditRequestItem, CreditRequestFilters, CreditStateResponse, PaginatedCreditRequestResponse, PaymentPlan } from '../../models/credit-request.type';
import { CreditService } from '../../services/credit-request.service';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Loader } from '../../../../components/loader/loader';
import { CreditRequestPdfService } from '../../services/credit-request-pdf.service';
import { PaymentPlanPdfService } from '../../services/payment-plan-pdf.service';
import { CreditStatus } from '../../../DebtRecovery/CreditStatus/Page/credit-status';
import { CreditPaymentRecord } from '../../../DebtRecovery/credit-payment-record/credit-payment-record';
import { CreditDebitNoteForm } from '../../../DebtRecovery/credit-debit-note-form/credit-debit-note-form';
import { PicCustomerItem } from '../../../pic/Models/pic.types';
import { CreditRequestFormComponent } from "../form/form";
import { CustomerSelector } from "../../components/customer-selector/customer-selector";

@Component({
  selector: 'app-credit-list',
  imports: [CommonModule, FormsModule, Breadcrumbs, Loader, CreditRequestFormComponent, CustomerSelector,CreditStatus, CreditPaymentRecord, CreditDebitNoteForm],
  templateUrl: './list.html',
  styleUrl: './list.css',
})
export class List {
  private readonly creditService = inject(CreditService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly isLoading = signal(false);
  protected readonly errorMessage = signal('');

  protected readonly items = signal<CreditRequestItem[]>([]);
  protected readonly totalItems = signal(0);
  protected readonly totalPages = signal(1);
  protected readonly currentPage = signal(1);
  protected readonly pageSize = signal(10);

  protected readonly showPlanModal = signal(false);
  protected readonly selectedPlan = signal<PaymentPlan | null>(null);
  protected readonly openedActionsMenuId = signal<number | null>(null);
  protected readonly selectedCreditStatusItem = signal<CreditRequestItem | null>(null);
  protected readonly showCreditStatusDialog = signal(false);
  protected readonly creditState = signal<CreditStateResponse | null>(null);
  protected readonly isCreditStateLoading = signal(false);
  protected readonly creditStateError = signal('');
  protected readonly selectedPaymentRecordItem = signal<CreditRequestItem | null>(null);
  protected readonly showPaymentRecordDialog = signal(false);
  protected readonly selectedCreditDebitNoteItem = signal<CreditRequestItem | null>(null);
  protected readonly showCreditDebitNoteDialog = signal(false);
  protected readonly actionsMenuPosition = signal<{ top: number; left: number; placement: 'below' | 'above' } | null>(null);

  // -------------------------
  // FILTERS
  // -------------------------
  protected filters: CreditRequestFilters = {
    pageNumber: 1,
    pageSize: 10,
    status: '',
    startDate: '',
    endDate: '',
  };

  protected readonly rangeStart = computed(() => {
    if (this.totalItems() === 0) return 0;
    return (this.currentPage() - 1) * this.pageSize() + 1;
  });

  protected readonly rangeEnd = computed(() => {
    return Math.min(this.currentPage() * this.pageSize(), this.totalItems());
  });

  protected readonly breadcrumbItems = computed<BreadcrumbItem[]>(() => [
    { label: 'Inicio', href: '/home' },
    { label: 'Créditos' },
    { label: 'Solicitudes' },
  ]);

  protected readonly totalInterest = computed(() => {
    const details = this.selectedPlan()?.details ?? [];
    return details.reduce((acc, item) => acc + item.interestAmount, 0);
  });

  protected readonly totalPrincipal = computed(() => {
    const details = this.selectedPlan()?.details ?? [];
    return details.reduce((acc, item) => acc + item.mainAmount, 0);
  });

  protected readonly totalPayment = computed(() => {
    const details = this.selectedPlan()?.details ?? [];
    return details.reduce(
      (acc, item) => acc + item.mainAmount + item.interestAmount,
      0
    );
  });

  protected readonly planWithBalance = computed(() => {
    const plan = this.selectedPlan();
    if (!plan) return [];

    let balance = this.totalPrincipal();

    return plan.details.map((d) => {
      const total = d.mainAmount + d.interestAmount;

      balance = +(balance - d.mainAmount).toFixed(2);

      return {
        ...d,
        total,
        balance: balance < 0 ? 0 : balance
      };
    });
  });

  protected readonly pdfService = inject(CreditRequestPdfService);
  protected readonly downloadingPdfId = signal<number | null>(null);
  protected readonly pdfError = signal('');

  protected readonly paymentPlanPdfService = inject(PaymentPlanPdfService);
  protected readonly downloadingPlanPdfId = signal<number | null>(null);
  protected readonly planPdfError = signal('');

  protected readonly showCustomerSelector = signal(false);
  protected readonly selectedCustomerForRequest = signal<PicCustomerItem | null>(null);
  protected readonly showCreditForm = signal(false);

  protected readonly creditRequestStep = signal<'solicitud' | 'cargos' | 'garantias'>('solicitud');

  constructor() {
    this.loadData();
  }

  // -------------------------
  // API
  // -------------------------
  protected loadData(): void {
    this.isLoading.set(true);
    this.errorMessage.set('');

    const payload: CreditRequestFilters = {
      ...this.filters,
      pageNumber: this.currentPage(),
      pageSize: this.pageSize(),
    };

    this.creditService.getCreditRequests(payload).subscribe({
      next: (response: PaginatedCreditRequestResponse) => {
        this.items.set(response.creditRequests ?? []);
        this.totalItems.set(response.totalCount ?? 0);
        this.totalPages.set(Math.max(response.totalPages ?? 1, 1));

        this.currentPage.set(response.currentPage ?? this.currentPage());

        if (response.pageSize) {
          this.pageSize.set(response.pageSize);
        }

        this.isLoading.set(false);
      },
      error: (error: HttpErrorResponse) => {
        this.items.set([]);
        this.totalItems.set(0);
        this.totalPages.set(1);
        this.isLoading.set(false);

        this.errorMessage.set(
          error.status === 0
            ? 'No se pudo conectar con el servidor.'
            : 'Error al cargar solicitudes.'
        );
      },
    });
  }

  // -------------------------
  // FILTER ACTIONS
  // -------------------------
  protected applyFilters(): void {
    this.currentPage.set(1);
    this.loadData();
  }

  protected resetFilters(): void {
    this.filters = {
      pageNumber: 1,
      pageSize: 10,
      status: '',
      startDate: '',
      endDate: '',
    };

    this.currentPage.set(1);
    this.loadData();
  }

  // -------------------------
  // PAGINATION
  // -------------------------
  protected setPage(page: number): void {
    if (this.isLoading()) return;
    if (page < 1 || page > this.totalPages()) return;

    this.currentPage.set(page);
    this.loadData();
  }

  protected setPageSize(size: number): void {
    this.pageSize.set(Number(size));
    this.currentPage.set(1);
    this.loadData();
  }

  // -------------------------
  // HELPERS
  // -------------------------
  protected formatDate(value: string | null): string {
    if (!value) return '-';

    const date = new Date(value);
    if (isNaN(date.getTime())) return value;

    return new Intl.DateTimeFormat('es-NI', {
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(date);
  }

  protected formatMoney(value: number | null): string {
    if (value === null || value === undefined) return '-';

    return new Intl.NumberFormat('es-NI', {
      style: 'currency',
      currency: 'NIO',
    }).format(value);
  }

  protected getStatusClass(status: string | null): string {
    if (!status) return 'bg-gray-200 text-gray-700';

    const s = status.toLowerCase();

    if (s.includes('pendiente')) return 'bg-amber-100 text-amber-700';
    if (s.includes('aprobado')) return 'bg-green-100 text-green-700';
    if (s.includes('rechazado')) return 'bg-red-100 text-red-700';

    return 'bg-gray-100 text-gray-700';
  }

  protected openPaymentPlan(item: CreditRequestItem): void {
    if (!item.paymentPlan) return;

    this.selectedPlan.set(item.paymentPlan);
    this.showPlanModal.set(true);
  }

  protected closePaymentPlan(): void {
    this.showPlanModal.set(false);
    this.selectedPlan.set(null);
  }

  protected toggleActionsMenu(item: CreditRequestItem, event?: MouseEvent): void {
    const currentId = this.openedActionsMenuId();

    if (currentId === item.creditRequestId) {
      this.closeActionsMenu();
      return;
    }

    this.openedActionsMenuId.set(item.creditRequestId);

    const target = event?.currentTarget as HTMLElement | null;
    if (!target) {
      this.actionsMenuPosition.set({ top: 0, left: 0, placement: 'below' });
      return;
    }

    const rect = target.getBoundingClientRect();
    const estimatedMenuHeight = item.paymentPlan ? 262 : 216;
    const estimatedMenuWidth = 224;
    const gap = 8;
    const shouldOpenAbove = rect.bottom + estimatedMenuHeight + gap > window.innerHeight && rect.top > estimatedMenuHeight + gap;

    this.actionsMenuPosition.set({
      top: shouldOpenAbove ? Math.max(8, rect.top - estimatedMenuHeight - gap) : rect.bottom + gap,
      left: Math.min(window.innerWidth - estimatedMenuWidth - 8, Math.max(8, rect.right - estimatedMenuWidth)),
      placement: shouldOpenAbove ? 'above' : 'below',
    });
  }

  protected closeActionsMenu(): void {
    this.openedActionsMenuId.set(null);
    this.actionsMenuPosition.set(null);
  }

  protected openCreditStatusDialog(item: CreditRequestItem): void {
    const applicationId = (item as CreditRequestItem & { applicationId?: number }).applicationId ?? item.creditRequestId;

    this.selectedCreditStatusItem.set(item);
    this.creditState.set(null);
    this.creditStateError.set('');
    this.isCreditStateLoading.set(true);
    this.closeActionsMenu();
    this.showCreditStatusDialog.set(true);

    this.creditService.getCreditState(applicationId).subscribe({
      next: (response) => {
        this.creditState.set(response);
        this.isCreditStateLoading.set(false);
      },
      error: (error: HttpErrorResponse) => {
        this.creditState.set(null);
        this.isCreditStateLoading.set(false);
        this.creditStateError.set(
          error.status === 0
            ? 'No se pudo conectar con el servidor.'
            : 'Error al cargar el estado de cuenta.'
        );
      },
    });
  }

  protected closeCreditStatusDialog(): void {
    this.showCreditStatusDialog.set(false);
    this.creditState.set(null);
    this.creditStateError.set('');
    this.isCreditStateLoading.set(false);
  }

  protected openPaymentHistoryDialog(item: CreditRequestItem): void {
    const applicationId = (item as CreditRequestItem & { applicationId?: number }).applicationId ?? item.creditRequestId;
    const branch = this.route.snapshot.queryParamMap.get('branch');
    this.closeActionsMenu();
    void this.router.navigate(['/payment-history', applicationId], {
      queryParams: {
        caseCode: item.caseCode,
        ...(branch ? { branch } : {}),
      },
    });
  }

  protected openPaymentRecordDialog(item: CreditRequestItem): void {
    this.selectedPaymentRecordItem.set(item);
    this.closeActionsMenu();
    this.showPaymentRecordDialog.set(true);
  }

  protected openCreditDebitNoteDialog(item: CreditRequestItem): void {
    this.selectedCreditDebitNoteItem.set(item);
    this.closeActionsMenu();
    this.showCreditDebitNoteDialog.set(true);
  }

  protected closePaymentRecordDialog(): void {
    this.showPaymentRecordDialog.set(false);
  }

  protected closeCreditDebitNoteDialog(): void {
    this.showCreditDebitNoteDialog.set(false);
    this.selectedCreditDebitNoteItem.set(null);
  }

  protected async downloadCreditRequestPdf(item: CreditRequestItem): Promise<void> {
    if (this.downloadingPdfId() !== null) return;

    this.pdfError.set('');
    this.downloadingPdfId.set(item.creditRequestId);

    try {
      await this.pdfService.downloadCreditRequest(item);
    } catch {
      this.pdfError.set('No fue posible generar el PDF de la solicitud.');
    } finally {
      this.downloadingPdfId.set(null);
    }
  }

  protected async downloadPaymentPlanPdf(item: CreditRequestItem): Promise<void> {
    if (this.downloadingPlanPdfId() !== null) return;

    this.planPdfError.set('');
    this.downloadingPlanPdfId.set(item.creditRequestId);

    try {
      await this.paymentPlanPdfService.downloadPaymentPlan(item);
    } catch {
      this.planPdfError.set('No fue posible generar el PDF del plan de pago.');
    } finally {
      this.downloadingPlanPdfId.set(null);
    }
  }

  protected openCustomerSelector(): void {
    this.showCustomerSelector.set(true);
  }

  protected closeCustomerSelector(): void {
    this.showCustomerSelector.set(false);
  }

  protected onCustomerSelected(customer: PicCustomerItem): void {
    this.selectedCustomerForRequest.set(customer);
    this.showCustomerSelector.set(false);
    this.showCreditForm.set(true);
    this.creditRequestStep.set('solicitud');
  }

  protected closeCreditForm(): void {
    this.showCreditForm.set(false);
    this.selectedCustomerForRequest.set(null);
    this.loadData();
  }

  protected onCreditSaved(): void {
    this.closeCreditForm();
    this.loadData();
  }

  protected handleCreditRequestStepChange(step: 'solicitud' | 'cargos' | 'garantias'): void {
    this.creditRequestStep.set(step);
  }

  protected formatIdentityCard(value: string | null): string {
    if (!value) return '-';
    if (value.length === 14) {
      return `${value.substring(0, 3)}-${value.substring(3, 9)}-${value.substring(9, 13)}${value.substring(13)}`;
    }
    return value;
  }
}
