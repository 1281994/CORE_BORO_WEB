import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import type { AreaResponse, CreateAreaPayload } from '../Models/areas.types';
import { AreasService } from '../Services/areas.service';

@Component({
  selector: 'app-area-form',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './area-form.html',
  styleUrl: './area-form.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AreaForm {
  private readonly formBuilder = inject(FormBuilder);
  private readonly areasService = inject(AreasService);

  protected readonly isCreateMode = signal(false);
  protected readonly areas = signal<AreaResponse[]>([]);
  protected readonly isLoadingAreas = signal(false);
  protected readonly areasLoadError = signal('');

  protected readonly isSubmitting = signal(false);
  protected readonly submitError = signal('');
  protected readonly submitSuccess = signal('');

  protected readonly areaForm = this.formBuilder.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
    areaCode: [''],
  });

  constructor() {
    this.loadAreas();
  }

  protected openCreateForm(): void {
    this.isCreateMode.set(true);
    this.submitError.set('');
    this.submitSuccess.set('');
  }

  protected cancelCreateForm(): void {
    this.isCreateMode.set(false);
    this.submitError.set('');
    this.submitSuccess.set('');
    this.areaForm.reset({ name: '', areaCode: '' });
  }

  protected retryLoadAreas(): void {
    this.loadAreas();
  }

  protected submit(): void {
    this.submitError.set('');
    this.submitSuccess.set('');

    if (this.areaForm.invalid) {
      this.areaForm.markAllAsTouched();
      return;
    }

    const value = this.areaForm.getRawValue();
    const payload: CreateAreaPayload = {
      name: value.name.trim(),
    };

    this.isSubmitting.set(true);
    this.areasService
      .createArea(payload)
      .pipe(finalize(() => this.isSubmitting.set(false)))
      .subscribe({
        next: () => {
          this.submitSuccess.set('Zona creada correctamente.');
          this.areaForm.reset({ name: '', areaCode: '' });
          this.loadAreas();
          this.isCreateMode.set(false);
        },
        error: () => {
          this.submitError.set('No fue posible crear la zona. Intenta nuevamente.');
        },
      });
  }

  protected controlHasError(controlName: 'name'): boolean {
    const control = this.areaForm.controls[controlName];
    return control.invalid && (control.dirty || control.touched);
  }

  private loadAreas(): void {
    this.isLoadingAreas.set(true);
    this.areasLoadError.set('');

    this.areasService
      .getAreas()
      .pipe(finalize(() => this.isLoadingAreas.set(false)))
      .subscribe({
        next: (response) => {
          this.areas.set(response);
        },
        error: () => {
          this.areas.set([]);
          this.areasLoadError.set('No fue posible cargar las zonas.');
        },
      });
  }
}
