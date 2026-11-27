import { ChangeDetectionStrategy, Component, EventEmitter, input, Output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CreditInboxItem } from '../../models/credit-request.type';
import { DetailTab } from "../tab/detail-tab";
import { QualitativeTab } from "../tab/qualitative-tab";
import { Warranties } from "../tab/warranties-tab";
import { ExpensesTab } from "../tab/expenses-tab";
import { FilesTab } from "../tab/files-tab";

@Component({
  selector: 'app-credit-detail',
  standalone: true,
  imports: [CommonModule, FormsModule, DetailTab, QualitativeTab, Warranties, ExpensesTab, FilesTab],
  template: `
    <div class="mx-auto w-full max-w-7xl">
      <!-- Header -->
      <div class="mb-6 flex items-center justify-between">
        <div>
          <h1 class="text-2xl font-black text-slate-800">
            Solicitud #{{ creditDetail()?.caseCode }}
          </h1>
          <p class="text-sm text-slate-500">
            Detalle completo de la solicitud de crédito
          </p>
        </div>
        <button
          (click)="back.emit()"
          class="flex items-center gap-2 rounded-2xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100">
          <svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 19l-7-7m0 0l7-7m-7 7h18"></path>
          </svg>
          Volver
        </button>
      </div>

      @if (!creditDetail()) {
        <div class="flex items-center justify-center py-20">
          <div class="h-12 w-12 animate-spin rounded-full border-4 border-slate-200 border-t-amber-500"></div>
        </div>
      } @else {
        <!-- TABS -->
        <div class="mb-6 border-b border-slate-200">
          <div class="flex gap-2">
            @for (tab of tabs; track tab.id) {
              <button
                (click)="activeTab.set(tab.id)"
                class="rounded-t-2xl px-6 py-3 text-sm font-semibold transition-all"
                [class.bg-white]="activeTab() === tab.id"
                [class.text-amber-600]="activeTab() === tab.id"
                [class.border-b-2]="activeTab() === tab.id"
                [class.border-amber-500]="activeTab() === tab.id"
                [class.text-slate-500]="activeTab() !== tab.id"
                [class.hover:text-slate-700]="activeTab() !== tab.id">
                {{ tab.label }}
              </button>
            }
          </div>
        </div>

        <!-- TAB CONTENT -->
        <div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          @switch (activeTab()) {
            @case ('general') {
              <app-detail-tab [credit]="creditDetail()" />
            }
            @case ('qualitative') {
              <app-qualitative-tab [credit]="creditDetail()" />
            }
            @case ('warranties') {
              <app-warranties-tab [credit]="creditDetail()" />
            }
            @case ('expenses') {
              <app-expenses-tab [credit]="creditDetail()" />
            }
            @case ('files') {
              <app-files-tab [credit]="creditDetail()" />
            }
          }
        </div>
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CreditDetailComponent {
  creditDetail = input<CreditInboxItem | null>(null);
  activeTab = signal<'general' | 'qualitative' | 'warranties' | 'expenses' | 'files'>('general');
  @Output() back = new EventEmitter<void>();

  tabs: { id: 'general' | 'qualitative' | 'warranties' | 'expenses' | 'files'; label: string }[] = [
    { id: 'general', label: 'Datos Generales' },
    { id: 'qualitative', label: 'Evaluación Cualitativa' },
    { id: 'warranties', label: 'Garantías' },
    { id: 'expenses', label: 'Gastos Operativos' },
    { id: 'files', label: 'Archivos' }
  ];
}