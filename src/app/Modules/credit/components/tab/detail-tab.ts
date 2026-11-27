import { Component, input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CreditInboxItem } from '../../models/credit-request.type';

@Component({
  selector: 'app-detail-tab',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="space-y-6">
      <!-- Summary Cards -->
      <div class="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div class="rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <p class="text-xs uppercase tracking-wide text-slate-500">Monto Solicitado</p>
          <p class="mt-1 text-2xl font-black text-slate-800">{{ formatMoney(credit()?.amountRequested) }}</p>
        </div>
        <div class="rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <p class="text-xs uppercase tracking-wide text-slate-500">Monto Aprobado</p>
          <p class="mt-1 text-2xl font-black text-emerald-600">{{ formatMoney(credit()?.amountApproved) }}</p>
        </div>
        <div class="rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <p class="text-xs uppercase tracking-wide text-slate-500">Estado</p>
          <span class="mt-1 inline-flex rounded-full px-3 py-1 text-sm font-bold"
            [class.bg-amber-100]="credit()?.applicationStatus === 'PENDIENTE'"
            [class.text-amber-700]="credit()?.applicationStatus === 'PENDIENTE'"
            [class.bg-green-100]="credit()?.applicationStatus === 'APROBADO'"
            [class.text-green-700]="credit()?.applicationStatus === 'APROBADO'"
            [class.bg-red-100]="credit()?.applicationStatus === 'RECHAZADO'"
            [class.text-red-700]="credit()?.applicationStatus === 'RECHAZADO'">
            {{ credit()?.applicationStatus }}
          </span>
        </div>
      </div>

      <!-- Client Info -->
      <div class="rounded-2xl border border-slate-200">
        <div class="border-b border-slate-200 bg-slate-50 px-5 py-3">
          <h3 class="font-semibold text-slate-800">Información del Cliente</h3>
        </div>
        <div class="grid grid-cols-1 gap-4 p-5 md:grid-cols-3">
          <div>
            <p class="text-xs uppercase tracking-wide text-slate-500">Nombre</p>
            <p class="text-sm font-medium text-slate-800">{{ credit()?.customerName }}</p>
          </div>
          <div>
            <p class="text-xs uppercase tracking-wide text-slate-500">Identificación</p>
            <p class="text-sm font-medium text-slate-800">{{ credit()?.customerIdentification || '-' }}</p>
          </div>
          <div>
            <p class="text-xs uppercase tracking-wide text-slate-500">Email</p>
            <p class="text-sm font-medium text-slate-800">{{ credit()?.customerEmail || '-' }}</p>
          </div>
          <div>
            <p class="text-xs uppercase tracking-wide text-slate-500">Teléfono</p>
            <p class="text-sm font-medium text-slate-800">{{ credit()?.customerPhone || '-' }}</p>
          </div>
          <div class="md:col-span-2">
            <p class="text-xs uppercase tracking-wide text-slate-500">Dirección</p>
            <p class="text-sm font-medium text-slate-800">{{ credit()?.customerAddress || '-' }}</p>
          </div>
        </div>
      </div>

      <!-- Credit Info -->
      <div class="rounded-2xl border border-slate-200">
        <div class="border-b border-slate-200 bg-slate-50 px-5 py-3">
          <h3 class="font-semibold text-slate-800">Detalles del Crédito</h3>
        </div>
        <div class="grid grid-cols-1 gap-4 p-5 md:grid-cols-4">
          <div>
            <p class="text-xs uppercase tracking-wide text-slate-500">Tipo de Crédito</p>
            <p class="text-sm font-medium text-slate-800">{{ credit()?.creditTypeName || credit()?.creditType }}</p>
          </div>
          <div>
            <p class="text-xs uppercase tracking-wide text-slate-500">Tasa de Interés</p>
            <p class="text-sm font-medium text-slate-800">{{ credit()?.interestRate }}%</p>
          </div>
          <div>
            <p class="text-xs uppercase tracking-wide text-slate-500">Plazo</p>
            <p class="text-sm font-medium text-slate-800">{{ credit()?.deadline }} meses</p>
          </div>
          <div>
            <p class="text-xs uppercase tracking-wide text-slate-500">Número de Cuotas</p>
            <p class="text-sm font-medium text-slate-800">{{ credit()?.quotaNumber }}</p>
          </div>
          <div>
            <p class="text-xs uppercase tracking-wide text-slate-500">Destino</p>
            <p class="text-sm font-medium text-slate-800">{{ credit()?.purposeCredit }}</p>
          </div>
          <div class="md:col-span-2">
            <p class="text-xs uppercase tracking-wide text-slate-500">Observaciones</p>
            <p class="text-sm font-medium text-slate-800">{{ credit()?.observacion || credit()?.observation || '-' }}</p>
          </div>
        </div>
      </div>
    </div>
  `
})
export class DetailTab {
  credit = input<CreditInboxItem | null>();

  formatMoney(value: number | null | undefined): string {
    if (!value) return '-';
    return new Intl.NumberFormat('es-NI', { style: 'currency', currency: 'NIO' }).format(value);
  }
}