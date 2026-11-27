import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CreditStateResponse } from '../../../credit/models/credit-request.type';

@Component({
  selector: 'app-credit-status',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './credit-status.html',
  styleUrl: './credit-status.css',
})
export class CreditStatus {
  @Input() creditStatusDetail: CreditStateResponse | null = null;
  @Input() loading = false;
  @Input() errorMessage = '';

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

    const formattedDate = new Intl.DateTimeFormat('es-NI', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(date);

    return this.capitalizeInitials(formattedDate);
  }

  private parseUtcDate(value: string): Date {
    const hasTimezone = /([zZ]|[+-]\d{2}:?\d{2})$/.test(value);
    return new Date(hasTimezone ? value : `${value}Z`);
  }

  private capitalizeInitials(value: string): string {
    return value
      .split(' ')
      .map((word) => (word ? word.charAt(0).toUpperCase() + word.slice(1) : word))
      .join(' ');
  }
}
