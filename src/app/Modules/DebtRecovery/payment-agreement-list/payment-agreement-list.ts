import { Component, effect, inject, input, signal } from '@angular/core';
import { CreditService } from '../../credit/services/credit-request.service';
import { OverdueCreditItem, PaymentAgreementListItem } from '../../credit/models/credit-request.type';
import { PaymentAgreementPdfData, PaymentAgreementPdfService } from '../payment-agreement/payment-agreement-pdf.service';

@Component({
  selector: 'app-payment-agreement-list',
  imports: [],
  templateUrl: './payment-agreement-list.html',
  styleUrl: './payment-agreement-list.css',
})
export class PaymentAgreementList {
  private readonly creditService = inject(CreditService);
  private readonly agreementPdfService = inject(PaymentAgreementPdfService);

  readonly creditItem = input<OverdueCreditItem | null>(null);

  protected readonly agreements = signal<PaymentAgreementListItem[]>([]);
  protected readonly isLoading = signal(false);
  protected readonly errorMessage = signal('');
  protected readonly downloadingAgreementId = signal<number | null>(null);

  constructor() {
    effect((onCleanup) => {
      const item = this.creditItem();
      const applicationId = item?.applicationId;

      this.agreements.set([]);
      this.errorMessage.set('');

      if (!applicationId) {
        this.isLoading.set(false);
        return;
      }

      this.isLoading.set(true);

      const subscription = this.creditService.getPaymentAgreements(applicationId).subscribe({
        next: (response) => {
          this.agreements.set(response ?? []);
          this.isLoading.set(false);
        },
        error: () => {
          this.agreements.set([]);
          this.isLoading.set(false);
          this.errorMessage.set('No se pudo cargar la lista de acuerdos de pago.');
        },
      });

      onCleanup(() => subscription.unsubscribe());
    });
  }

  protected formatDate(value: string | null | undefined): string {
    if (!value) return '-';

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;

    return new Intl.DateTimeFormat('es-NI', {
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(date);
  }

  protected formatMoney(value: number | null | undefined): string {
    if (value === null || value === undefined) return '-';

    return new Intl.NumberFormat('es-NI', {
      style: 'currency',
      currency: 'NIO',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  }

  protected getStatusClass(status: string | null | undefined): string {
    if (!status) return 'bg-gray-100 text-gray-700';

    const normalized = status.toLowerCase();

    if (normalized.includes('activo') || normalized.includes('vigente') || normalized.includes('aprob')) {
      return 'bg-emerald-100 text-emerald-700';
    }

    if (normalized.includes('final') || normalized.includes('cerr')) {
      return 'bg-slate-200 text-slate-700';
    }

    if (normalized.includes('pend')) {
      return 'bg-amber-100 text-amber-700';
    }

    if (normalized.includes('anul') || normalized.includes('rech')) {
      return 'bg-red-100 text-red-700';
    }

    return 'bg-blue-100 text-blue-700';
  }

  protected async downloadAgreementPdf(agreement: PaymentAgreementListItem): Promise<void> {
    if (this.downloadingAgreementId() !== null) {
      return;
    }

    const item = this.creditItem();
    if (!item) {
      return;
    }

    this.downloadingAgreementId.set(agreement.paymentAgreementId);

    try {
      const pdfData: PaymentAgreementPdfData = {
        agreementCode: agreement.agreementCode,
        caseCode: item.caseCode,
        customerName: item.customerName,
        branchName: item.branchName,
        totalAgreedAmount: agreement.totalAgreedAmount,
        totalInstallments: agreement.totalInstallments,
        installmentAmount: agreement.installmentAmount,
        paymentFrequency: agreement.paymentFrequency,
        startDate: new Date(agreement.startDate),
        responsibleName: agreement.employeeName,
      };

      await this.agreementPdfService.downloadPaymentAgreement(pdfData);
    } finally {
      this.downloadingAgreementId.set(null);
    }
  }
}
