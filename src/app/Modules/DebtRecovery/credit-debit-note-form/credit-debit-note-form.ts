import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { CancellationReasonItem, CreditRequestItem } from '../../credit/models/credit-request.type';
import { CreditService } from '../../credit/services/credit-request.service';
import { SessionService } from '../../login/Services/session.service';

@Component({
  selector: 'app-credit-debit-note-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './credit-debit-note-form.html',
  styleUrl: './credit-debit-note-form.css',
})
export class CreditDebitNoteForm {
  private readonly formBuilder = inject(FormBuilder);
  private readonly creditService = inject(CreditService);
  private readonly sessionService = inject(SessionService);

  readonly creditRequest = input<CreditRequestItem | null>(null);
  readonly submitted = output<void>();

  protected readonly reasons = signal<CancellationReasonItem[]>([]);
  protected readonly isLoadingReasons = signal(false);
  protected readonly isSubmitting = signal(false);
  protected readonly errorMessage = signal('');
  protected readonly successDialogMessage = signal('');
  protected readonly showSuccessDialog = signal(false);

  protected readonly noteForm = this.formBuilder.nonNullable.group({
    noteType: this.formBuilder.nonNullable.control<'CRÉDITO' | 'DÉBITO'>('CRÉDITO', [Validators.required]),
    reasonId: this.formBuilder.nonNullable.control('', [Validators.required]),
    amount: this.formBuilder.nonNullable.control(0, [Validators.required, Validators.min(0.01)]),
    notes: this.formBuilder.nonNullable.control(''),
  });

  protected readonly caseCode = computed(() => this.creditRequest()?.caseCode ?? '-');
  protected readonly customerName = computed(() => this.creditRequest()?.customerName ?? '-');
  protected readonly applicationId = computed(() => this.resolveApplicationId(this.creditRequest()));

  constructor() {
    effect(() => {
      const item = this.creditRequest();
      if (!item) {
        return;
      }

      this.noteForm.reset({
        noteType: 'CRÉDITO',
        reasonId: '',
        amount: 0,
        notes: '',
      });

      this.errorMessage.set('');
      this.successDialogMessage.set('');
      this.showSuccessDialog.set(false);
      this.loadReasons();
    });
  }

  protected trackByReasonId(_: number, item: CancellationReasonItem): number {
    return item.reasonId;
  }

  protected submit(): void {
    const item = this.creditRequest();
    if (!item) {
      this.errorMessage.set('No se encontró el crédito seleccionado.');
      return;
    }

    if (this.noteForm.invalid) {
      this.noteForm.markAllAsTouched();
      this.errorMessage.set('Completa los campos requeridos.');
      return;
    }

    const userId = this.resolveUserId();
    if (userId === null) {
      this.errorMessage.set('No se encontró userId en sesión. Vuelve a iniciar sesión para registrar la nota.');
      return;
    }

    const raw = this.noteForm.getRawValue();
    const reasonId = Number(raw.reasonId);
    const amount = Number(raw.amount);

    if (!Number.isFinite(reasonId) || reasonId <= 0) {
      this.errorMessage.set('Selecciona un motivo válido.');
      return;
    }

    this.isSubmitting.set(true);
    this.errorMessage.set('');
    this.successDialogMessage.set('');
    this.showSuccessDialog.set(false);

    this.creditService.registerAdjustmentNote({
      applicationId: this.resolveApplicationId(item),
      reasonId,
      userId,
      noteType: raw.noteType,
      amount,
      notes: raw.notes.trim() ? raw.notes.trim() : null,
    }).subscribe({
      next: (response) => {
        this.isSubmitting.set(false);

        if (!response?.success) {
          this.errorMessage.set(this.buildOperationMessage(response, 'No se pudo registrar la nota de ajuste.'));
          return;
        }

        this.successDialogMessage.set(this.buildOperationMessage(response, 'Nota de ajuste registrada correctamente.'));
        this.showSuccessDialog.set(true);
      },
      error: (error: HttpErrorResponse) => {
        this.isSubmitting.set(false);
        this.errorMessage.set(this.buildOperationErrorMessage(error, 'No se pudo registrar la nota de ajuste.'));
      },
    });
  }

  protected reset(): void {
    this.noteForm.reset({
      noteType: 'CRÉDITO',
      reasonId: '',
      amount: 0,
      notes: '',
    });
    this.errorMessage.set('');
    this.successDialogMessage.set('');
    this.showSuccessDialog.set(false);
  }

  protected confirmSuccessDialog(): void {
    this.showSuccessDialog.set(false);
    this.submitted.emit();
  }

  private loadReasons(): void {
    if (this.reasons().length > 0 || this.isLoadingReasons()) {
      return;
    }

    this.isLoadingReasons.set(true);

    this.creditService.getCancellationReasons('Notas de Ajuste').subscribe({
      next: (items) => {
        this.reasons.set(items ?? []);
        this.isLoadingReasons.set(false);
      },
      error: () => {
        this.reasons.set([]);
        this.isLoadingReasons.set(false);
        this.errorMessage.set('No se pudieron cargar los motivos de ajuste.');
      },
    });
  }

  private resolveUserId(): number | null {
    const raw = this.sessionService.userId().trim();
    if (!raw) return null;

    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed <= 0) return null;

    return Math.trunc(parsed);
  }

  private resolveApplicationId(item: CreditRequestItem | null): number {
    if (!item) {
      return 0;
    }

    const applicationId = (item as CreditRequestItem & { applicationId?: number }).applicationId ?? item.creditRequestId;
    return Number.isFinite(applicationId) && applicationId > 0 ? applicationId : 0;
  }

  private buildOperationMessage(
    response: { message?: string | null; errors?: string[] | null } | null | undefined,
    fallback: string
  ): string {
    if (!response) return fallback;

    const messages = [response.message ?? '', ...(response.errors ?? [])]
      .map((item) => item.trim())
      .filter((item) => item.length > 0);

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
