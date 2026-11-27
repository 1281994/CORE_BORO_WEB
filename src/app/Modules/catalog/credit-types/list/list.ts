import { ChangeDetectionStrategy, Component, EventEmitter, inject, Output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import { CreditTypeItem, CreateCreditTypePayload } from '../models/credit-type.types';
import { CreditTypeService } from '../services/credit-type.service';
import { CreditTypeFormComponent } from "../form/form";

@Component({
  selector: 'app-credit-type-list',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, CreditTypeFormComponent],
  templateUrl: './list.html',
  styleUrl: './list.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CreditTypeListComponent {
  private readonly fb = inject(FormBuilder);
  private readonly creditTypeService = inject(CreditTypeService);


  protected readonly creditTypes = signal<CreditTypeItem[]>([]);
  protected readonly isLoading = signal(false);
  protected readonly loadError = signal('');

  protected readonly showCreateForm = signal(false);

  protected readonly editingId = signal<number | null>(null);
  protected readonly isSubmitting = signal(false);

  // Small form for Inline Edit
  protected readonly rowForm = this.fb.nonNullable.group({
    typeName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
    description: ['', [Validators.maxLength(500)]],
    interestRate: [0, [Validators.required, Validators.min(0), Validators.max(100)]],
    preferentialInterestRate: [0, [Validators.required, Validators.min(0), Validators.max(100)]],
    maxAmount: [0, [Validators.required, Validators.min(0)]],
    status: [true],
  });

  protected readonly showFeedbackModal = signal(false);
  protected readonly modalType = signal<'success' | 'error'>('success');
  protected readonly modalMessage = signal('');

  constructor() {
    this.loadCreditTypes();
  }

  protected loadCreditTypes(): void {
    this.isLoading.set(true);
    this.loadError.set('');

    this.creditTypeService.getCreditTypes()
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: (response) => {
          const sorted = [...response].sort((a, b) => {
            if (a.status !== b.status) return a.status ? -1 : 1;
            return a.typeName.localeCompare(b.typeName);
          });
          this.creditTypes.set(sorted);
        },
        error: () => this.loadError.set('No fue posible cargar las modalidades de crédito.')
      });
  }

  protected startEdit(item: CreditTypeItem): void {
    this.editingId.set(item.creditTypeId);
    this.rowForm.patchValue({
      typeName: item.typeName,
      description: item.description ?? '',
      interestRate: item.interestRate,
      preferentialInterestRate: item.preferentialInterestRate,
      maxAmount: item.maxAmount,
      status: item.status,
    });
  }

  protected cancelEdit(): void {
    this.editingId.set(null);
    this.rowForm.reset();
  }

  protected saveEdit(item: CreditTypeItem): void {
    if (this.rowForm.invalid) {
      this.rowForm.markAllAsTouched();
      return;
    }

    const val = this.rowForm.getRawValue();
    const payload: CreateCreditTypePayload = {
      typeName: val.typeName.trim(),
      description: val.description?.trim() || '',
      interestRate: val.interestRate,
      preferentialInterestRate: val.preferentialInterestRate,
      maxAmount: val.maxAmount,
    };

    this.isSubmitting.set(true);

    const statusChanged = val.status !== item.status;

    const updateObs = this.creditTypeService.updateCreditType(item.creditTypeId, payload);

    updateObs.pipe(finalize(() => {
      if (!statusChanged) this.isSubmitting.set(false);
    })).subscribe({
      next: () => {
        if (statusChanged) {
          this.toggleStatus(item, false);
        } else {
          this.finishSave('Modalidad actualizada correctamente.');
        }
      },
      error: () => {
        this.isSubmitting.set(false);
        this.openModal('error', 'Error al actualizar la modalidad.');
      }
    });
  }

  protected toggleStatus(item: CreditTypeItem, setSubmitting = true): void {
    if (setSubmitting) this.isSubmitting.set(true);
  }

  private finishSave(message: string): void {
    this.cancelEdit();
    this.loadCreditTypes();
    this.openModal('success', message);
  }

  protected openModal(type: 'success' | 'error', message: string): void {
    this.modalType.set(type);
    this.modalMessage.set(message);
    this.showFeedbackModal.set(true);
  }

  protected closeFeedbackModal(): void {
    this.showFeedbackModal.set(false);
  }

  protected formatCurrency(value: number): string {
    return new Intl.NumberFormat('es-NI', {
      style: 'currency',
      currency: 'NIO',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(value);
  }

  protected formatPercentage(value: number): string {
    return `${value}%`;
  }

  protected openCreateForm(): void {
    this.showCreateForm.set(true);
  }

  protected closeCreateForm(): void {
    this.showCreateForm.set(false);
  }

  protected onFormSaved(): void {
    this.closeCreateForm();
    this.loadCreditTypes();
    this.openModal('success', 'Modalidad creada correctamente.');
  }
}