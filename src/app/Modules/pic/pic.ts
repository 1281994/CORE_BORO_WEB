import { ChangeDetectionStrategy, Component, OnDestroy, computed, effect, inject, input, signal } from '@angular/core';
import { CreditRequestFormComponent } from '../credit/pages/form/form';
import { ActionsMenuComponent } from '../../Shared/actions-menu/actions-menu';
import { HttpErrorResponse } from '@angular/common/http';
import { GoogleMapsModule } from '@angular/google-maps';
import { BreadcrumbItem, Breadcrumbs } from '../../Shared/breadcrumbs/breadcrumbs';
import {
  MacroCriterionBySourceResponse,
  MacroCriterionDetailBySourceResponse,
  PicCustomerAsset,
  PicCustomerAssetEvaluation,
  PicCustomerAssetEvaluationDetail,
  PicCustomerItem,
  PicCustomerQualitativeEvaluation,
  PicCustomerQualitativeEvaluationDetail,
  PicQualitativeEvaluationGroup,
  PicCustomerQuantitativeEvaluation,
  PicCustomerQuantitativeEvaluationDetail,
  PicCustomerReference,
  SourceAnalysisResponse,
} from './Models/pic.types';
import { PicService } from './Services/pic.service';
import { PicPdfService } from './Services/pic-pdf.service';
import { PicUpdateCustomerForm } from './Page/pic-update-customer-form';
import { Loader } from '../../components/loader/loader';
import { GetKinshipsApi } from '../pending-requests/Services/get-kinships.api';

const envGoogleMapsApiKey = import.meta.env.NG_APP_GOOGLE_MAPS_API_KEY?.trim() ?? 'AIzaSyDj4p3Zetw-Yts4wFk1eBD_gQI0SZtZfUE';

