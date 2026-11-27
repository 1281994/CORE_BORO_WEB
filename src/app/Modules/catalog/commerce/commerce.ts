import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import type { CommerceCategoryItem, CreateCommerceCategoryPayload } from './Models/commerce.types';
import { CommerceService } from './Services/commerce.service';

@Component({
  selector: 'app-commerce',
  imports: [ReactiveFormsModule],
  templateUrl: './commerce.html',
  styleUrl: './commerce.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Commerce {
  private readonly fb = inject(FormBuilder);
  private readonly commerceService = inject(CommerceService);

  protected readonly categories = signal<CommerceCategoryItem[]>([]);
  protected readonly isLoading = signal(false);
  protected readonly loadError = signal('');

  protected readonly isCreateMode = signal(false);
  protected readonly isEditMode = signal(false);
  protected readonly editingId = signal<number | null>(null);
  protected readonly isSubmitting = signal(false);

  // Big form for Create/Edit (Separate view)
  protected readonly commerceForm = this.fb.nonNullable.group({
    categoryName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(120)]],
    description: ['', [Validators.maxLength(500)]],
  });

  // Small form for Inline Edit
  protected readonly rowForm = this.fb.nonNullable.group({
    categoryName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(120)]],
    description: ['', [Validators.maxLength(500)]],
    status: [true],
  });

  protected readonly showFeedbackModal = signal(false);
  protected readonly modalType = signal<'success' | 'error'>('success');
  protected readonly modalMessage = signal('');

  constructor() {
    this.loadCategories();
  }

  protected loadCategories(): void {
    this.isLoading.set(true);
    this.loadError.set('');

    this.commerceService.getCommerceCategories()
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: (response) => {
          const sorted = [...response].sort((a, b) => {
            if (a.status !== b.status) return a.status ? -1 : 1;
            return a.categoryName.localeCompare(b.categoryName);
          });
          this.categories.set(sorted);
        },
        error: () => this.loadError.set('No fue posible cargar las categorías.')
      });
  }

  protected openCreateForm(): void {
    this.isCreateMode.set(true);
    this.isEditMode.set(false);
    this.commerceForm.reset();
  }

  protected cancelCreateForm(): void {
    this.isCreateMode.set(false);
    this.isEditMode.set(false);
    this.commerceForm.reset();
  }

  protected startEdit(item: CommerceCategoryItem): void {
    this.editingId.set(item.commerceCategoryId);
    this.rowForm.patchValue({
      categoryName: item.categoryName,
      description: item.description ?? '',
      status: item.status,
    });
  }

  protected cancelEdit(): void {
    this.editingId.set(null);
    this.rowForm.reset();
  }

  protected saveEdit(item: CommerceCategoryItem): void {
    if (this.rowForm.invalid) {
      this.rowForm.markAllAsTouched();
      return;
    }

    const val = this.rowForm.getRawValue();
    const payload = {
      categoryName: val.categoryName.trim(),
      description: val.description?.trim() || null,
    };

    // If status changed, we use the delete (toggle) endpoint logic? 
    // Actually, indicators-style would use the update endpoint for everything.
    // The backend update commerce category does NOT take status.
    // So if status changed, we must call the delete endpoint.

    this.isSubmitting.set(true);
    
    // Check if status changed
    const statusChanged = val.status !== item.status;
    
    const updateObs = this.commerceService.updateCommerceCategory(item.commerceCategoryId, payload);
    
    updateObs.pipe(finalize(() => {
      if (!statusChanged) this.isSubmitting.set(false);
    })).subscribe({
      next: () => {
        if (statusChanged) {
          this.toggleStatus(item, false); // false = don't set submitting again
        } else {
          this.finishSave('Categoría actualizada correctamente.');
        }
      },
      error: () => {
        this.isSubmitting.set(false);
        this.openModal('error', 'Error al actualizar la categoría.');
      }
    });
  }

  protected toggleStatus(item: CommerceCategoryItem, setSubmitting = true): void {
    if (setSubmitting) this.isSubmitting.set(true);
    
    this.commerceService.deleteCommerceCategory(item.commerceCategoryId)
      .pipe(finalize(() => this.isSubmitting.set(false)))
      .subscribe({
        next: () => {
          this.finishSave('Estado actualizado correctamente.');
        },
        error: () => {
          this.openModal('error', 'Error al cambiar el estado.');
        }
      });
  }

  private finishSave(message: string): void {
    this.cancelEdit();
    this.cancelCreateForm();
    this.loadCategories();
    this.openModal('success', message);
  }

  protected submit(): void {
    if (this.commerceForm.invalid) {
      this.commerceForm.markAllAsTouched();
      return;
    }

    const val = this.commerceForm.getRawValue();
    const payload = {
      categoryName: val.categoryName.trim(),
      description: val.description?.trim() || null,
    };

    this.isSubmitting.set(true);
    this.commerceService.createCommerceCategory(payload)
      .pipe(finalize(() => this.isSubmitting.set(false)))
      .subscribe({
        next: () => this.finishSave('Categoría creada correctamente.'),
        error: () => this.openModal('error', 'Error al crear la categoría.')
      });
  }

  protected openModal(type: 'success' | 'error', message: string): void {
    this.modalType.set(type);
    this.modalMessage.set(message);
    this.showFeedbackModal.set(true);
  }

  protected closeFeedbackModal(): void {
    this.showFeedbackModal.set(false);
  }

  protected controlHasError(controlName: 'categoryName' | 'description'): boolean {
    const control = this.commerceForm.controls[controlName];
    return control.invalid && (control.dirty || control.touched);
  }
}
