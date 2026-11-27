import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { IgxDatePickerModule } from 'igniteui-angular';
import { OverdueCreditItem, PaymentAgreementResponseData } from '../../credit/models/credit-request.type';
import { CreditService } from '../../credit/services/credit-request.service';
import { SessionService } from '../../login/Services/session.service';
import { PaymentAgreementPdfData, PaymentAgreementPdfService } from './payment-agreement-pdf.service';

@Component({
  selector: 'app-payment-agreement',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, IgxDatePickerModule],
  templateUrl: './payment-agreement.html',
  styleUrl: './payment-agreement.css',
})
export class PaymentAgreement {
  private readonly formBuilder = inject(FormBuilder);
  private readonly creditService = inject(CreditService);
  private readonly sessionService = inject(SessionService);
  private readonly agreementPdfService = inject(PaymentAgreementPdfService);

  readonly creditItem = input<OverdueCreditItem | null>(null);
  readonly closed = output<void>();

  protected readonly paymentFrequencyOptions = [
    { label: 'Semanal', value: 'Semanal' },
    { label: 'Quincenal', value: 'Quincenal' },
    { label: 'Mensual', value: 'Mensual' },
    { label: 'Bimestral', value: 'Bimestral' },
  ] as const;

  protected readonly isSubmitting = signal(false);
  protected readonly errorMessage = signal('');
  protected readonly pdfErrorMessage = signal('');
  protected readonly isDownloadingPdf = signal(false);
  protected readonly successDialogMessage = signal('');
  protected readonly showSuccessDialog = signal(false);
  protected readonly generatedAgreementPdfData = signal<PaymentAgreementPdfData | null>(null);

  protected readonly agreementForm = this.formBuilder.nonNullable.group({
    startDate: this.formBuilder.nonNullable.control(new Date(), [Validators.required]),
    paymentFrequency: this.formBuilder.nonNullable.control('', [Validators.required]),
    totalAgreedAmount: this.formBuilder.nonNullable.control(0, [Validators.required, Validators.min(0.01)]),
    totalInstallments: this.formBuilder.nonNullable.control(1, [Validators.required, Validators.min(1)]),
    observaciones: this.formBuilder.nonNullable.control(''),
  });

  protected readonly caseCode = computed(() => this.creditItem()?.caseCode ?? '-');
  protected readonly customerName = computed(() => this.creditItem()?.customerName ?? '-');
  protected readonly branchName = computed(() => this.creditItem()?.branchName ?? '-');
  protected readonly outstandingBalance = computed(() => this.creditItem()?.totalAmountDea ?? 0);

  constructor() {
    effect(() => {
      if (!this.creditItem()) {
        return;
      }

      this.resetForm();
    });
  }

  protected get installmentAmount(): number {
    const totalAgreedAmount = Number(this.agreementForm.controls.totalAgreedAmount.value ?? 0);
    const totalInstallments = Number(this.agreementForm.controls.totalInstallments.value ?? 0);

    if (!Number.isFinite(totalAgreedAmount) || !Number.isFinite(totalInstallments) || totalInstallments <= 0) {
      return 0;
    }

    return +(totalAgreedAmount / totalInstallments).toFixed(2);
  }

  protected submit(): void {
    const item = this.creditItem();
    if (!item) {
      this.errorMessage.set('No se encontró el crédito seleccionado.');
      return;
    }

    if (this.agreementForm.invalid) {
      this.agreementForm.markAllAsTouched();
      this.errorMessage.set('Completa los campos requeridos.');
      return;
    }

    const userId = this.resolveUserId();
    if (userId === null) {
      this.errorMessage.set('No se encontró userId en sesión. Vuelve a iniciar sesión para registrar el acuerdo.');
      return;
    }

    const raw = this.agreementForm.getRawValue();
    const amountPerInstallment = this.installmentAmount;

    this.isSubmitting.set(true);
    this.errorMessage.set('');
    this.pdfErrorMessage.set('');
    this.successDialogMessage.set('');
    this.showSuccessDialog.set(false);

    this.creditService.registerPaymentAgreement({
      applicationId: this.resolveApplicationId(item),
      userId,
      totalAgreedAmount: Number(raw.totalAgreedAmount),
      totalInstallments: Number(raw.totalInstallments),
      installmentAmount: amountPerInstallment,
      startDate: new Date(raw.startDate).toISOString(),
      paymentFrequency: raw.paymentFrequency,
      observaciones: raw.observaciones.trim() ? raw.observaciones.trim() : null,
    }).subscribe({
      next: (response) => {
        this.isSubmitting.set(false);

        if (!response?.success) {
          this.errorMessage.set(this.buildOperationMessage(response, 'No se pudo registrar el acuerdo de pago.'));
          return;
        }

        const agreementPdfData = this.buildAgreementPdfData(item, raw, response.data);
        this.generatedAgreementPdfData.set(agreementPdfData);
        this.successDialogMessage.set(this.buildOperationMessage(response, 'Acuerdo de pago registrado correctamente.'));
        this.showSuccessDialog.set(true);
        void this.downloadAgreementPdf(agreementPdfData);
      },
      error: (error: HttpErrorResponse) => {
        this.isSubmitting.set(false);
        this.errorMessage.set(this.buildOperationErrorMessage(error, 'No se pudo registrar el acuerdo de pago.'));
      },
    });
  }

