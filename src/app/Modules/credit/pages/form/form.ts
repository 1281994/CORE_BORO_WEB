import { ChangeDetectionStrategy, Component, computed, EventEmitter, inject, Input, OnInit, Output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { provideNativeDateAdapter } from '@angular/material/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { PicCustomerQualitativeEvaluation, PicCustomerAsset, PicCustomerQuantitativeEvaluation } from '../../../pic/Models/pic.types';
import { CreateCreditRequestPayload, CreditInboxItem, GuaranteeItem, UpdateCreditRequestPayload } from '../../models/credit-request.type';
import { CreditService } from '../../services/credit-request.service';
import { CreditType, OperatingExpense } from '../../../catalog/credit-parameters/models/credit-parameters.types';
import { GetCreditParametersApi } from '../../../catalog/credit-parameters/services/get-credit-parameters.api';
import { Employee } from '../../../pic/Models/employee.type';
import { GetAllEmployeesApi } from '../../../pic/Services/get-all-employees.api';
import { finalize, forkJoin } from 'rxjs';

@Component({
  selector: 'app-credit-request-form',
  imports: [CommonModule, FormsModule, MatFormFieldModule, MatInputModule, MatDatepickerModule],
  providers: [provideNativeDateAdapter()],
  templateUrl: './form.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class CreditRequestFormComponent implements OnInit {
  @Input() customerId!: number;
  @Input() customerName = '';
  @Input() qualitativeEvaluations: PicCustomerQualitativeEvaluation[] = [];
  @Input() assets: PicCustomerAsset[] = [];
  @Output() cancel = new EventEmitter<void>();
  @Output() save = new EventEmitter<any>();
  @Output() stepChange = new EventEmitter<'solicitud' | 'cargos' | 'garantias'>();
  @Input() editMode = false;
  @Input() editData: CreditInboxItem | null = null;
  @Input() quantitativeEvaluation: PicCustomerQuantitativeEvaluation | null = null;
  @Input() initialQualitativeEvaluationId: number | null = null;
  @Output() editComplete = new EventEmitter<void>();

  protected readonly isLoadingInitialData = signal(false);

  protected readonly employees = signal<Employee[]>([]);
  protected readonly employeesLoading = signal(false);
  protected readonly employeesError = signal('');

  protected readonly employeesList = computed(() =>
    this.employees().map((e) => ({
      id: String(e.id),
      name: e.fullName ?? '-',
    }))
  );

  showFeedbackModal = signal(false);
  modalType = signal<'success' | 'error' | 'warning'>('success');
  modalMessage = signal('');

  private pendingSubmission = false;
  private pendingUpdate = false;

  readonly creditPurposeOptions = [
    'Capital de trabajo',
    'Compra de mercadería',
    'Mejora de negocio',
    'Compra de activo fijo',
    'Pago de deuda',
    'Vivienda',
    'Educación',
    'Salud',
    'Consumo personal',
    'Otro',
  ];

  assignedEmployee = '';
  requestDate: Date | null = null;
  requestedAmount: number | null = null;
  approvedAmount: number | null = null;
  creditPurpose = '';
  term: number | null = null;
  paymentFrequency = '';
  installments = 0;
  estimatedInstallmentValue = 0;

  protected get isCreditViable(): boolean {
    if (!this.quantitativeEvaluation) return false;

    return this.estimatedInstallmentValue <=
      Number(this.quantitativeEvaluation.paymentCapacity ?? 0);
  }

  protected get paymentDifference(): number {
    if (!this.quantitativeEvaluation) return 0;

    return Number(this.quantitativeEvaluation.paymentCapacity ?? 0)
      - this.estimatedInstallmentValue;
  }

  readonly paymentFrequencyOptions = [
    { label: 'Semanal', value: 'Semanal', factor: 4 },
    { label: 'Quincenal', value: 'Quincenal', factor: 2 },
    { label: 'Mensual', value: 'Mensual', factor: 1 },
    { label: 'Bimestral', value: 'Bimestral', factor: 0.5 }
  ];
  interestRate: number | null = null;
  observations = '';
  protected readonly showChargesStep = signal(false);
  protected readonly showGuaranteesStep = signal(false);
  protected readonly showQualitativeStep = signal(true);

  protected readonly activeGuaranteeDetailItem = signal<GuaranteeItem | null>(null);
  protected readonly guaranteeTypeOptions = ['Inmueble', 'Vehiculo', 'Terreno', 'Maquinaria', 'Inventario', 'Otro'];
  protected readonly guaranteeDetailTypeOptions = ['Escritura', 'Avalúo', 'Factura', 'Tarjeta de circulación', 'Contrato', 'Otro'];

  private readonly getCreditParametersApi = inject(GetCreditParametersApi);
  private readonly getAllEmployeesApi = inject(GetAllEmployeesApi);

  creditTypes: CreditType[] = [];
  operatingExpenses: OperatingExpense[] = [];
  selectedCreditTypeId: number | null = null;
  selectedOperatingExpenses: number[] = [];

  selectedQualitativeEvaluationId: number | null = null;

  protected expandedQualitativeEvaluationId = signal<number | null>(null);

  protected toggleQualitativeDetail(id: number): void {
    this.expandedQualitativeEvaluationId.set(
      this.expandedQualitativeEvaluationId() === id ? null : id
    );
  }

  private readonly creditService = inject(CreditService);

  selectedGuarantees = signal<{
    assetId: number;
    warrantyType: string;
    detailType: string;
    description: string;
    referenceDocument: File;
  }[]>([]);

  protected readonly Math = Math;

  protected readonly totalGuaranteeValue = computed(() => {
    let total = 0;

    for (const guarantee of this.selectedGuarantees()) {
      const asset = this.assets.find(a => a.assetId === guarantee.assetId);
      if (asset?.estimatedValue) {
        total += asset.estimatedValue;
      }
    }

    return total;
  });

  protected readonly guaranteeCoveragePercentage = computed(() => {
    if (!this.requestedAmount || this.requestedAmount <= 0) return 0;
    return (this.totalGuaranteeValue() / this.requestedAmount) * 100;
  });

  protected readonly isGuaranteeCoverageSufficient = computed(() => {
    return this.totalGuaranteeValue() >= (this.requestedAmount || 0);
  });

  protected readonly coverageWarningMessage = computed(() => {
    if (!this.requestedAmount) return '';

    const total = this.totalGuaranteeValue();
    const requested = this.requestedAmount;
    const deficit = requested - total;

    if (total >= requested) {
      return `✓ Cobertura suficiente: ${this.formatCurrency(total)} cubre el ${this.guaranteeCoveragePercentage().toFixed(1)}% del monto solicitado`;
    }

    return `⚠️ Cobertura insuficiente: Faltan ${this.formatCurrency(deficit)} (${(100 - this.guaranteeCoveragePercentage()).toFixed(1)}% del monto solicitado)`;
  });

  applyPreferentialRate = false;
  private isEditMode = false;

  ngOnInit(): void {
    if (this.initialQualitativeEvaluationId) {
      this.selectedQualitativeEvaluationId = this.initialQualitativeEvaluationId;
    }

    this.loadInitialData();
  }

  private loadInitialData(): void {
    this.isLoadingInitialData.set(true);

    // Cargar empleados y parámetros de crédito en paralelo
    forkJoin({
      employees: this.getAllEmployeesApi.execute(),
      creditParams: this.getCreditParametersApi.execute()
    }).pipe(
      finalize(() => {
        this.isLoadingInitialData.set(false);
      })
    ).subscribe({
      next: (result) => {
        const employeesData = Array.isArray(result.employees) ? result.employees : [];
        this.employees.set(employeesData);

        this.creditTypes = result.creditParams.creditTypes;
        this.operatingExpenses = result.creditParams.operatingExpenses;

        // Una vez que todos los datos están cargados, procesar edición si es necesario
        if (this.editMode && this.editData) {
          this.loadEditData();
        }

        if (this.selectedQualitativeEvaluationId && this.qualitativeEvaluations.length > 0) {
          // Verificar que el ID existe en la lista
          const exists = this.qualitativeEvaluations.some(
            e => e.qualitativeEvaluationId === this.selectedQualitativeEvaluationId
          );
          if (!exists && this.qualitativeEvaluations.length > 0) {
            // Si no existe, seleccionar la primera por defecto
            this.selectedQualitativeEvaluationId = this.qualitativeEvaluations[0].qualitativeEvaluationId;
          }
        }
      },
      error: (err) => {
        console.error('Error cargando datos iniciales:', err);
        this.employeesError.set('Error al cargar datos necesarios');

        // Intentar cargar datos de edición aunque haya error parcial
        if (this.editMode && this.editData) {
          this.loadEditData();
        }
      }
    });
  }

  private loadEditData(): void {
    this.isEditMode = true;

    // Cargar datos de la solicitud
    this.assignedEmployee = this.editData?.creditOfficerName ?
      this.getEmployeeIdByName(this.editData.creditOfficerName) : '';
    this.requestDate = this.editData?.applicationDate ? new Date(this.editData.applicationDate) : null;
    this.requestedAmount = this.editData?.amountRequested ?? null;
    this.approvedAmount = this.editData?.amountApproved ?? null;
    this.creditPurpose = this.editData?.purposeCredit ?? '';
    this.observations = this.editData?.observation ?? '';
    this.term = this.editData?.deadline ?? null;
    this.paymentFrequency = this.getPaymentFrequencyFromQuota(this.editData?.quotaNumber ?? 12);
    this.interestRate = this.editData?.interestRate ?? null;
    this.applyPreferentialRate = this.editData?.hasPreferentialRate ?? false;

    // Buscar el credit type ID
    if (this.editData?.creditTypeName) {
      const creditType = this.creditTypes.find(ct => ct.typeName === this.editData?.creditTypeName);
      if (creditType) {
        this.selectedCreditTypeId = creditType.creditTypeId;
      }
    }

    // Cargar gastos operativos seleccionados
    if (this.editData?.operatingExpenses?.length) {
      this.selectedOperatingExpenses = this.editData.operatingExpenses.map(e =>
        this.operatingExpenses.find(oe => oe.name === e.expenseName)?.operatingExpenseId ?? 0
      ).filter(id => id > 0);
    }

    // Cargar garantías existentes
    if (this.editData?.warranties?.length) {
      this.editData.warranties.forEach(warranty => {
        const existingAsset = this.assets.find(a => a.assetId === warranty.assetId);
        if (existingAsset && !this.selectedGuarantees().some(g => g.assetId === warranty.assetId)) {
          // No podemos recrear el File, pero marcamos como existente
          this.selectedGuarantees.update(current => [...current, {
            assetId: warranty.assetId,
            warrantyType: warranty.guaranteeType,
            detailType: warranty.detailType,
            description: warranty.detailDescription,
            referenceDocument: new File([], warranty.referenceDocument || '')
          }]);
        }
      });
    }

    if (this.editData?.creditEvaluationId && this.editData.creditEvaluationId > 0) {
      this.selectedQualitativeEvaluationId = this.editData.creditEvaluationId;
    } else if (this.qualitativeEvaluations.length > 0) {
      this.selectedQualitativeEvaluationId = this.qualitativeEvaluations[0].qualitativeEvaluationId;
    }

    // Recalcular cuotas
    setTimeout(() => this.calculateInstallments(), 100);
  }

  // Método auxiliar para obtener employee ID
  private getEmployeeIdByName(name: string): string {
    console.log('Empleados disponibles:', this.employeesList());
    const employee = this.employeesList().find(e => e.name === name);
    console.log('Buscando ID para empleado:', name, 'Encontrado:', employee);
    return employee?.id || '';
  }

  // Método auxiliar para obtener frecuencia de pago
  private getPaymentFrequencyFromQuota(quotaNumber: number): string {
    // Asume que quotaNumber ya viene calculado
    if (quotaNumber % 4 === 0 && quotaNumber <= 48) return 'Semanal';
    if (quotaNumber % 2 === 0 && quotaNumber <= 24) return 'Quincenal';
    if (quotaNumber <= 12) return 'Mensual';
    return 'Mensual';
  }

  onCreditTypeChange(): void {
    const selected = this.creditTypes.find(
      ct => ct.creditTypeId === this.selectedCreditTypeId
    );

    if (selected) {
      this.interestRate = this.applyPreferentialRate
        ? selected.preferentialInterestRate!
        : selected.interestRate;

      this.calculateInstallments();
    }
  }

  onPreferentialRateChange(): void {
    const selected = this.creditTypes.find(
      ct => ct.creditTypeId === this.selectedCreditTypeId
    );

    if (!selected) return;

    this.interestRate = this.applyPreferentialRate
      ? selected.preferentialInterestRate!
      : selected.interestRate;

    this.calculateInstallments();
  }

  protected goToGuaranteesStep(form: any): void {
    if (form.invalid) {
      form.control.markAllAsTouched();
      return;
    }

    this.showGuaranteesStep.set(true);
    this.stepChange.emit('garantias');
  }

  protected goToCreditRequestStep(): void {
    this.showGuaranteesStep.set(false);
    this.stepChange.emit('solicitud');
  }

  protected getGuaranteeTypeLabel(item: GuaranteeItem): string {
    return item.type;
  }

  protected openGuaranteeDetailModal(item: PicCustomerAsset): void {
    const guaranteeItem: GuaranteeItem = {
      assetId: item.assetId,
      type: '',
      description: item.item || '',
      estimatedValue: item.estimatedValue ?? 0,
      status: 'Pendiente',
      note: '',
      detailType: '',
      detailDescription: '',
      detailFileName: ''
    };

    this.activeGuaranteeDetailItem.set(guaranteeItem);
  }

  protected closeGuaranteeDetailModal(): void {
    this.activeGuaranteeDetailItem.set(null);
  }

  protected onGuaranteeDetailFileSelected(event: Event): void {
    const item = this.activeGuaranteeDetailItem();
    const input = event.target as HTMLInputElement | null;
    const file = input?.files?.[0] ?? null;

    if (!item || !file) return;

    item.detailFileName = file.name;

    (item as any).file = file;
  }

  protected canSaveGuaranteeDetail(item: GuaranteeItem): boolean {
    return !!item.type.trim() &&
      !!item.detailType.trim() &&
      !!item.detailDescription.trim() &&
      !!item.detailFileName.trim();
  }

  protected saveGuaranteeDetail(): void {
    const item = this.activeGuaranteeDetailItem();
    if (!item || !this.canSaveGuaranteeDetail(item)) return;

    const file = (item as any).file as File;
    if (!file) return;

    const newGuarantee = {
      assetId: item.assetId,
      warrantyType: item.type,
      detailType: item.detailType,
      description: item.detailDescription,
      referenceDocument: file
    };

    this.selectedGuarantees.update(current => [...current, newGuarantee]);

    this.closeGuaranteeDetailModal();
  }

  onCancel() {
    this.cancel.emit();
  }

  onSubmit() {
    if (this.isEditMode) {
      this.updateCreditRequest();
      return;
    }

    if (!this.selectedGuarantees().length) {
      this.openModal('error', 'Debe agregar al menos una garantía');
      return;
    }

    if (!this.isGuaranteeCoverageSufficient()) {
      const deficit = (this.requestedAmount || 0) - this.totalGuaranteeValue();
      const warningMessage =
        `⚠️ ADVERTENCIA: Cobertura de garantías insuficiente\n\n` +
        `Total garantías: ${this.formatCurrency(this.totalGuaranteeValue())}\n` +
        `Monto solicitado: ${this.formatCurrency(this.requestedAmount || 0)}\n` +
        `Déficit: ${this.formatCurrency(deficit)} (${(100 - this.guaranteeCoveragePercentage()).toFixed(1)}%)\n\n` +
        `Si continúa, la solicitud será marcada como "RECHAZADA" debido a garantía insuficiente.\n\n` +
        `¿Desea continuar de todas formas?`;

      this.openWarningModal(warningMessage, () => {
        this.proceedWithSubmission();
      });
      return;
    }

    this.proceedWithSubmission();
  }

  private proceedWithSubmission(): void {
    const payload: CreateCreditRequestPayload = {
      employeeId: Number(this.assignedEmployee),
      customerId: this.customerId,
      qualitativeEvaluationId: Number(this.selectedQualitativeEvaluationId),
      creditTypeId: Number(this.selectedCreditTypeId),
      amountRequested: Number(this.requestedAmount),
      creditPurpose: this.creditPurpose,
      observations: this.observations || '',
      maxFeePayment: Number(this.quantitativeEvaluation?.paymentCapacity ?? 0),
      deadLine: Number(this.term),
      paymentFrequency: this.paymentFrequency,
      quotaNumber: Number(this.installments),
      hasPreferentialRate: this.applyPreferentialRate,
      operatingExpenseIds: this.selectedOperatingExpenses,
      assetDetails: this.selectedGuarantees()
    };

    this.creditService.createCreditRequest(payload).subscribe({
      next: (res) => {
        const successMessage = !this.isGuaranteeCoverageSufficient()
          ? 'Solicitud de crédito creada pero marcada como RECHAZADA por garantía insuficiente'
          : 'Solicitud de crédito creada correctamente';
        this.openModal('success', successMessage);
        this.save.emit(res);
        this.resetForm();
      },
      error: (err) => {
        console.error(err);
        this.openModal('error', 'Ocurrió un error al crear la solicitud');
      }
    });
  }

  private updateCreditRequest(): void {
    if (!this.selectedGuarantees().length) {
      this.openModal('error', 'Debe agregar al menos una garantía');
      return;
    }

    if (!this.isGuaranteeCoverageSufficient()) {
      const deficit = (this.requestedAmount || 0) - this.totalGuaranteeValue();
      const warningMessage =
        `Cobertura de garantías insuficiente\n\n` +
        `Total garantías: ${this.formatCurrency(this.totalGuaranteeValue())}\n` +
        `Monto solicitado: ${this.formatCurrency(this.requestedAmount || 0)}\n` +
        `Déficit: ${this.formatCurrency(deficit)} (${(100 - this.guaranteeCoveragePercentage()).toFixed(1)}%)\n\n` +
        `Si continúa, la solicitud será marcada como "RECHAZADA" debido a garantía insuficiente.\n\n` +
        `¿Desea continuar de todas formas?`;

      this.openWarningModal(warningMessage, () => {
        this.proceedWithUpdate();
      });
      return;
    }

    this.proceedWithUpdate();
  }

  private proceedWithUpdate(): void {
    const originalWarrantyIds = this.editData?.warranties?.map(w => w.warrantyId) || [];
    const currentGuaranteeAssetIds = this.selectedGuarantees().map(g => g.assetId);

    const removeWarrantyIds = this.editData?.warranties
      ?.filter(w => !currentGuaranteeAssetIds.includes(w.assetId))
      .map(w => w.warrantyId) || [];

    const originalGuaranteeAssetIds = this.editData?.warranties?.map(w => w.assetId) || [];
    const newAssetDetails = this.selectedGuarantees()
      .filter(g => !originalGuaranteeAssetIds.includes(g.assetId))
      .map(g => ({
        assetId: g.assetId,
        warrantyType: g.warrantyType,
        detailType: g.detailType,
        description: g.description,
        referenceDocument: g.referenceDocument
      }));

    const payload: UpdateCreditRequestPayload = {
      applicationId: this.editData!.applicationId,
      employeeId: Number(this.assignedEmployee),
      creditTypeId: Number(this.selectedCreditTypeId),
      amountRequested: Number(this.requestedAmount),
      creditPurpose: this.creditPurpose,
      observations: this.observations || '',
      maxFeePayment: Number(this.quantitativeEvaluation?.paymentCapacity ?? 0),
      deadLine: Number(this.term),
      paymentFrequency: this.paymentFrequency,
      quotaNumber: Number(this.installments),
      hasPreferentialRate: this.applyPreferentialRate,
      operatingExpenseIds: this.selectedOperatingExpenses,
      newAssetDetails: newAssetDetails.length > 0 ? newAssetDetails : undefined,
      removeWarrantyIds: removeWarrantyIds.length > 0 ? removeWarrantyIds : undefined
    };

    this.isLoadingInitialData.set(true);

    this.creditService.updateCreditRequest(payload).subscribe({
      next: () => {
        this.isLoadingInitialData.set(false);
        const successMessage = !this.isGuaranteeCoverageSufficient()
          ? 'Solicitud actualizada pero marcada como RECHAZADA por garantía insuficiente'
          : 'Solicitud actualizada correctamente';
        this.openModal('success', successMessage);
        setTimeout(() => {
          this.editComplete.emit();
        }, 1500);
      },
      error: (err) => {
        this.isLoadingInitialData.set(false);
        console.error('Error al actualizar la solicitud:', err);
        this.openModal('error', 'Ocurrió un error al actualizar la solicitud');
      }
    });
  }

  private openWarningModal(message: string, onConfirm: () => void) {
    this.modalType.set('warning');
    this.modalMessage.set(message);
    this.showFeedbackModal.set(true);

    // Guardar el callback para ejecutarlo después
    this.pendingSubmission = true;
    (window as any).warningCallback = onConfirm;
  }

  private resetForm(): void {
    this.assignedEmployee = '';
    this.requestDate = null;
    this.requestedAmount = null;
    this.creditPurpose = '';
    this.term = null;
    this.installments = 0;
    this.paymentFrequency = 'Mensual';
    this.observations = '';
    this.selectedGuarantees.set([]);
  }

  protected formatCurrency(value: number): string {
    return new Intl.NumberFormat('es-NI', {
      style: 'currency',
      currency: 'NIO',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(value);
  }

  private openModal(type: 'success' | 'error', message: string) {
    this.modalType.set(type);
    this.modalMessage.set(message);
    this.showFeedbackModal.set(true);
  }

  closeFeedbackModal(confirmed?: boolean) {
    this.showFeedbackModal.set(false);

    if (confirmed && this.modalType() === 'warning') {
      if (this.pendingSubmission) {
        (window as any).warningCallback?.();
        this.pendingSubmission = false;
        delete (window as any).warningCallback;
      }
    }

    this.modalType.set('success');
    this.modalMessage.set('');
  }

  protected calculateInstallments(): void {
    if (!this.term || this.term <= 0) {
      this.installments = 0;
      this.estimatedInstallmentValue = 0;
      return;
    }

    const frequency = this.paymentFrequencyOptions.find(
      f => f.value === this.paymentFrequency
    );

    if (!frequency) {
      this.installments = 0;
      this.estimatedInstallmentValue = 0;
      return;
    }

    this.installments = Math.round(this.term * frequency.factor);

    // -------------------------
    // CALCULAR VALOR CUOTA
    // -------------------------
    if (
      !this.requestedAmount ||
      !this.interestRate ||
      this.installments <= 0
    ) {
      this.estimatedInstallmentValue = 0;
      return;
    }

    const principal = Number(this.requestedAmount);

    // tasa mensual -> convertir a decimal
    const monthlyRate = Number(this.interestRate) / 100;

    // tasa por periodo según frecuencia
    const periodicRate = monthlyRate / frequency.factor;

    const n = this.installments;

    // fórmula francesa
    if (periodicRate > 0) {
      const factorValue = Math.pow(1 + periodicRate, n);

      const payment =
        principal *
        ((periodicRate * factorValue) / (factorValue - 1));

      this.estimatedInstallmentValue = Number(payment.toFixed(2));
    } else {
      this.estimatedInstallmentValue = Number(
        (principal / n).toFixed(2)
      );
    }
  }

  protected goToChargesStep(form: any): void {
    if (form.invalid) {
      form.control.markAllAsTouched();
      return;
    }

    this.showChargesStep.set(true);
    this.stepChange.emit('cargos');
  }

  protected goToRequestForm(): void {
    if (!this.selectedQualitativeEvaluationId) {
      this.openModal('error', 'Debe seleccionar una evaluación cualitativa');
      return;
    }

    this.showQualitativeStep.set(false);
    this.stepChange.emit('solicitud');
  }

  protected goBackToQualitativeStep(): void {
    this.showQualitativeStep.set(true);
    this.showChargesStep.set(false);
    this.showGuaranteesStep.set(false);
  }

  protected goToRequestStepFromCharges(): void {
    this.showChargesStep.set(false);
    this.stepChange.emit('solicitud');
  }

  protected goToGuaranteesFromCharges(): void {
    this.showChargesStep.set(false);
    this.showGuaranteesStep.set(true);
    this.stepChange.emit('garantias');
  }

  protected goToChargesFromGuarantees(): void {
    this.showGuaranteesStep.set(false);
    this.showChargesStep.set(true);
    this.stepChange.emit('cargos');
  }

  protected toggleOperatingExpense(expenseId: number): void {
    const exists = this.selectedOperatingExpenses.includes(expenseId);

    if (exists) {
      this.selectedOperatingExpenses =
        this.selectedOperatingExpenses.filter(id => id !== expenseId);
    } else {
      this.selectedOperatingExpenses = [
        ...this.selectedOperatingExpenses,
        expenseId
      ];
    }
  }

  protected isExpenseSelected(expenseId: number): boolean {
    return this.selectedOperatingExpenses.includes(expenseId);
  }

  protected isAssetSelectedAsGuarantee(assetId: number): boolean {
    return this.selectedGuarantees().some(g => g.assetId === assetId);
  }

  protected getGuaranteeTypeForAsset(assetId: number): string | null {
    const guarantee = this.selectedGuarantees().find(g => g.assetId === assetId);
    return guarantee?.warrantyType || null;
  }

  protected formatDate(date: string | null | undefined): string {
    if (!date) return 'Sin fecha';
    return new Date(date).toLocaleDateString('es-NI');
  }
}
