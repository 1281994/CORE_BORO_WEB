import { ChangeDetectionStrategy, Component, EventEmitter, inject, Output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import { CreateCreditTypePayload } from '../models/credit-type.types';
import { CreditTypeService } from '../services/credit-type.service';

@Component({
  selector: 'app-credit-type-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './form.html',
  styleUrl: './form.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CreditTypeFormComponent {
  private readonly fb = inject(FormBuilder);
  private readonly creditTypeService = inject(CreditTypeService);

  @Output() cancel = new EventEmitter<void>();
  @Output() saved = new EventEmitter<void>();

  protected readonly isSubmitting = signal(false);

  protected readonly creditTypeForm = this.fb.nonNullable.group({
    typeName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
    description: ['', [Validators.maxLength(500)]],
    interestRate: [0, [Validators.required, Validators.min(0), Validators.max(100)]],
    preferentialInterestRate: [0, [Validators.required, Validators.min(0), Validators.max(100)]],
    maxAmount: [0, [Validators.required, Validators.min(0)]],
  });

  protected readonly showFeedbackModal = signal(false);
  protected readonly modalType = signal<'success' | 'error'>('success');
  protected readonly modalMessage = signal('');

  protected controlHasError(controlName: 'typeName' | 'description' | 'interestRate' | 'preferentialInterestRate' | 'maxAmount'): boolean {
    const control = this.creditTypeForm.controls[controlName];
    return control.invalid && (control.dirty || control.touched);
  }

  protected onSubmit(): void {
    if (this.creditTypeForm.invalid) {
      this.creditTypeForm.markAllAsTouched();
      return;
    }

    const val = this.creditTypeForm.getRawValue();
    const payload: CreateCreditTypePayload = {
      typeName: val.typeName.trim(),
      description: val.description?.trim() || '',
      interestRate: val.interestRate,
      preferentialInterestRate: val.preferentialInterestRate,
      maxAmount: val.maxAmount,
    };

    this.isSubmitting.set(true);
    this.creditTypeService.createCreditType(payload)
      .pipe(finalize(() => this.isSubmitting.set(false)))
      .subscribe({
        next: () => {
          this.openModal('success', 'Modalidad creada correctamente.');
          setTimeout(() => {
            this.saved.emit();
          }, 1500);
        },
        error: () => {
          this.openModal('error', 'Error al crear la modalidad.');
        }
      });
  }

  protected onCancel(): void {
    this.cancel.emit();
  }

  protected openModal(type: 'success' | 'error', message: string): void {
    this.modalType.set(type);
    this.modalMessage.set(message);
    this.showFeedbackModal.set(true);
  }

  protected closeFeedbackModal(): void {
    this.showFeedbackModal.set(false);
    if (this.modalType() === 'success') {
      this.onCancel();
    }
  }
}