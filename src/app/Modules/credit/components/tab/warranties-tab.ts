import { Component, input, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CreditInboxItem } from '../../models/credit-request.type';

@Component({
    selector: 'app-warranties-tab',
    standalone: true,
    imports: [CommonModule],
    template: `
    <div class="space-y-6">
      @if (credit()?.warranties?.length) {
        <!-- Summary -->
        <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div class="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <p class="text-xs uppercase tracking-wide text-slate-500">Total Garantías</p>
            <p class="mt-1 text-2xl font-black text-amber-600">{{ totalWarrantyValue | currency:'NIO':'symbol':'1.2-2' }}</p>
            <p class="text-xs text-slate-500">{{ credit()?.warranties?.length }} bien(es) registrado(s)</p>
          </div>
          <div class="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <p class="text-xs uppercase tracking-wide text-slate-500">Cobertura</p>
            <p class="mt-1 text-2xl font-black" [class.text-emerald-700]="coveragePercentage() >= 100" [class.text-red-600]="coveragePercentage() < 100">
              {{ coveragePercentage().toFixed(1) }}%
            </p>
            <div class="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
              <div class="h-full rounded-full transition-all duration-300"
                [class.bg-emerald-500]="coveragePercentage() >= 100"
                [class.bg-red-500]="coveragePercentage() < 100"
                [style.width.%]="Math.min(coveragePercentage(), 100)">
              </div>
            </div>
          </div>
        </div>

        <!-- Warranties List -->
        <div class="space-y-4">
          @for (warranty of credit()?.warranties; track warranty.warrantyId) {
            <div class="overflow-hidden rounded-2xl border border-slate-200">
              <button
                (click)="toggleWarranty(warranty.warrantyId)"
                class="flex w-full items-center justify-between bg-slate-50 px-5 py-4 text-left transition hover:bg-slate-100">
                <div class="flex items-center gap-3">
                  <div class="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100">
                    <svg class="h-5 w-5 text-amber-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"></path>
                    </svg>
                  </div>
                  <div>
                    <h3 class="font-semibold text-slate-800">{{ warranty.guaranteeType }}</h3>
                    <p class="text-sm text-slate-500">{{ warranty.assetCode }} - {{ warranty.assetDescription }}</p>
                  </div>
                </div>
                <div class="flex items-center gap-4">
                  <span class="text-sm font-bold text-amber-600">{{ warranty.netAssetValue | currency:'NIO':'symbol':'1.2-2' }}</span>
                  <svg class="h-5 w-5 text-slate-400 transition-transform" [class.rotate-180]="expandedWarranty() === warranty.warrantyId" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"></path>
                  </svg>
                </div>
              </button>

              @if (expandedWarranty() === warranty.warrantyId) {
                <div class="border-t border-slate-200 p-5">
                  <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div>
                      <p class="text-xs uppercase tracking-wide text-slate-500">Valor Estimado</p>
                      <p class="text-lg font-semibold text-slate-800">{{ warranty.estimatedValue | currency:'NIO':'symbol':'1.2-2' }}</p>
                    </div>
                    <div>
                      <p class="text-xs uppercase tracking-wide text-slate-500">Monto Adeudado</p>
                      <p class="text-lg font-semibold text-red-600">{{ warranty.amountOwed | currency:'NIO':'symbol':'1.2-2' }}</p>
                    </div>
                    <div>
                      <p class="text-xs uppercase tracking-wide text-slate-500">Valor Neto</p>
                      <p class="text-lg font-semibold text-emerald-600">{{ warranty.netAssetValue | currency:'NIO':'symbol':'1.2-2' }}</p>
                    </div>
                    <div>
                      <p class="text-xs uppercase tracking-wide text-slate-500">Tipo de Documento</p>
                      <p class="text-sm font-medium text-slate-700">{{ warranty.detailType }}</p>
                    </div>
                    <div class="md:col-span-2">
                      <p class="text-xs uppercase tracking-wide text-slate-500">Descripción del Documento</p>
                      <p class="text-sm text-slate-600">{{ warranty.detailDescription }}</p>
                    </div>
                    @if (warranty.note) {
                      <div class="md:col-span-2">
                        <p class="text-xs uppercase tracking-wide text-slate-500">Nota</p>
                        <p class="text-sm text-slate-600">{{ warranty.note }}</p>
                      </div>
                    }
                    @if (warranty.referenceDocument) {
                      <div class="md:col-span-2">
                        <a [href]="warranty.referenceDocument" target="_blank" class="inline-flex items-center gap-2 rounded-xl bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-700 transition hover:bg-amber-100">
                          <svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 10v6m0 0l-3-3m3 3l3-3m-6 4H7a2 2 0 01-2-2V7a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V17a2 2 0 01-2 2h-3z"></path>
                          </svg>
                          Ver Documento
                        </a>
                      </div>
                    }
                  </div>
                </div>
              }
            </div>
          }
        </div>
      } @else {
        <div class="py-12 text-center">
          <svg class="mx-auto h-16 w-16 text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"></path>
          </svg>
          <p class="mt-4 text-slate-500">No hay garantías registradas para esta solicitud</p>
        </div>
      }
    </div>
  `
})
export class Warranties {
    credit = input<CreditInboxItem | null>();
    expandedWarranty = signal<number | null>(null);
    protected readonly Math = Math;

    get totalWarrantyValue(): number {
        return this.credit()?.warranties?.reduce((sum, w) => sum + (w.netAssetValue || 0), 0) || 0;
    }

    coveragePercentage(): number {
        const amountRequested = this.credit()?.amountRequested || 0;
        if (amountRequested === 0) return 0;
        return (this.totalWarrantyValue / amountRequested) * 100;
    }

    toggleWarranty(id: number): void {
        this.expandedWarranty.set(this.expandedWarranty() === id ? null : id);
    }
}