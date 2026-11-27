import { Component, input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CreditInboxItem } from '../../models/credit-request.type';

@Component({
    selector: 'app-expenses-tab',
    standalone: true,
    imports: [CommonModule],
    template: `
    <div class="space-y-6">
      @if (credit()?.operatingExpenses?.length) {
        <!-- Total Expenses -->
        <div class="rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <p class="text-xs uppercase tracking-wide text-slate-500">Total Gastos Operativos</p>
          <p class="mt-1 text-2xl font-black text-amber-600">{{ totalExpenses() | currency:'NIO':'symbol':'1.2-2' }}</p>
        </div>

        <!-- Expenses List -->
        <div class="space-y-3">
          @for (expense of credit()?.operatingExpenses; track expense.expenseName) {
            <div class="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 transition hover:shadow-sm">
              <div class="flex items-center gap-3">
                <div class="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100">
                  <svg class="h-5 w-5 text-amber-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8c-1.657 0-3 1.12-3 2.5S10.343 13 12 13s3 1.12 3 2.5S13.657 18 12 18m0-10V6m0 12v-2"></path>
                  </svg>
                </div>
                <div>
                  <h3 class="font-semibold text-slate-800">{{ expense.expenseName }}</h3>
                  @if (expense.expenseDescription) {
                    <p class="text-sm text-slate-500">{{ expense.expenseDescription }}</p>
                  }
                </div>
              </div>
              <div class="text-right">
                <p class="text-lg font-bold text-amber-600">{{ expense.appliedAmount | currency:'NIO':'symbol':'1.2-2' }}</p>
              </div>
            </div>
          }
        </div>

        <!-- Impact on credit -->
        <div class="rounded-2xl border border-blue-200 bg-blue-50 p-4">
          <div class="flex items-start gap-3">
            <svg class="mt-0.5 h-5 w-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
            </svg>
            <div>
              <p class="text-sm font-semibold text-blue-800">Impacto en la Solicitud</p>
              <p class="text-sm text-blue-700">
                Los gastos operativos aplicados representan un 
                <strong>{{ expensePercentage() }}%</strong> del monto solicitado 
                ({{ totalExpenses() | currency:'NIO':'symbol':'1.2-2' }} de {{ credit()?.amountRequested | currency:'NIO':'symbol':'1.2-2' }})
              </p>
            </div>
          </div>
        </div>
      } @else {
        <div class="py-12 text-center">
          <svg class="mx-auto h-16 w-16 text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8c-1.657 0-3 1.12-3 2.5S10.343 13 12 13s3 1.12 3 2.5S13.657 18 12 18m0-10V6m0 12v-2"></path>
          </svg>
          <p class="mt-4 text-slate-500">No hay gastos operativos registrados para esta solicitud</p>
        </div>
      }
    </div>
  `
})
export class ExpensesTab {
    credit = input<CreditInboxItem | null>();

    totalExpenses(): number {
        return this.credit()?.operatingExpenses?.reduce((sum, e) => sum + (e.appliedAmount || 0), 0) || 0;
    }

    expensePercentage(): number {
        const amountRequested = this.credit()?.amountRequested || 0;
        if (amountRequested === 0) return 0;
        return (this.totalExpenses() / amountRequested) * 100;
    }
}