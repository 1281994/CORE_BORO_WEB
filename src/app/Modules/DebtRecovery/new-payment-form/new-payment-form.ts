import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

export interface NewPaymentFormSubmitPayload {
  applicationId: number;
  quotaNumber: number;
  paidAmount: number;
}

@Component({
  selector: 'app-new-payment-form',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './new-payment-form.html',
  styleUrl: './new-payment-form.css',
})
export class NewPaymentForm {
  @Input() applicationId: number | null = null;
  @Input() quotaOptions: number[] = [];
  @Input() submitting = false;
  @Output() registerPayment = new EventEmitter<NewPaymentFormSubmitPayload>();

  protected readonly selectedQuota = signal<number | null>(null);
  protected readonly paidAmount = signal<number | null>(null);
  protected readonly errorMessage = signal('');
  protected readonly isFormValid = computed(() => {
    const quota = this.selectedQuota();
    const amount = this.paidAmount();
    return quota !== null && amount !== null && amount > 0 && !this.submitting;
  });

  protected onSubmit(): void {
    if (!this.applicationId) {
      this.errorMessage.set('No se encontró el número de solicitud.');
      return;
    }

    const quota = this.selectedQuota();
    const amount = this.paidAmount();

    if (quota === null || amount === null || amount <= 0) {
      this.errorMessage.set('Completa la cuota y un monto mayor a 0.');
      return;
    }

    this.errorMessage.set('');
    this.registerPayment.emit({
      applicationId: this.applicationId,
      quotaNumber: quota,
      paidAmount: amount,
    });
  }

  protected onQuotaChange(value: number | string | null): void {
    if (value === null || value === '') {
      this.selectedQuota.set(null);
      return;
    }

    this.selectedQuota.set(Number(value));
  }

  protected onAmountChange(value: number | string | null): void {
    if (value === null || value === '') {
      this.paidAmount.set(null);
      return;
    }

    this.paidAmount.set(Number(value));
  }
}