  protected close(): void {
    this.generatedAgreementPdfData.set(null);
    this.pdfErrorMessage.set('');
    this.closed.emit();
  }

  protected confirmSuccessDialog(): void {
    this.showSuccessDialog.set(false);
    this.generatedAgreementPdfData.set(null);
    this.closed.emit();
  }

  protected async downloadAgreementPdf(data?: PaymentAgreementPdfData | null): Promise<void> {
    const agreementPdfData = data ?? this.generatedAgreementPdfData();
    if (!agreementPdfData || this.isDownloadingPdf()) {
      return;
    }

    this.isDownloadingPdf.set(true);
    this.pdfErrorMessage.set('');

    try {
      await this.agreementPdfService.downloadPaymentAgreement(agreementPdfData);
    } catch {
      this.pdfErrorMessage.set('No fue posible generar el PDF del acuerdo de pago.');
    } finally {
      this.isDownloadingPdf.set(false);
    }
  }

  protected resetForm(): void {
    this.agreementForm.reset({
      startDate: new Date(),
      paymentFrequency: '',
      totalAgreedAmount: 0,
      totalInstallments: 1,
      observaciones: '',
    });

    this.errorMessage.set('');
    this.pdfErrorMessage.set('');
    this.successDialogMessage.set('');
    this.showSuccessDialog.set(false);
    this.generatedAgreementPdfData.set(null);
  }

  protected trackByFrequency(_: number, item: { value: string }): string {
    return item.value;
  }

  private resolveUserId(): number | null {
    const raw = this.sessionService.userId().trim();
    if (!raw) return null;

    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed <= 0) return null;

    return Math.trunc(parsed);
  }

  private resolveApplicationId(item: OverdueCreditItem): number {
    return Number.isFinite(item.applicationId) && item.applicationId > 0 ? item.applicationId : 0;
  }

  private buildAgreementPdfData(
    item: OverdueCreditItem,
    raw: {
      startDate: Date;
      paymentFrequency: string;
      totalAgreedAmount: number;
      totalInstallments: number;
      observaciones: string;
    },
    responseData: PaymentAgreementResponseData | null
  ): PaymentAgreementPdfData {
    return {
      agreementCode: responseData?.agreementCode ?? `CAS-${item.caseCode}`,
      caseCode: item.caseCode,
      customerName: item.customerName,
      branchName: item.branchName,
      totalAgreedAmount: Number(raw.totalAgreedAmount),
      totalInstallments: Number(raw.totalInstallments),
      installmentAmount: this.installmentAmount,
      paymentFrequency: raw.paymentFrequency,
      startDate: raw.startDate,
      responsibleName: this.sessionService.authenticatedUserName().trim() || 'Responsable',
    };
  }

  private buildOperationMessage(
    response: { message?: string | null; errors?: string[] | null } | null | undefined,
    fallback: string
  ): string {
    if (!response) return fallback;

    const messages = [response.message ?? '', ...(response.errors ?? [])]
      .map((message) => message.trim())
      .filter((message) => message.length > 0);

    return messages.length ? messages.join(' ') : fallback;
  }

  private buildOperationErrorMessage(error: HttpErrorResponse, fallback: string): string {
    if (error.status === 0) {
      return 'No se pudo conectar con el servidor.';
    }

    const body = error.error as { message?: string; errors?: string[] } | null | undefined;
    return this.buildOperationMessage(body, fallback);
  }

}
