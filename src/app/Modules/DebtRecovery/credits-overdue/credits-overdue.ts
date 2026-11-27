import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, debounceTime } from 'rxjs';
import { Loader } from '../../../components/loader/loader';
import { OverdueCreditItem } from '../../credit/models/credit-request.type';
import { CreditService } from '../../credit/services/credit-request.service';
import { CreditsOverduePdfService } from './credits-overdue-pdf.service';
import { PaymentAgreement } from '../payment-agreement/payment-agreement';
import { PaymentAgreementList } from '../payment-agreement-list/payment-agreement-list';

@Component({
  selector: 'app-credits-overdue',
  standalone: true,
  imports: [CommonModule, FormsModule, Loader, PaymentAgreement, PaymentAgreementList],
  templateUrl: './credits-overdue.html',
  styleUrl: './credits-overdue.css',
})
export class CreditsOverdue {
  private readonly creditService = inject(CreditService);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly filtersChange$ = new Subject<void>();
  private readonly pdfService = inject(CreditsOverduePdfService);

  protected readonly items = signal<OverdueCreditItem[]>([]);
  protected readonly isLoading = signal(false);
  protected readonly errorMessage = signal('');
  protected readonly currentPage = signal(1);
  protected readonly pageSize = signal(10);
  protected readonly totalPages = signal(1);
  protected readonly totalItems = signal(0);
  protected readonly branchName = signal('');
  protected readonly caseCodeNumberInput = signal<string | number>('');
  protected readonly identificationNumberInput = signal('');
  protected readonly showDetailModal = signal(false);
  protected readonly selectedItem = signal<OverdueCreditItem | null>(null);
  protected readonly showAgreementModal = signal(false);
  protected readonly selectedAgreementItem = signal<OverdueCreditItem | null>(null);
  protected readonly showPaymentAgreementListModal = signal(false);
  protected readonly selectedPaymentAgreementListItem = signal<OverdueCreditItem | null>(null);
  protected readonly showActionsModal = signal(false);
  protected readonly selectedActionsItem = signal<OverdueCreditItem | null>(null);
  protected readonly actionsModalPosition = signal<{ top: number; left: number } | null>(null);
  private readonly actionsModalWidth = 288;
  private readonly actionsModalHeight = 216;
  protected readonly downloadingPdf = signal(false);
  protected readonly pdfError = signal('');

  constructor() {
    this.filtersChange$
      .pipe(debounceTime(400), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.currentPage.set(1);
        this.loadOverdueCredits();
      });

    this.route.queryParamMap.subscribe((params) => {
      const branchNameFromQuery = params.get('branchName') ?? params.get('branch') ?? '';
      this.branchName.set(branchNameFromQuery.trim());
      this.currentPage.set(1);
      this.loadOverdueCredits();
    });
  }

  protected setPage(page: number): void {
    if (page < 1 || page > this.totalPages() || page === this.currentPage()) return;
    this.currentPage.set(page);
    this.loadOverdueCredits();
  }

  protected applyFilters(): void {
    this.currentPage.set(1);
    this.loadOverdueCredits();
  }

  protected onCaseCodeNumberChange(value: string | number | null): void {
    this.caseCodeNumberInput.set(value ?? '');
    this.filtersChange$.next();
  }

  protected onIdentificationNumberChange(value: string | null): void {
    this.identificationNumberInput.set((value ?? '').toString());
    this.filtersChange$.next();
  }

  protected clearFilters(): void {
    this.caseCodeNumberInput.set('');
    this.identificationNumberInput.set('');
    this.currentPage.set(1);
    this.loadOverdueCredits();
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

  protected openDetailModal(item: OverdueCreditItem): void {
    this.closeActionsModal();
    this.selectedItem.set(item);
    this.showDetailModal.set(true);
  }

  protected closeDetailModal(): void {
    this.showDetailModal.set(false);
    this.selectedItem.set(null);
  }

  protected openAgreementModal(item: OverdueCreditItem): void {
    this.closeActionsModal();
    this.selectedAgreementItem.set(item);
    this.showAgreementModal.set(true);
  }

  protected closeAgreementModal(): void {
    this.showAgreementModal.set(false);
    this.selectedAgreementItem.set(null);
  }

  protected openPaymentAgreementListModal(item: OverdueCreditItem): void {
    this.closeActionsModal();
    this.selectedPaymentAgreementListItem.set(item);
    this.showPaymentAgreementListModal.set(true);
  }

  protected closePaymentAgreementListModal(): void {
    this.showPaymentAgreementListModal.set(false);
    this.selectedPaymentAgreementListItem.set(null);
  }

  protected openActionsModal(item: OverdueCreditItem, event?: MouseEvent): void {
    this.selectedActionsItem.set(item);
    this.actionsModalPosition.set(this.calculateActionsModalPosition(event));
    this.showActionsModal.set(true);
  }

  protected closeActionsModal(): void {
    this.showActionsModal.set(false);
    this.selectedActionsItem.set(null);
    this.actionsModalPosition.set(null);
  }

  private calculateActionsModalPosition(event?: MouseEvent): { top: number; left: number } {
    const target = event?.currentTarget as HTMLElement | null;

    if (!target) {
      return { top: 120, left: 120 };
    }

    const rect = target.getBoundingClientRect();
    const gap = 8;
    const width = this.actionsModalWidth;
    const height = this.actionsModalHeight;

    const left = Math.min(
      Math.max(gap, window.innerWidth - width - gap),
      Math.max(gap, rect.right - width)
    );

    const top = rect.bottom + height + gap > window.innerHeight
      ? Math.max(gap, rect.top - height - gap)
      : rect.bottom + gap;

    return { top, left };
  }

  protected async downloadPdf(): Promise<void> {
    if (this.downloadingPdf() || this.items().length === 0) return;
    this.downloadingPdf.set(true);
    this.pdfError.set('');
    try {
      await this.pdfService.downloadReport(this.items(), this.branchName());
    } catch {
      this.pdfError.set('No fue posible generar el PDF del monitor de mora.');
    } finally {
      this.downloadingPdf.set(false);
    }
  }

  private loadOverdueCredits(): void {
    this.isLoading.set(true);
    this.errorMessage.set('');

    this.creditService
      .getOverdueCredits({
        pageNumber: this.currentPage(),
        pageSize: this.pageSize(),
        branchName: this.branchName(),
        caseCodeNumber: this.parseCaseCodeNumber(),
        identificationNumber: this.identificationNumberInput(),
      })
      .subscribe({
        next: (response) => {
          this.items.set(response.items ?? []);
          this.totalItems.set(response.totalCount ?? 0);
          this.totalPages.set(Math.max(response.totalPages ?? 1, 1));
          this.currentPage.set(response.currentPage ?? 1);
          this.isLoading.set(false);
        },
        error: () => {
          this.items.set([]);
          this.totalItems.set(0);
          this.totalPages.set(1);
          this.isLoading.set(false);
          this.errorMessage.set('No se pudo cargar el monitor de mora.');
        },
      });
  }

  private parseCaseCodeNumber(): number | undefined {
    const raw = String(this.caseCodeNumberInput() ?? '').trim();
    if (!raw) return undefined;

    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return undefined;

    return Math.trunc(parsed);
  }
}