@Component({
  selector: 'app-pic',
  standalone: true,
  imports: [Breadcrumbs, GoogleMapsModule, PicUpdateCustomerForm, Loader, CreditRequestFormComponent, ActionsMenuComponent],
  templateUrl: './page/pic.html',
  styleUrl: './page/pic.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Pic implements OnDestroy {
  private readonly picService = inject(PicService);
  private readonly picPdfService = inject(PicPdfService);
  private readonly getKinshipsApi = inject(GetKinshipsApi);
  private readonly fallbackMapCenter: google.maps.LatLngLiteral = { lat: 12.136389, lng: -86.251389 };
  private readonly googleMapsScriptId = 'google-maps-script';
  private readonly cordobaFormatter = new Intl.NumberFormat('es-NI', {
    style: 'currency',
    currency: 'NIO',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  readonly branch = input<string | null>(null);

  protected readonly isLoading = signal(false);
  protected readonly loadErrorMessage = signal('');
  protected readonly customers = signal<PicCustomerItem[]>([]);
  protected readonly totalItems = signal(0);
  protected readonly totalPages = signal(1);
  protected readonly currentPage = signal(1);
  protected readonly pageSize = signal(10);
  protected readonly isFromCache = signal(false);
  protected readonly selectedCustomer = signal<PicCustomerItem | null>(null);
  protected readonly customerToEdit = signal<PicCustomerItem | null>(null);
  protected readonly creditRequestCustomer = signal<PicCustomerItem | null>(null);
  protected readonly creditRequestStep = signal<'solicitud' | 'garantias' | 'cargos'>('solicitud');
  protected readonly downloadingReportCustomerId = signal<number | null>(null);
  protected readonly reportDownloadError = signal('');
  protected readonly isBusy = computed(() => this.isLoading() || this.downloadingReportCustomerId() !== null);
  protected readonly breadcrumbItems = computed<BreadcrumbItem[]>(() => {
    const customer = this.creditRequestCustomer();

    if (customer) {
      return [
        { label: 'Inicio', href: '/home' },
        { label: 'Cartera y operaciones', href: '/home' },
        { label: 'Clientes', href: '/home' },
        { label: 'Completar solicitud', href: '/home' },
        { label: this.creditRequestStep() === 'garantias' ? 'Garantías' : 'Solicitud' },
      ];
    }

    return [
      { label: 'Inicio', href: '/home' },
      { label: 'Cartera y operaciones', href: '/home' },
      { label: 'Clientes' },
    ];
  });
  /** Etiquetas de parentesco (Kinship/Get-Kinships) por id para referencias personales. */
  private readonly kinshipLabelById = signal(new Map<number, string>());

  private bodyOverflowBeforeLock: string | null = null;
  private htmlOverflowBeforeLock: string | null = null;
  private readonly branchWatcher = effect(
    () => {
      const branch = this.branch();
      this.currentPage.set(1);
      this.loadCustomers(branch);
    },
    { allowSignalWrites: true }
  );
  private readonly backgroundScrollLockWatcher = effect(() => {
    const shouldLockBackground = this.selectedCustomer() !== null || this.customerToEdit() !== null;
    this.toggleBackgroundScroll(shouldLockBackground);
  });
  protected readonly isMapReady = signal(false);
  protected readonly mapLoadError = signal('');
  protected readonly mapZoom = signal(16);
  protected readonly mapOptions = computed<google.maps.MapOptions>(() => ({
    streetViewControl: false,
    fullscreenControl: false,
    mapTypeControl: false,
    clickableIcons: false,
  }));
  protected readonly selectedCustomerMapPoint = computed<google.maps.LatLngLiteral | null>(() => {
    const customer = this.selectedCustomer();
    if (!customer) {
      return null;
    }

    const coordinates = this.getCommerceCoordinates(customer);
    if (!coordinates) {
      return null;
    }

    return { lat: coordinates.latitude, lng: coordinates.longitude };
  });
  protected readonly mapCenter = computed<google.maps.LatLngLiteral>(() => this.selectedCustomerMapPoint() ?? this.fallbackMapCenter);

  protected readonly rangeStart = computed(() => {
    const total = this.totalItems();
    if (total === 0) {
      return 0;
    }

    return (this.currentPage() - 1) * this.pageSize() + 1;
  });

  protected readonly rangeEnd = computed(() => {
    const total = this.totalItems();
    if (total === 0) {
      return 0;
    }

    const pageStart = (this.currentPage() - 1) * this.pageSize();
    return Math.min(pageStart + this.customers().length, total);
  });

  constructor() {
    this.loadGoogleMapsApi();
    this.loadKinshipCatalog();
  }

  ngOnDestroy(): void {
    this.toggleBackgroundScroll(false);
  }
  protected reloadCustomers(): void {
    this.loadCustomers(this.branch());
  }

  protected openCustomerEdit(customer: PicCustomerItem): void {
    this.selectedCustomer.set(null);
    this.customerToEdit.set(customer);
  }

  protected closeCustomerEdit(): void {
    this.customerToEdit.set(null);
  }

  protected handleCustomerUpdated(): void {
    this.closeCustomerEdit();
    this.loadCustomers(this.branch());
  }

  protected setPage(page: number): void {
    if (this.isLoading()) {
      return;
    }

    if (page < 1 || page > this.totalPages()) {
      return;
    }

    this.currentPage.set(page);
    this.loadCustomers(this.branch());
  }

  protected setPageSize(size: number): void {
    this.pageSize.set(Number(size));
    this.currentPage.set(1);
    this.loadCustomers(this.branch());
  }

  protected openCustomerDetail(customer: PicCustomerItem): void {
    this.selectedCustomer.set(customer);
    this.reportDownloadError.set('');
  }

  protected closeCustomerDetail(): void {
    this.selectedCustomer.set(null);
  }

  protected openCreditRequest(customer: PicCustomerItem): void {
    this.selectedCustomer.set(null);
    this.customerToEdit.set(null);
    this.creditRequestStep.set('solicitud');
    this.creditRequestCustomer.set(customer);
  }

  protected closeCreditRequest(): void {
    this.creditRequestStep.set('solicitud');
    this.creditRequestCustomer.set(null);
  }

  protected handleCreditRequestStepChange(step: 'solicitud' | 'garantias' | 'cargos'): void {
    this.creditRequestStep.set(step);
  }

  protected handleCreditRequestSave(_data: unknown): void {
    this.closeCreditRequest();
  }

  protected async downloadCustomerPicReport(customer: PicCustomerItem): Promise<void> {
    if (!customer.customerId || this.downloadingReportCustomerId() !== null) {
      return;
    }

    this.reportDownloadError.set('');
    this.downloadingReportCustomerId.set(customer.customerId);

    try {
      await this.picPdfService.downloadCustomerReport(this.withResolvedKinshipLabels(customer));
    } catch {
      this.reportDownloadError.set('No fue posible generar el PDF del cliente en este momento.');
    } finally {
      this.downloadingReportCustomerId.set(null);
    }
  }

  protected getPrimaryPhone(customer: PicCustomerItem): string {
    return customer.phoneNumbers[0] ?? '-';
  }

  /** Columna listado: nombre de negocio, tipo y Formal/Informal si vienen en el GET. */
  protected getCommerceSummaryColumn(customer: PicCustomerItem): string {
    const name = customer.commerceName?.trim();
    const typeOrCategory = (customer.commerceType ?? customer.commerceCategory)?.trim();
    const formalidad = customer.commerceBusinessType?.trim();
    let core = '-';
    if (name && typeOrCategory) {
      core = `${name} (${typeOrCategory})`;
    } else {
      core = name ?? typeOrCategory ?? '-';
    }
    if (formalidad && core !== '-') {
      return `${core} · ${formalidad}`;
    }
    return core;
  }

  protected getKinshipDisplay(reference: PicCustomerReference): string {
    return this.resolveKinshipForExport(reference) ?? '-';
  }

  private resolveKinshipForExport(reference: PicCustomerReference): string | null {
    const text = reference.kinship?.trim();
    if (text) {
      return text;
    }

    if (reference.kinshipId !== null && reference.kinshipId !== undefined && Number.isFinite(reference.kinshipId)) {
      const label = this.kinshipLabelById().get(reference.kinshipId);
      return label ?? `Parentesco (ID ${reference.kinshipId})`;
    }

    return null;
  }

  private withResolvedKinshipLabels(customer: PicCustomerItem): PicCustomerItem {
    return {
      ...customer,
      personalReferences: customer.personalReferences.map((reference) => ({
        ...reference,
        kinship: this.resolveKinshipForExport(reference),
      })),
    };
  }

  private loadKinshipCatalog(): void {
    this.getKinshipsApi.execute().subscribe({
      next: (payload) => {
        const rows = this.normalizeKinshipCatalogPayload(payload);
        const map = new Map<number, string>();
        for (const row of rows) {
          map.set(row.id, row.label);
        }

        this.kinshipLabelById.set(map);
      },
      error: () => {
        this.kinshipLabelById.set(new Map());
      },
    });
  }

  private normalizeKinshipCatalogPayload(payload: unknown): Array<{ id: number; label: string }> {
    const rawItems = Array.isArray(payload) ? payload : this.toArray(payload);
    const mapped = rawItems
      .filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
      .map((row) => {
        const id = Number(row['kinshipId'] ?? row['KinshipId'] ?? row['id'] ?? row['Id'] ?? 0);
        const label = String(
          row['relationship'] ??
          row['Relationship'] ??
          row['name'] ??
          row['Name'] ??
          row['description'] ??
          row['Description'] ??
          ''
        ).trim();
        const active = row['status'] ?? row['Status'];
        const isActive = active === undefined || active === null || active === true;
        return { id: Math.trunc(id), label, isActive };
      })
      .filter((x) => Number.isFinite(x.id) && x.id > 0 && x.label.length > 0 && x.isActive)
      .map(({ id, label }) => ({ id, label }));

    const seen = new Map<number, { id: number; label: string }>();
    for (const row of mapped) {
      if (!seen.has(row.id)) {
        seen.set(row.id, row);
      }
    }

    return [...seen.values()].sort((a, b) => a.id - b.id);
  }

  protected formatDate(value: string | null): string {
    if (!value) {
      return 'N/A';
    }

    const parsedDate = this.parseBackendDate(value);
    if (!parsedDate) {
      return value;
    }

    return new Intl.DateTimeFormat('es-NI', {
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(parsedDate);
  }

  protected getStatusLabel(status: PicCustomerItem['status']): string {
    if (status === null || status === undefined) {
      return '-';
    }

    if (typeof status === 'boolean') {
      return status ? 'Activo' : 'Inactivo';
    }

    return String(status);
  }

  protected getBooleanStatusLabel(status: boolean | null): string {
    if (status === null || status === undefined) {
      return '-';
    }

    return status ? 'Activo' : 'Inactivo';
  }

  protected getText(value: string | null): string {
    if (!value) {
      return '-';
    }

    return this.stripCreditEvaluationAppreciationPrefix(value);
  }

  /** Quita el prefijo técnico [CE:batchId|tag] que Core guarda en appreciation_analysis. */
  protected stripCreditEvaluationAppreciationPrefix(value: string): string {
    const trimmed = value.trim();
    if (!trimmed.startsWith('[')) {
      return trimmed;
    }

    const closingBracket = trimmed.indexOf(']');
    if (closingBracket < 0) {
      return trimmed;
    }

    const remainder = trimmed.slice(closingBracket + 1).trimStart();
    return remainder.length > 0 ? remainder : trimmed;
  }

  protected getEvaluationFunctionLabel(value: number | null): string {
    if (value === 1) {
      return 'Ingreso';
    }

    if (value === 2) {
      return 'Egreso';
    }

    return '-';
  }

  protected formatCordobas(value: number | null): string {
    if (value === null || value === undefined || !Number.isFinite(value)) {
      return '-';
    }

    return this.cordobaFormatter.format(value);
  }

  protected formatQualitativeWeightPercent(value: number | null): string {
    if (value === null || value === undefined || !Number.isFinite(value)) {
      return '-';
    }

    return `${value.toFixed(2)}%`;
  }

  protected formatQualitativeValuation(value: number | null): string {
    if (value === null || value === undefined || !Number.isFinite(value)) {
      return '-';
    }

    return value.toFixed(2);
  }

  protected getQualitativeEvaluationGroups(customer: PicCustomerItem): PicQualitativeEvaluationGroup[] {
    const items = customer.qualitativeEvaluations ?? [];
    if (items.length === 0) {
      return [];
    }

    const byKey = new Map<string, PicCustomerQualitativeEvaluation[]>();
    for (const evaluation of items) {
      const key = evaluation.batchKey ?? `id-${evaluation.qualitativeEvaluationId}`;
      const list = byKey.get(key) ?? [];
      list.push(evaluation);
      byKey.set(key, list);
    }

    let groups = Array.from(byKey.entries()).map(([key, evaluations]) =>
      this.buildQualitativeEvaluationGroup(key, evaluations),
    );

    // Solicitante + 2 referentes del mismo PIC suelen llegar con fechas o ids distintos.
    if (groups.length === items.length && items.length >= 2 && items.length <= 3) {
      groups = [this.buildQualitativeEvaluationGroup('pic-batch', items)];
    }

    return groups;
  }

  protected getQualitativeEvaluationSourceLabel(evaluation: PicCustomerQualitativeEvaluation): string {
    const sourceName = evaluation.sourcesAnalyses?.[0]?.sourceName?.trim();
    return sourceName || 'Fuente consultada';
  }

  protected openAssetEvidence(url: string | null): void {
    if (!url) {
      return;
    }

    if (!this.isSafeExternalUrl(url)) {
      return;
    }

    window.open(url, '_blank', 'noopener,noreferrer');
  }

  protected getCommerceMapExternalUrl(customer: PicCustomerItem): string | null {
    const coordinates = this.getCommerceCoordinates(customer);
    if (!coordinates) {
      return null;
    }

    const lat = coordinates.latitude.toFixed(6);
    const lon = coordinates.longitude.toFixed(6);
    return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=16/${lat}/${lon}`;
  }

  private loadCustomers(branchName?: string | null): void {
    this.isLoading.set(true);
    this.loadErrorMessage.set('');

    this.picService.getAllCustomers(this.currentPage(), this.pageSize(), branchName).subscribe({
      next: (response) => {
        this.isLoading.set(false);
        const items = this.toArray(this.pickValue(response, 'items', 'Items'));
        this.customers.set(this.normalizeCustomers(items));
        this.totalItems.set(response.totalItems ?? 0);
        this.totalPages.set(Math.max(response.totalPages ?? 1, 1));
        this.currentPage.set(response.currentPage ?? this.currentPage());
        if (typeof response.pageSize === 'number' && Number.isFinite(response.pageSize) && response.pageSize > 0) {
          this.pageSize.set(response.pageSize);
        }
        this.isFromCache.set(Boolean(response.isFromCache));
      },
      error: (error: HttpErrorResponse) => {
        this.isLoading.set(false);
        this.customers.set([]);
        this.totalItems.set(0);
        this.totalPages.set(1);
        this.isFromCache.set(false);
        this.loadErrorMessage.set(
          error.status === 0
            ? 'No se pudo conectar con el servidor para cargar clientes.'
            : 'No fue posible obtener la lista de clientes.'
        );
      },
    });
  }

  private normalizeCustomers(items: unknown[]): PicCustomerItem[] {
    return items
      .filter((item) => typeof item === 'object' && item !== null)
      .map((item) => {
        const source = item as Record<string, unknown>;
        const personalReferences = this.normalizePersonalReferences(this.pickValue(source, 'personalReferences', 'PersonalReferences'));
        const assets = this.normalizeAssets(this.pickValue(source, 'assets', 'Assets'));
        const assetEvaluations = this.normalizeAssetEvaluations(this.pickValue(source, 'assetEvaluations', 'AssetEvaluations'));
        const qualitativeEvaluations = this.normalizeQualitativeEvaluations(
          this.pickValue(source, 'qualitativeEvaluations', 'QualitativeEvaluations', 'qualitativeEvaluation', 'QualitativeEvaluation')
        );
        const quantitativeEvaluations = this.normalizeQuantitativeEvaluations(
          this.pickValue(source, 'quantitativeEvaluations', 'QuantitativeEvaluations', 'quantitativeEvaluation', 'QuantitativeEvaluation')
        );

        return {
          customerId: Number(this.pickValue(source, 'customerId', 'CustomerId') ?? 0),
          fullName: this.toNullableString(this.pickValue(source, 'fullName', 'FullName')),
          identityCard: this.toNullableString(this.pickValue(source, 'identityCard', 'IdentityCard')),
          documentType: this.toNullableString(this.pickValue(source, 'documentType', 'DocumentType')),
          urlIdentityCardNumber: this.toNullableString(
            this.pickValue(
              source,
              'urlFrontIdentityCardNumber',
              'UrlFrontIdentityCardNumber',
              'urlIdentityCardNumber',
              'UrlIdentityCardNumber'
            )
          ),
          urlBackIdentityCardNumber: this.toNullableString(
            this.pickValue(
              source,
              'urlBackIdentityCardNumber',
              'UrlBackIdentityCardNumber',
              'UrlBackIdentityCardNumer'
            )
          ),
          commerceName: this.toNullableString(this.pickValue(source, 'commerceName', 'CommerceName')),
          commerceCategory: this.toNullableString(this.pickValue(source, 'commerceCategory', 'CommerceCategory')),
          areaName: this.toNullableString(this.pickValue(source, 'areaName', 'AreaName')),
          branchName: this.toNullableString(this.pickValue(source, 'branchName', 'BranchName')),
          phoneNumbers: this.toStringArray(this.pickValue(source, 'phoneNumbers', 'PhoneNumbers')),
          email: this.toNullableString(this.pickValue(source, 'email', 'Email')),
          maritalStatus: this.toNullableString(this.pickValue(source, 'maritalStatus', 'MaritalStatus')),
          maritalStatusId: this.toNullableNumber(this.pickValue(source, 'maritalStatusId', 'MaritalStatusId')),
          profession: this.toNullableString(this.pickValue(source, 'profession', 'Profession')),
          address: this.toNullableString(this.pickValue(source, 'address', 'Address')),
          nationality: this.toNullableString(this.pickValue(source, 'nationality', 'Nationality')),
          personType: this.toNullableString(this.pickValue(source, 'personType', 'PersonType')),
          createdAt: this.toNullableString(this.pickValue(source, 'createdAt', 'CreatedAt')),
          updatedAt: this.toNullableString(this.pickValue(source, 'updatedAt', 'UpdatedAt')),
          status: (this.pickValue(source, 'status', 'Status') as boolean | string | null) ?? null,
          commerceType: this.toNullableString(this.pickValue(source, 'commerceType', 'CommerceType')),
          commerceAddress: this.toNullableString(this.pickValue(source, 'commerceAddress', 'CommerceAddress')),
          commerceNote: this.toNullableString(this.pickValue(source, 'commerceNote', 'CommerceNote')),
          commerceLatitude: this.toNullableNumber(this.pickValue(source, 'commerceLatitude', 'CommerceLatitude')),
          commerceLongitude: this.toNullableNumber(this.pickValue(source, 'commerceLongitude', 'CommerceLongitude')),
          commerceBusinessType: this.toNullableString(this.pickValue(source, 'commerceBusinessType', 'CommerceBusinessType')),
          businessType: this.toNullableString(this.pickValue(source, 'businessType', 'BusinessType')),
          operatingTime: this.normalizeCommerceOperatingTime(
            this.pickValue(source, 'operatingTime', 'OperatingTime', 'commerceOperatingTime', 'CommerceOperatingTime')
          ),
          employeesNumber: this.toNullableNumber(
            this.pickValue(source, 'employeesNumber', 'EmployeesNumber', 'commerceEmployeesNumber', 'CommerceEmployeesNumber')
          ),
          personalReferences,
          assets,
          assetEvaluations,
          qualitativeEvaluations,
          quantitativeEvaluations,
        };
      });
  }

  private normalizePersonalReferences(value: unknown): PicCustomerReference[] {
    return this.toArray(value)
      .filter((item) => typeof item === 'object' && item !== null)
      .map((item) => {
        const source = item as Record<string, unknown>;
        return {
          identityCard: this.toNullableString(this.pickValue(source, 'identityCard', 'IdentityCard')),
          fullname: this.toNullableString(this.pickValue(source, 'fullname', 'fullName', 'FullName')),
          kinship: this.toNullableString(this.pickValue(source, 'kinship', 'Kinship', 'relationship', 'Relationship')),
          kinshipId: this.toNullableNumber(this.pickValue(source, 'kinshipId', 'KinshipId')),
          timeFriendship: this.toNullableString(this.pickValue(source, 'timeFriendship', 'TimeFriendship')),
          phone: this.toStringArray(this.pickValue(source, 'phone', 'Phone')),
          address: this.toNullableString(this.pickValue(source, 'address', 'Address')),
        };
      });
  }

  private normalizeAssets(value: unknown): PicCustomerAsset[] {
    return this.toArray(value)
      .filter((item) => typeof item === 'object' && item !== null)
      .map((item) => {
        const source = item as Record<string, unknown>;
        return {
          assetId: Number(this.pickValue(source, 'assetId', 'AssetId') ?? 0),
          warrantyId: Number(this.pickValue(source, 'warrantyId', 'WarrantyId') ?? 0),
          warrantyType: this.toNullableString(this.pickValue(source, 'warrantyType', 'WarrantyType')),
          warrantyNote: this.toNullableString(this.pickValue(source, 'warrantyNote', 'WarrantyNote')),
          heritageCode: this.toNullableString(this.pickValue(source, 'heritageCode', 'HeritageCode')),
          item: this.toNullableString(this.pickValue(source, 'item', 'Item')),
          brand: this.toNullableString(this.pickValue(source, 'brand', 'Brand')),
          model: this.toNullableString(this.pickValue(source, 'model', 'Model')),
          serialNumber: this.toNullableString(this.pickValue(source, 'serialNumber', 'SerialNumber')),
          color: this.toNullableString(this.pickValue(source, 'color', 'Color')),
          itemConditions: this.toNullableString(this.pickValue(source, 'itemConditions', 'ItemConditions')),
          observation: this.toNullableString(this.pickValue(source, 'observation', 'Observation')),
          purchasePrice: this.toNullableNumber(this.pickValue(source, 'purchasePrice', 'PurchasePrice')),
          estimatedValue: this.toNullableNumber(
            this.pickValue(source, 'estimatedValue', 'EstimatedValue', 'purchasePrice', 'PurchasePrice')
          ),
          disposition: this.normalizeAssetDisposition(this.pickValue(source, 'disposition', 'Disposition')),
          itemEvidenceUrl: this.toNullableString(this.pickValue(source, 'itemEvidenceUrl', 'ItemEvidenceUrl')),
          createAt: this.toNullableString(this.pickValue(source, 'createAt', 'CreateAt', 'createdAt', 'CreatedAt')),
          updateAt: this.toNullableString(this.pickValue(source, 'updateAt', 'UpdateAt', 'updatedAt', 'UpdatedAt')),
          status: (this.pickValue(source, 'status', 'Status') as boolean | null) ?? null,
        };
      });
  }

  private normalizeAssetEvaluations(value: unknown): PicCustomerAssetEvaluation[] {
    return this.toArray(value)
      .filter((item) => typeof item === 'object' && item !== null)
      .map((item) => {
        const source = item as Record<string, unknown>;
        return {
          evaluationId: Number(this.pickValue(source, 'evaluationId', 'EvaluationId') ?? 0),
          evaluationNumber: this.toNullableNumber(this.pickValue(source, 'evaluationNumber', 'EvaluationNumber')),
          evaluationDate: this.toNullableString(this.pickValue(source, 'evaluationDate', 'EvaluationDate')),
          observation: this.toNullableString(this.pickValue(source, 'observation', 'Observation')),
          totalAssets: this.toNullableNumber(this.pickValue(source, 'totalAssets', 'TotalAssets')),
          totalLiabilities: this.toNullableNumber(this.pickValue(source, 'totalLiabilities', 'TotalLiabilities')),
          details: this.normalizeAssetEvaluationDetails(this.pickValue(source, 'details', 'Details', 'detail', 'Detail')),
        };
      });
  }

  private normalizeAssetEvaluationDetails(value: unknown): PicCustomerAssetEvaluationDetail[] {
    return this.toArray(value)
      .filter((item) => typeof item === 'object' && item !== null)
      .map((item) => {
        const source = item as Record<string, unknown>;
        return {
          detailId: Number(this.pickValue(source, 'detailId', 'DetailId') ?? 0),
          evaluationId: Number(this.pickValue(source, 'evaluationId', 'EvaluationId') ?? 0),
          assetId: Number(this.pickValue(source, 'assetId', 'AssetId') ?? 0),
          assetName: this.toNullableString(this.pickValue(source, 'assetName', 'AssetName')),
          purchasePrice: this.toNullableNumber(this.pickValue(source, 'purchasePrice', 'PurchasePrice')),
          estimatedValue: this.toNullableNumber(this.pickValue(source, 'estimatedValue', 'EstimatedValue')),
          amountOwed: this.toNullableNumber(this.pickValue(source, 'amountOwed', 'AmountOwed')),
          netAssetValue: this.toNullableNumber(this.pickValue(source, 'netAssetValue', 'NetAssetValue')),
        };
      });
  }

  private normalizeQualitativeEvaluations(value: unknown): PicCustomerQualitativeEvaluation[] {
    return this.toArray(value)
      .filter((item) => typeof item === 'object' && item !== null)
      .map((item) => {
        const source = item as Record<string, unknown>;
        const rawAppreciation =
          this.toNullableString(this.pickValue(source, 'appreciationAnalysis', 'AppreciationAnalysis')) ?? '';
        const qualitativeEvaluationId = Number(
          this.pickValue(source, 'qualitativeEvaluationId', 'QualitativeEvaluationId') ?? 0,
        );
        const evaluationDate = this.toNullableString(this.pickValue(source, 'evaluationDate', 'EvaluationDate'));
        return {
          qualitativeEvaluationId,
          evaluationDate,
          totalWeight: this.toNullableNumber(this.pickValue(source, 'totalWeight', 'TotalWeight')),
          totalValuation: this.toNullableNumber(this.pickValue(source, 'totalValuation', 'TotalValuation')),
          appreciationAnalysis: this.stripCreditEvaluationAppreciationPrefix(rawAppreciation) || null,
          batchKey: this.buildQualitativeEvaluationBatchKey(rawAppreciation, evaluationDate, qualitativeEvaluationId),
          createdAt: this.toNullableString(this.pickValue(source, 'createdAt', 'CreatedAt')),
          updatedAt: this.toNullableString(this.pickValue(source, 'updatedAt', 'UpdatedAt')),
          status: this.toNullableBoolean(this.pickValue(source, 'status', 'Status')),
          sourcesAnalyses: this.normalizeSourcesAnalyses(this.pickValue(source, 'sourcesAnalyses', 'SourcesAnalyses')),
          details: this.normalizeQualitativeEvaluationDetails(this.pickValue(source, 'details', 'Details')),
        };
      });
  }

  private normalizeQualitativeEvaluationDetails(value: unknown): PicCustomerQualitativeEvaluationDetail[] {
    return this.toArray(value)
      .filter((item) => typeof item === 'object' && item !== null)
      .map((item) => {
        const source = item as Record<string, unknown>;
        return {
          detailId: Number(this.pickValue(source, 'detailId', 'DetailId') ?? 0),
          macroCriterionId: Number(this.pickValue(source, 'macroCriterionId', 'MacroCriterionId') ?? 0),
          macroCriterionName: this.toNullableString(this.pickValue(source, 'macroCriterionName', 'MacroCriterionName')),
          ratingValue: this.toNullableNumber(this.pickValue(source, 'ratingValue', 'RatingValue')),
        };
      });
  }

  private buildQualitativeEvaluationGroup(
    key: string,
    evaluations: PicCustomerQualitativeEvaluation[],
  ): PicQualitativeEvaluationGroup {
    const sorted = [...evaluations].sort(
      (left, right) => this.getQualitativeSourceSortOrder(left) - this.getQualitativeSourceSortOrder(right),
    );
    const weights = sorted
      .map((evaluation) => Number(evaluation.totalWeight ?? Number.NaN))
      .filter((value) => Number.isFinite(value));
    const valuations = sorted
      .map((evaluation) => Number(evaluation.totalValuation ?? Number.NaN))
      .filter((value) => Number.isFinite(value));
    const appreciation =
      sorted.map((evaluation) => evaluation.appreciationAnalysis?.trim()).find((value) => value && value !== 'N/A') ??
      sorted[0]?.appreciationAnalysis ??
      null;

    return {
      key,
      evaluationDate: sorted[0]?.evaluationDate ?? null,
      evaluations: sorted,
      averageWeight: weights.length ? weights.reduce((sum, value) => sum + value, 0) / weights.length : 0,
      averageValuation: valuations.length
        ? valuations.reduce((sum, value) => sum + value, 0) / valuations.length
        : 0,
      appreciationAnalysis: appreciation,
      status: sorted[0]?.status ?? null,
    };
  }

  private buildQualitativeEvaluationBatchKey(
    rawAppreciation: string,
    evaluationDate: string | null,
    qualitativeEvaluationId: number,
  ): string {
    const batchId = this.extractCreditEvaluationBatchKey(rawAppreciation);
    if (batchId) {
      return batchId;
    }

    const dateKey = this.getQualitativeEvaluationDateKey(evaluationDate);
    const strippedAnalysis = this.stripCreditEvaluationAppreciationPrefix(rawAppreciation).trim();
    if (dateKey && strippedAnalysis && strippedAnalysis !== 'N/A') {
      return `${dateKey}|${strippedAnalysis}`;
    }

    if (dateKey) {
      return dateKey;
    }

    return `id-${qualitativeEvaluationId}`;
  }

  private extractCreditEvaluationBatchKey(rawAppreciation: string): string | null {
    const trimmed = rawAppreciation.trim();
    if (!trimmed.startsWith('[CE:')) {
      return null;
    }

    const closingBracket = trimmed.indexOf(']');
    if (closingBracket <= 0) {
      return null;
    }

    const header = trimmed.slice(1, closingBracket);
    if (!header.startsWith('CE:')) {
      return null;
    }

    const value = header.slice(3);
    const pipeIndex = value.indexOf('|');
    return pipeIndex >= 0 ? value.slice(0, pipeIndex) : value;
  }

  private getQualitativeEvaluationDateKey(value: string | null): string | null {
    if (!value?.trim()) {
      return null;
    }

    const parsed = Date.parse(value);
    if (Number.isFinite(parsed)) {
      return new Date(parsed).toISOString().slice(0, 10);
    }

    const isoMatch = value.trim().match(/^(\d{4}-\d{2}-\d{2})/);
    return isoMatch?.[1] ?? null;
  }

  private getQualitativeSourceSortOrder(evaluation: PicCustomerQualitativeEvaluation): number {
    const label = this.getQualitativeEvaluationSourceLabel(evaluation).toLowerCase();
    if (label.includes('solicitante') || label.includes('applicant')) {
      return 0;
    }

    if (label.includes('referente 1') || label.includes('referencia 1') || label.includes('reference_1')) {
      return 1;
    }

    if (label.includes('referente 2') || label.includes('referencia 2') || label.includes('reference_2')) {
      return 2;
    }

    return 99;
  }

  private normalizeSourcesAnalyses(value: unknown): SourceAnalysisResponse[] {
    return this.toArray(value)
      .filter((item) => typeof item === 'object' && item !== null)
      .map((item) => {
        const source = item as Record<string, unknown>;
        return {
          consultedSourceId: Number(this.pickValue(source, 'consultedSourceId', 'ConsultedSourceId') ?? 0),
          sourceName: this.toNullableString(this.pickValue(source, 'sourceName', 'SourceName')) ?? '',
          macroCriterions: this.normalizeMacroCriterions(this.pickValue(source, 'macroCriterions', 'MacroCriterions')),
        };
      });
  }

  private normalizeMacroCriterions(value: unknown): MacroCriterionBySourceResponse[] {
    return this.toArray(value)
      .filter((item) => typeof item === 'object' && item !== null)
      .map((item) => {
        const macro = item as Record<string, unknown>;
        return {
          macroCriterionId: Number(this.pickValue(macro, 'macroCriterionId', 'MacroCriterionId') ?? 0),
          macroCriterionName: this.toNullableString(this.pickValue(macro, 'macroCriterionName', 'MacroCriterionName')) ?? '',
          questionnaireId: Number(this.pickValue(macro, 'questionnaireId', 'QuestionnaireId') ?? 0),
          analysisCode: this.toNullableString(this.pickValue(macro, 'analysisCode', 'AnalysisCode')) ?? '',
          details: this.normalizeMacroCriterionDetails(this.pickValue(macro, 'details', 'Details')),
        };
      });
  }

  private normalizeMacroCriterionDetails(value: unknown): MacroCriterionDetailBySourceResponse[] {
    return this.toArray(value)
      .filter((item) => typeof item === 'object' && item !== null)
      .map((item) => {
        const detail = item as Record<string, unknown>;
        return {
          macroCriterionQuestionId: Number(this.pickValue(detail, 'macroCriterionQuestionId', 'MacroCriterionQuestionId') ?? 0),
          macroCriterionQuestion: this.toNullableString(this.pickValue(detail, 'macroCriterionQuestion', 'MacroCriterionQuestion')) ?? '',
          equivalenceScaleId: Number(this.pickValue(detail, 'equivalenceScaleId', 'EquivalenceScaleId') ?? 0),
          equivalenceScaleLegend: this.toNullableString(this.pickValue(detail, 'equivalenceScaleLegend', 'EquivalenceScaleLegend')) ?? '',
        };
      });
  }

  private normalizeQuantitativeEvaluations(value: unknown): PicCustomerQuantitativeEvaluation[] {
    return this.toArray(value)
      .filter((item) => typeof item === 'object' && item !== null)
      .map((item) => {
        const source = item as Record<string, unknown>;
        return {
          quantitativeEvaluationId: Number(this.pickValue(source, 'quantitativeEvaluationId', 'QuantitativeEvaluationId') ?? 0),
          customerProfileId: this.toNullableNumber(this.pickValue(source, 'customerProfileId', 'CustomerProfileId')),
          evaluationDate: this.toNullableString(this.pickValue(source, 'evaluationDate', 'EvaluationDate')),
          totalPositive: this.toNullableNumber(this.pickValue(source, 'totalPositive', 'TotalPositive')),
          totalNegative: this.toNullableNumber(this.pickValue(source, 'totalNegative', 'TotalNegative')),
          netFlow: this.toNullableNumber(this.pickValue(source, 'netFlow', 'NetFlow')),
          paymentCapacity: this.toNullableNumber(
            this.pickValue(source, 'paymentCapacity', 'PaymentCapacity', 'abilityPay', 'AbilityPay')
          ),
          appreciationAnalysis: this.stripCreditEvaluationAppreciationPrefix(
            this.toNullableString(this.pickValue(source, 'appreciationAnalysis', 'AppreciationAnalysis')) ?? '',
          ) || null,
          createdAt: this.toNullableString(this.pickValue(source, 'createdAt', 'CreatedAt')),
          updatedAt: this.toNullableString(this.pickValue(source, 'updatedAt', 'UpdatedAt')),
          status: this.toNullableBoolean(this.pickValue(source, 'status', 'Status')),
          details: this.normalizeQuantitativeEvaluationDetails(this.pickValue(source, 'details', 'Details', 'detail', 'Detail')),
        };
      });
  }

  private normalizeQuantitativeEvaluationDetails(value: unknown): PicCustomerQuantitativeEvaluationDetail[] {
    return this.toArray(value)
      .filter((item) => typeof item === 'object' && item !== null)
      .map((item) => {
        const source = item as Record<string, unknown>;
        return {
          detailId: Number(this.pickValue(source, 'detailId', 'DetailId') ?? 0),
          macroCriterionId: Number(this.pickValue(source, 'macroCriterionId', 'MacroCriterionId') ?? 0),
          macroCriterionName: this.toNullableString(this.pickValue(source, 'macroCriterionName', 'MacroCriterionName', 'macroCriteronName', 'MacroCriteronName')),
          valueReceived: this.toNullableNumber(this.pickValue(source, 'valueReceived', 'ValueReceived')),
          evaluationFunction: this.toNullableNumber(this.pickValue(source, 'evaluationFunction', 'EvaluationFunction')),
          createdAt: this.toNullableString(this.pickValue(source, 'createdAt', 'CreatedAt')),
          updatedAt: this.toNullableString(this.pickValue(source, 'updatedAt', 'UpdatedAt')),
          status: this.toNullableBoolean(this.pickValue(source, 'status', 'Status')),
        };
      });
  }

  private pickValue(source: unknown, ...keys: string[]): unknown {
    if (typeof source !== 'object' || source === null) {
      return null;
    }

    const recordSource = source as Record<string, unknown>;

    for (const key of keys) {
      if (key in recordSource) {
        return recordSource[key];
      }
    }

    const normalizedSourceEntries = Object.entries(recordSource).map(([sourceKey, value]) => ({
      normalizedKey: this.normalizeKey(sourceKey),
      value,
    }));

    for (const key of keys) {
      const normalizedExpectedKey = this.normalizeKey(key);
      const matchedEntry = normalizedSourceEntries.find((entry) => entry.normalizedKey === normalizedExpectedKey);
      if (matchedEntry) {
        return matchedEntry.value;
      }
    }

    return null;
  }

  private normalizeKey(value: string): string {
    return value.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
  }

  private parseBackendDate(value: string): Date | null {
    const normalizedValue = value.replace(/[\u202f\u00a0]/g, ' ').trim();

    const directDate = new Date(normalizedValue);
    if (Number.isFinite(directDate.getTime())) {
      return directDate;
    }

    const localizedMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)$/i.exec(normalizedValue);
    if (!localizedMatch) {
      return null;
    }

    const day = Number(localizedMatch[1]);
    const month = Number(localizedMatch[2]);
    const year = Number(localizedMatch[3]);
    let hour = Number(localizedMatch[4]);
    const minutes = Number(localizedMatch[5]);
    const seconds = Number(localizedMatch[6] ?? '0');
    const meridiem = localizedMatch[7].toUpperCase();

    if (meridiem === 'PM' && hour < 12) {
      hour += 12;
    }

    if (meridiem === 'AM' && hour === 12) {
      hour = 0;
    }

    const localizedDate = new Date(year, month - 1, day, hour, minutes, seconds);
    if (!Number.isFinite(localizedDate.getTime())) {
      return null;
    }

    return localizedDate;
  }

  private toArray(value: unknown): unknown[] {
    if (Array.isArray(value)) {
      return value;
    }

    if (typeof value !== 'object' || value === null) {
      return [];
    }

    const wrappedCollection = this.pickValue(value, '$values', 'values', 'Values', 'items', 'Items', 'data', 'Data');
    return Array.isArray(wrappedCollection) ? wrappedCollection : [];
  }

  private toStringArray(value: unknown): string[] {
    return this.toArray(value)
      .map((entry) => this.toNullableString(entry))
      .filter((entry): entry is string => entry !== null);
  }

  private toNullableString(value: unknown): string | null {
    if (typeof value !== 'string') {
      return null;
    }

    return value;
  }

  private toNullableBoolean(value: unknown): boolean | null {
    if (typeof value === 'boolean') {
      return value;
    }

    if (typeof value === 'string') {
      const normalizedValue = value.trim().toLowerCase();
      if (normalizedValue === 'true') {
        return true;
      }

      if (normalizedValue === 'false') {
        return false;
      }
    }

    return null;
  }

  private toNullableNumber(value: unknown): number | null {
    if (typeof value === 'number') {
      return Number.isFinite(value) ? value : null;
    }

    if (typeof value === 'string') {
      const normalizedValue = value.trim();
      if (!normalizedValue) {
        return null;
      }

      const parsedValue = Number(normalizedValue);
      return Number.isFinite(parsedValue) ? parsedValue : null;
    }

    return null;
  }

  private getCommerceCoordinates(customer: PicCustomerItem): { latitude: number; longitude: number } | null {
    const latitude = customer.commerceLatitude;
    const longitude = customer.commerceLongitude;

    if (latitude === null || longitude === null) {
      return null;
    }

    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      return null;
    }

    if (latitude === 0 && longitude === 0) {
      return null;
    }

    if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
      return null;
    }

    return { latitude, longitude };
  }

  private normalizeAssetDisposition(value: unknown): string | null {
    if (typeof value === 'boolean') {
      return value ? 'Sí' : 'No';
    }

    return this.toNullableString(value);
  }

  /** GET puede enviar horario como número (`commerceOperatingTime`). */
  private normalizeCommerceOperatingTime(value: unknown): string | null {
    if (typeof value === 'number' && Number.isFinite(value)) {
      return String(value);
    }

    return this.toNullableString(value);
  }

  private loadGoogleMapsApi(): void {
    this.mapLoadError.set('');
    const apiKey = envGoogleMapsApiKey;

    if (!apiKey) {
      this.isMapReady.set(false);
      this.mapLoadError.set('Configura NG_APP_GOOGLE_MAPS_API_KEY para habilitar el mapa.');
      return;
    }

    const googleMaps = (globalThis as { google?: typeof google }).google?.maps;
    if (googleMaps) {
      this.isMapReady.set(true);
      return;
    }

    const existingScript = document.getElementById(this.googleMapsScriptId) as HTMLScriptElement | null;
    if (existingScript) {
      existingScript.addEventListener('load', this.handleGoogleMapsLoaded);
      existingScript.addEventListener('error', this.handleGoogleMapsLoadError);
      return;
    }

    const script = document.createElement('script');
    script.id = this.googleMapsScriptId;
    script.async = true;
    script.defer = true;
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}`;
    script.addEventListener('load', this.handleGoogleMapsLoaded);
    script.addEventListener('error', this.handleGoogleMapsLoadError);
    document.head.appendChild(script);
  }

  private readonly handleGoogleMapsLoaded = (): void => {
    this.isMapReady.set(true);
    this.mapLoadError.set('');
  };

  private readonly handleGoogleMapsLoadError = (): void => {
    this.isMapReady.set(false);
    this.mapLoadError.set('No se pudo cargar Google Maps. Verifica la API key.');
  };

  private normalizeText(value: string): string {
    return value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[()]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  private isSafeExternalUrl(value: string): boolean {
    try {
      const parsedUrl = new URL(value);
      return parsedUrl.protocol === 'http:' || parsedUrl.protocol === 'https:';
    } catch {
      return false;
    }
  }

  private toggleBackgroundScroll(lock: boolean): void {
    if (typeof document === 'undefined') {
      return;
    }

    const body = document.body;
    const html = document.documentElement;

    if (lock) {
      if (this.bodyOverflowBeforeLock === null) {
        this.bodyOverflowBeforeLock = body.style.overflow;
        this.htmlOverflowBeforeLock = html.style.overflow;
      }

      body.style.overflow = 'hidden';
      html.style.overflow = 'hidden';
      return;
    }

    if (this.bodyOverflowBeforeLock !== null) {
      body.style.overflow = this.bodyOverflowBeforeLock;
      html.style.overflow = this.htmlOverflowBeforeLock ?? '';
      this.bodyOverflowBeforeLock = null;
      this.htmlOverflowBeforeLock = null;
    }
  }

}
