import { ChangeDetectionStrategy, Component, DestroyRef, EventEmitter, Input, OnChanges, OnInit, Output, SimpleChanges, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { PicCustomerItem, PicUpdateCustomerRequest } from '../Models/pic.types';
import { PicService } from '../Services/pic.service';
import { AreasService } from '../../catalog/Areas/Services/areas.service';
import { BranchesService } from '../../branches/Services/branches.service';
import { Loader } from '../../../components/loader/loader';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { GetMaritalStatusesApi } from '../../pending-requests/Services/get-marital-statuses.api';
import type { MaritalStatusItem } from '../../pending-requests/Models/pending-requests.types';

@Component({
  selector: 'app-pic-update-customer-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, Loader],
  templateUrl: './pic-update-customer-form.html',
  styleUrl: './pic-update-customer-form.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PicUpdateCustomerForm implements OnChanges, OnInit {
  @Input() customer: PicCustomerItem | null = null;
  @Output() cancel = new EventEmitter<void>();
  @Output() updated = new EventEmitter<void>();

  private readonly fb = inject(FormBuilder);
  private readonly picService = inject(PicService);
  private readonly areasService = inject(AreasService);
  private readonly branchesService = inject(BranchesService);
  private readonly getMaritalStatusesApi = inject(GetMaritalStatusesApi);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly isSubmitting = signal(false);
  protected readonly submitError = signal('');
  protected readonly submitSuccess = signal('');
  protected readonly showSuccessDialog = signal(false);
  protected readonly areaOptions = signal<string[]>([]);
  protected readonly branchOptions = signal<string[]>([]);
  protected readonly maritalStatusCatalog = signal<MaritalStatusItem[]>([]);
  protected readonly maritalStatusesLoadError = signal('');  protected readonly nationalityOptions = ['Nacional', 'Extranjero'];

  protected readonly professionOptions = ['Comerciante', 'Docente', 'Conductor', 'Agricultor', 'Técnico', 'Emprendedor'];
  protected readonly personTypeOptions = ['Natural', 'Jurídica'];
  protected readonly documentTypeOptions = ['Cédula de identidad', 'Pasaporte', 'Licencia de conducir', 'Otro'];
  protected readonly stateOptions = [
    { label: 'Activo', value: 'true' },
    { label: 'Inactivo', value: 'false' },
  ];

  protected readonly form = this.fb.group({
    areaName: this.fb.control<string | null>(null),
    branchName: this.fb.control<string | null>(null),
    name: this.fb.control<string | null>(null, { validators: [Validators.required] }),
    surname: this.fb.control<string | null>(null, { validators: [Validators.required] }),
    maritalStatusId: this.fb.control<number | null>(null, { validators: [Validators.required, Validators.min(1)] }),
    profession: this.fb.control<string | null>(null),
    address: this.fb.control<string | null>(null),
    nationality: this.fb.control<string | null>(null),
    personType: this.fb.control<string | null>(null, { validators: [Validators.required] }),
    documentType: this.fb.control<string | null>(null, { validators: [Validators.required] }),
    state: this.fb.control<string | null>(null),
    phoneNumbersText: this.fb.control('', { nonNullable: true, validators: [Validators.required] }),
    email: this.fb.control<string | null>(null, { validators: [Validators.maxLength(128), Validators.email] }),
  });

  protected get canSubmit(): boolean {
    return this.form.dirty && this.form.valid && !this.isSubmitting();
  }

  ngOnInit(): void {
    this.loadAreas();
    this.loadBranches();
    this.loadMaritalStatuses();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['customer']) {
      this.patchFormFromCustomer();
    }
  }

  protected onSubmit(): void {
    this.submitError.set('');
    this.submitSuccess.set('');
    this.showSuccessDialog.set(false);

    if (!this.customer) {
      this.submitError.set('No hay un cliente seleccionado para actualizar.');
      return;
    }

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.submitError.set('Revisa los campos requeridos.');
      return;
    }

    const payload = this.buildPayload();
    this.isSubmitting.set(true);

    this.picService.updateCustomer(this.customer.customerId, payload).subscribe({
      next: (response) => {
        this.isSubmitting.set(false);
        this.submitSuccess.set('Cliente actualizado correctamente.');
        this.showSuccessDialog.set(true);
      },
      error: (error) => {
        this.isSubmitting.set(false);
        this.submitError.set('No fue posible actualizar el cliente. Intenta nuevamente.');
      },
    });
  }

  protected onCancel(): void {
    this.cancel.emit();
  }

  protected confirmSuccess(): void {
    this.showSuccessDialog.set(false);
    this.updated.emit();
  }

  private patchFormFromCustomer(): void {
    const customer = this.customer;
    if (!customer) {
      this.form.reset();
      return;
    }

    this.form.reset({
      areaName: customer.areaName ?? null,
      branchName: customer.branchName ?? null,
      name: this.pickFirstName(customer.fullName),
      surname: this.pickSurname(customer.fullName),
      maritalStatusId: this.resolveMaritalStatusIdForCustomer(customer),
      profession: customer.profession ?? null,
      address: customer.address ?? null,
      nationality: customer.nationality ?? null,
      personType: customer.personType,
      documentType: customer.documentType,
      state: typeof customer.status === 'boolean' ? String(customer.status) : (customer.status as string | null),
      phoneNumbersText: customer.phoneNumbers.join('\n'),
      email: customer.email?.trim() ? customer.email.trim() : null,
    });
  }

  private buildPayload(): PicUpdateCustomerRequest {
    const raw = this.form.getRawValue();
    const phoneNumbersText = raw.phoneNumbersText ?? '';
    const phoneNumbers = phoneNumbersText
      .split(/[\,\n]/)
      .map((entry) => entry.trim())
      .filter((entry) => entry.length > 0);
    const stateValue = this.toNullableBoolean(raw.state);

    const mid = Number(raw.maritalStatusId ?? NaN);
    const maritalStatusId = Number.isFinite(mid) && mid > 0 ? Math.trunc(mid) : null;
    const maritalStatusDescription =
      maritalStatusId !== null ? this.describeMaritalStatusId(maritalStatusId) : null;

    const payload: PicUpdateCustomerRequest = {
      areaName: this.toNullable(raw.areaName),
      branchName: this.toNullable(raw.branchName),
      name: this.toNullable(raw.name),
      surname: this.toNullable(raw.surname),
      maritalStatus: this.toNullable(maritalStatusDescription),
      maritalStatusId,
      profession: this.toNullable(raw.profession),
      phoneNumbers,
      address: this.toNullable(raw.address),
      nationality: this.toNullable(raw.nationality),
      personType: this.toNullable(raw.personType),
      documentType: this.toNullable(raw.documentType),
      state: stateValue,
    };

    if (this.form.controls.email.dirty) {
      payload.email = String(raw.email ?? '').trim();
    }

    return payload;
  }

  private extractErrorMessage(error: unknown): string | null {
    // Maneja BadRequest de C# que suele venir como string o HttpErrorResponse con body en error
    if (!error) {
      return null;
    }

    if (typeof error === 'string') {
      return this.parseErrorString(error);
    }

    const httpError = error as { error?: unknown; status?: number; message?: string };
    const payload = httpError?.error;

    if (typeof payload === 'string') {
      const parsed = this.parseErrorString(payload);
      if (parsed) {
        return parsed;
      }
    }

    if (payload && typeof payload === 'object') {
      const payloadObj = payload as { title?: string; detail?: string; errors?: Record<string, string[]> };
      const direct = [payloadObj.detail, payloadObj.title].find((v) => typeof v === 'string' && v.trim().length > 0);
      if (direct) {
        return direct.trim();
      }
      if (payloadObj.errors) {
        const firstError = Object.values(payloadObj.errors).flat().find((msg) => msg && msg.trim().length > 0);
        if (firstError) {
          return firstError.trim();
        }
      }
    }

    if (typeof httpError?.message === 'string') {
      const trimmed = httpError.message.trim();
      return trimmed.length > 0 ? trimmed : null;
    }

    return null;
  }

  private parseErrorString(value: string): string | null {
    const trimmed = value.trim();
    if (!trimmed) {
      return null;
    }

    try {
      const parsed = JSON.parse(trimmed) as { title?: string; detail?: string } | undefined;
      const candidate = parsed?.detail || parsed?.title;
      if (candidate && typeof candidate === 'string' && candidate.trim().length > 0) {
        return candidate.trim();
      }
    } catch {
      // Not JSON, fall back to raw string
    }

    return trimmed;
  }

  private loadAreas(): void {
    this.areasService
      .getAreas()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (areas) => {
          const names = areas
            .map((area) => area.name?.trim())
            .filter((name): name is string => Boolean(name) && name.length > 0);
          this.areaOptions.set([...new Set(names)]);
        },
        error: () => {
          this.areaOptions.set([]);
        },
      });
  }

  private loadBranches(): void {
    this.branchesService
      .getAllBranches()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (branches) => {
          const names = branches
            .map((branch) => branch.branchName?.trim())
            .filter((name): name is string => Boolean(name) && name.length > 0);
          this.branchOptions.set([...new Set(names)]);
        },
        error: () => {
          this.branchOptions.set([]);
        },
      });
  }

  private loadMaritalStatuses(): void {
    this.maritalStatusesLoadError.set('');
    this.getMaritalStatusesApi
      .execute()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          const normalized = this.normalizeMaritalStatusCatalog(response);
          this.maritalStatusCatalog.set(normalized);
          if (normalized.length === 0) {
            this.maritalStatusesLoadError.set('No hay estados civiles activos (Pic/Get-marital-statuses).');
          }
          if (this.customer) {
            const id = this.resolveMaritalStatusIdForCustomer(this.customer);
            this.form.controls.maritalStatusId.patchValue(id, { emitEvent: false });
          }
        },
        error: () => {
          this.maritalStatusCatalog.set([]);
          this.maritalStatusesLoadError.set('No se pudo cargar el catálogo de estado civil.');
        },
      });
  }

  private normalizeMaritalStatusCatalog(payload: unknown): MaritalStatusItem[] {
    const rawItems = Array.isArray(payload) ? payload : this.toArrayPayload(payload);
    return rawItems
      .filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
      .map((row) => {
        const maritalStatusId = Number(row['maritalStatusId'] ?? row['MaritalStatusId'] ?? 0);
        const description = String(row['description'] ?? row['Description'] ?? '').trim();
        const status = row['status'] ?? row['Status'];
        const isActive = status === undefined || status === null || status === true;
        return { maritalStatusId: Math.trunc(maritalStatusId), description, status: isActive };
      })
      .filter((x) => Number.isFinite(x.maritalStatusId) && x.maritalStatusId > 0 && x.description.length > 0 && x.status)
      .sort((a, b) => a.maritalStatusId - b.maritalStatusId);
  }

  private toArrayPayload(value: unknown): unknown[] {
    if (Array.isArray(value)) {
      return value;
    }
    if (value && typeof value === 'object') {
      const source = value as Record<string, unknown>;
      for (const key of ['items', 'Items', 'data', 'Data']) {
        const candidate = source[key];
        if (Array.isArray(candidate)) {
          return candidate;
        }
      }
    }
    return [];
  }

  private resolveMaritalStatusIdForCustomer(customer: PicCustomerItem): number | null {
    const rawId = customer.maritalStatusId;
    if (Number.isFinite(Number(rawId)) && Number(rawId) > 0) {
      return Math.trunc(Number(rawId));
    }
    return this.resolveMaritalStatusIdFromDescription(customer.maritalStatus);
  }

  private resolveMaritalStatusIdFromDescription(description: string | null | undefined): number | null {
    const target = this.normalizeMaritalLabel(description);
    if (!target) {
      return null;
    }
    const hit = this.maritalStatusCatalog().find((m) => this.normalizeMaritalLabel(m.description) === target);
    return hit?.maritalStatusId ?? null;
  }

  private describeMaritalStatusId(id: number): string | null {
    const hit = this.maritalStatusCatalog().find((m) => m.maritalStatusId === id);
    return hit?.description ?? null;
  }

  private normalizeMaritalLabel(value: string | null | undefined): string {
    return String(value ?? '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  private toNullable(value: string | null): string | null {
    if (value === null || value === undefined) {
      return null;
    }

    const trimmed = value.trim();
    return trimmed.length === 0 ? null : trimmed;
  }

  private toNullableBoolean(value: string | boolean | null): boolean | null {
    if (value === null || value === undefined || value === '') {
      return null;
    }

    if (typeof value === 'boolean') {
      return value;
    }

    const normalized = value.trim().toLowerCase();
    if (normalized === 'true') {
      return true;
    }

    if (normalized === 'false') {
      return false;
    }

    return null;
  }

  private pickFirstName(fullName: string | null): string | null {
    if (!fullName) {
      return null;
    }

    const parts = fullName.split(' ').filter((part) => part.trim().length > 0);
    if (parts.length === 0) {
      return null;
    }

    return parts[0];
  }

  private pickSurname(fullName: string | null): string | null {
    if (!fullName) {
      return null;
    }

    const parts = fullName.split(' ').filter((part) => part.trim().length > 0);
    if (parts.length <= 1) {
      return null;
    }

    return parts.slice(1).join(' ');
  }
}
