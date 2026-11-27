import { Component, input, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CreditInboxItem } from '../../models/credit-request.type';

@Component({
  selector: 'app-qualitative-tab',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="space-y-6">
      @if (credit()?.qualitativeEvaluation) {
        <!-- Summary Cards -->
        <div class="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div class="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <p class="text-xs uppercase tracking-wide text-slate-500">Fecha Evaluación</p>
            <p class="mt-1 text-lg font-bold text-slate-800">{{ formatDate(credit()?.qualitativeEvaluation?.evaluationDate) }}</p>
          </div>
          <div class="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <p class="text-xs uppercase tracking-wide text-slate-500">Peso Total</p>
            <p class="mt-1 text-2xl font-black text-amber-600">{{ credit()?.qualitativeEvaluation?.totalWeight || 0 }}</p>
          </div>
          <div class="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <p class="text-xs uppercase tracking-wide text-slate-500">Valoración Total</p>
            <p class="mt-1 text-2xl font-black text-emerald-600">{{ credit()?.qualitativeEvaluation?.totalValuation || 0 }}</p>
          </div>
        </div>

        <!-- Appreciation Analysis -->
        @if (credit()?.qualitativeEvaluation?.appreciationAnalysis) {
          <div class="rounded-2xl border border-amber-200 bg-amber-50 p-5">
            <div class="flex items-start gap-3">
              <svg class="mt-0.5 h-5 w-5 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"></path>
              </svg>
              <div>
                <p class="text-xs font-semibold uppercase tracking-wide text-amber-600">Análisis de Apreciación</p>
                <p class="mt-1 text-sm leading-relaxed text-amber-800">{{ credit()?.qualitativeEvaluation?.appreciationAnalysis }}</p>
              </div>
            </div>
          </div>
        }

        <!-- Sources Accordion -->
        <div class="space-y-4">
          @for (source of credit()?.qualitativeEvaluation?.sourcesAnalyses; track source.consultedSourceId) {
            <div class="overflow-hidden rounded-2xl border border-slate-200">
              <button
                (click)="toggleSource(source.consultedSourceId)"
                class="flex w-full items-center justify-between bg-slate-50 px-5 py-4 text-left transition hover:bg-slate-100">
                <div class="flex items-center gap-3">
                  <div class="flex h-8 w-8 items-center justify-center rounded-full bg-amber-100">
                    <span class="text-xs font-bold text-amber-700">{{ source.consultedSourceId }}</span>
                  </div>
                  <h3 class="font-semibold text-slate-800">{{ source.sourceName }}</h3>
                </div>
                <svg class="h-5 w-5 text-slate-400 transition-transform" [class.rotate-180]="expandedSource() === source.consultedSourceId" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"></path>
                </svg>
              </button>

              @if (expandedSource() === source.consultedSourceId) {
                <div class="divide-y divide-slate-100 p-5">
                  @for (macro of source.macroCriterions; track macro.macroCriterionId) {
                    <div class="mb-4 last:mb-0">
                      <h4 class="mb-3 text-sm font-bold text-amber-600">{{ macro.macroCriterionName }}</h4>
                      <div class="space-y-3">
                        @for (detail of macro.details; track detail.macroCriterionQuestionId) {
                          <div class="rounded-xl border border-slate-100 bg-white p-4">
                            <p class="text-sm font-medium text-slate-700">{{ detail.macroCriterionQuestion }}</p>
                            <div class="mt-2 flex items-center gap-2">
                              <span class="text-xs text-slate-400">Escala:</span>
                              <span class="inline-flex rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-700">
                                {{ detail.equivalenceScaleLegend }}
                              </span>
                              <span class="text-xs text-slate-400">ID: {{ detail.equivalenceScaleId }}</span>
                            </div>
                          </div>
                        }
                      </div>
                    </div>
                  }
                </div>
              }
            </div>
          }
        </div>
      } @else {
        <div class="py-12 text-center">
          <svg class="mx-auto h-16 w-16 text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path>
          </svg>
          <p class="mt-4 text-slate-500">No hay información de evaluación cualitativa disponible</p>
        </div>
      }
    </div>
  `
})
export class QualitativeTab {
  credit = input<CreditInboxItem | null>();
  expandedSource = signal<number | null>(null);

  toggleSource(id: number): void {
    this.expandedSource.set(this.expandedSource() === id ? null : id);
  }

  formatDate(date: string | null | undefined): string {
    if (!date) return '-';
    return new Date(date).toLocaleDateString('es-NI');
  }
}