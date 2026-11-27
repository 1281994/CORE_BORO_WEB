import { Component, input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CreditInboxItem } from '../../models/credit-request.type';

@Component({
    selector: 'app-files-tab',
    standalone: true,
    imports: [CommonModule],
    template: `
    <div class="space-y-6">
      @if (credit()?.creditFiles?.length) {
        <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
          @for (file of credit()?.creditFiles; track file.creditFileId) {
            <div class="group overflow-hidden rounded-2xl border border-slate-200 bg-white transition hover:shadow-md">
              <div class="bg-gradient-to-r from-amber-50 to-orange-50 p-4">
                <div class="flex items-center justify-between">
                  <div class="flex items-center gap-3">
                    <div class="flex h-12 w-12 items-center justify-center rounded-xl bg-white shadow-sm">
                      <svg class="h-6 w-6 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path>
                      </svg>
                    </div>
                    <div>
                      <h3 class="font-semibold text-slate-800">{{ file.fileCode }}</h3>
                      <p class="text-xs text-slate-500">Creado: {{ formatDate(file.creationDate) }}</p>
                    </div>
                  </div>
                  <button class="rounded-xl bg-white px-3 py-2 text-sm font-medium text-amber-600 shadow-sm transition hover:bg-amber-50">
                    Ver Detalle
                  </button>
                </div>
              </div>
              <div class="border-t border-slate-100 p-4">
                <div class="flex items-center justify-between text-sm">
                  <span class="text-slate-500">Archivo de expediente</span>
                  <span class="inline-flex items-center gap-1 rounded-full bg-green-100 px-2 py-0.5 text-xs text-green-700">
                    <svg class="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path>
                    </svg>
                    Activo
                  </span>
                </div>
              </div>
            </div>
          }
        </div>
      } @else {
        <div class="py-12 text-center">
          <svg class="mx-auto h-16 w-16 text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4"></path>
          </svg>
          <p class="mt-4 text-slate-500">No hay archivos asociados a esta solicitud</p>
        </div>
      }
    </div>
  `
})
export class FilesTab {
    credit = input<CreditInboxItem | null>();

    formatDate(date: string): string {
        return new Date(date).toLocaleDateString('es-NI', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
    }
}