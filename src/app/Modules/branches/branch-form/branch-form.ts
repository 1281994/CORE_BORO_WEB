import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import { AreasService } from '../../catalog/Areas/Services/areas.service';
import { BranchesService } from '../Services/branches.service';
import type { AreaResponse } from '../../catalog/Areas/Models/areas.types';
import type { AddBranchPayload, Branch } from '../Models/branches.types';
import { Loader } from '../../../components/loader/loader';

@Component({
  selector: 'app-branch-form',
  standalone: true,
  imports: [ReactiveFormsModule, Loader],
  templateUrl: './branch-form.html',
  styleUrl: './branch-form.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BranchForm {
  private readonly formBuilder = inject(FormBuilder);
  private readonly areasService = inject(AreasService);
  private readonly branchesService = inject(BranchesService);

  protected readonly isCreateMode = signal(false);
  protected readonly branches = signal<Branch[]>([]);
  protected readonly isLoadingBranches = signal(false);
  protected readonly branchesLoadError = signal('');

  protected readonly isLoadingAreas = signal(false);
  protected readonly areasLoadError = signal('');
  protected readonly areas = signal<AreaResponse[]>([]);

  protected readonly isSubmitting = signal(false);
  protected readonly submitError = signal('');
  protected readonly submitSuccess = signal('');

  protected readonly branchForm = this.formBuilder.nonNullable.group({
    areaName: ['', [Validators.required]],
    branchName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
    code: ['', [Validators.maxLength(50)]],
    description: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(300)]],
  });

  constructor() {
    this.loadBranches();
  }

  protected openCreateForm(): void {
    this.isCreateMode.set(true);
    this.submitError.set('');
    this.submitSuccess.set('');
    if (this.areas().length === 0) {
      this.loadAreas();
    }
  }

  protected cancelCreateForm(): void {
    this.isCreateMode.set(false);
    this.submitError.set('');
    this.submitSuccess.set('');
    this.branchForm.reset({
      areaName: '',
      branchName: '',
      code: '',
      description: '',
    });
  }

  protected retryLoadBranches(): void {
    this.loadBranches();
  }

  protected submit(): void {
    this.submitSuccess.set('');
    this.submitError.set('');

    if (this.branchForm.invalid) {
      this.branchForm.markAllAsTouched();
      return;
    }

    const value = this.branchForm.getRawValue();
    const payload: AddBranchPayload = {
      areaName: value.areaName.trim(),
      branchName: value.branchName.trim(),
      description: value.description.trim(),
    };

    this.isSubmitting.set(true);
    this.branchesService
      .createBranch(payload)
      .pipe(finalize(() => this.isSubmitting.set(false)))
      .subscribe({
        next: () => {
          this.submitSuccess.set('Sucursal creada correctamente.');
          this.branchForm.reset({
            areaName: '',
            branchName: '',
            code: '',
            description: '',
          });
          this.loadBranches();
          this.isCreateMode.set(false);
        },
        error: () => {
          this.submitError.set('No fue posible crear la sucursal. Intenta nuevamente.');
        },
      });
  }

  protected retryLoadAreas(): void {
    this.loadAreas();
  }

  protected controlHasError(controlName: 'areaName' | 'branchName' | 'code' | 'description'): boolean {
    const control = this.branchForm.controls[controlName];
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
          this.areas.set(response.filter((area) => area.status));
        },
        error: () => {
          this.areas.set([]);
          this.areasLoadError.set('No fue posible cargar las áreas.');
        },
      });
  }

  private loadBranches(): void {
    this.isLoadingBranches.set(true);
    this.branchesLoadError.set('');

    this.branchesService
      .getAllBranches()
      .pipe(finalize(() => this.isLoadingBranches.set(false)))
      .subscribe({
        next: (response) => {
          this.branches.set(response);
        },
        error: () => {
          this.branches.set([]);
          this.branchesLoadError.set('No fue posible cargar las sucursales.');
        },
      });
  }
}
