import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-credit-payment-record',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './credit-payment-record.html',
  styleUrl: './credit-payment-record.css',
})
export class CreditPaymentRecord {
  protected form = {
    caseCode: 'CASO-000123',
    installmentNumber: 4,
    paidAmount: 1850.0,
    paymentDate: '2026-05-21',
  };
}
