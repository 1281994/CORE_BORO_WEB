import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { forkJoin } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import {
  AbstractControl,
  FormArray,
  FormBuilder,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators
} from '@angular/forms';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { provideNativeDateAdapter } from '@angular/material/core';
import { Breadcrumbs } from '../../Shared/breadcrumbs/breadcrumbs';
import { NgOptimizedImage } from '@angular/common';
import { BranchesService } from '../branches/Services/branches.service';
import type { Branch } from '../branches/Models/branches.types';
import { AreasService } from '../catalog/Areas/Services/areas.service';
import type { AreaResponse } from '../catalog/Areas/Models/areas.types';
import { GoogleMapsModule } from '@angular/google-maps';
import { Loader } from '../../components/loader/loader';
import { PendingRequestsDataService } from './Services/pending-requests-data.service';
import { PendingRequestsStepOneComponent } from './Steps/pending-requests-step-one';
// Referencias comerciales (step-two): módulo conservado; el wizard ya no lo importa ni lo muestra.
// import { PendingRequestsStepTwoComponent } from './Steps/pending-requests-step-two';
import { PendingRequestsStepThreeComponent } from './Steps/pending-requests-step-three';
import { PendingRequestsStepFourComponent } from './Steps/pending-requests-step-four';
import { PendingRequestsStepFiveComponent } from './Steps/pending-requests-step-five';
import { PendingRequestsStepSixComponent } from './Steps/pending-requests-step-six';
import { PendingRequestsStepSevenComponent } from './Steps/pending-requests-step-seven';
import {
  CreditEvaluationMacroCriterionItem,
  EvaluationQuestionResponseItem,
  PendingRequestCustomer,
  PendingRequestCustomersResponse,
  CreditMacroCriterionAnswerItem,
  CreditMacroCriterionQuestionItem,
  CreditQuestionnaireItem,
  ReferenceSourceOptionItem,
  CreditEvaluationQuantitativeWeightItem,
  MaritalStatusItem,
} from './Models/pending-requests.types';
import { PicCustomerItem } from '../pic/Models/pic.types';
import { SessionService } from '../login/Services/session.service';

const envGoogleMapsApiKey = import.meta.env.NG_APP_GOOGLE_MAPS_API_KEY?.trim() ?? 'AIzaSyDj4p3Zetw-Yts4wFk1eBD_gQI0SZtZfUE';

type Customer = PendingRequestCustomer;
type CommerceCategoryOption = { id: number; name: string; code: string };
type BrandOption = { id: number; name: string };
type ArticleTypeOption = { id: number; name: string };
type CreditFlowType = 'Ingreso' | 'Egreso' | '';
type CreditCriterion = {
  macroCriterionId: number | null;
  /** Legado del GET qualitative-variables; el POST envía analyses[] nuevos, no analysisId de catálogo. */
  qualitativeAnalysisId?: number | null;
  variable: string;
  weight: number;
  rating: string;
  valuation: string;
  flowType: CreditFlowType;
  catalogWeight?: number | null;
};
type EvaluationQuestionOption = Pick<EvaluationQuestionResponseItem, 'macroQuestionCriterionId' | 'question' | 'level' | 'referenceSourceName' | 'status'>;
type CreditSection = 'qualitative' | 'quantitative';
/** Tres fuentes con formulario cualitativo propio (Solicitante y dos referentes). */
type QualitativeEvaluationSource = 'applicant' | 'referent1' | 'referent2';

const QUALITATIVE_EVALUATION_SOURCES: ReadonlyArray<{ key: QualitativeEvaluationSource; label: string }> = [
  { key: 'applicant', label: 'Solicitante' },
  { key: 'referent1', label: 'Referente 1' },
  { key: 'referent2', label: 'Referente 2' },
];
type CreditQuestion = { id: number; text: string; number: number; level: number };
type CreditQuestionAnswer = {
  questionId: number;
  answerId: number;
  letter: string;
  numericValue: number;
  /** Texto de la pregunta al guardar (resumen paso 7). */
  questionText?: string;
  /** Etiqueta de la escala seleccionada (resumen paso 7). */
  answerLabel?: string;
};

export type QualitativeAnswerDetailRow = {
  questionText: string;
  answerLabel: string;
};
type CreditQuestionnaireRecord = {
  questionnaireId: number;
  questionnaireCode: number;
  questionnaireType: number;
  answers: CreditQuestionAnswer[];
};
/** 6 pasos: se omitió el antiguo paso 2 (Referencias comerciales). */
type PendingRequestStepId = 1 | 2 | 3 | 4 | 5 | 6;
type PendingRequestStepDefinition = {
  id: PendingRequestStepId;
  title: string;
  subtitle: string;
  canContinue: () => boolean;
  getErrorMessage: () => string;
};

type CreateCustomerPayload = {
  AreaName: string;
  IdentityCard: string;
  UrlIdentityCardNumber: string;
  Name: string;
  Surname: string;
  MaritalStatus: string;
  Profession: string;
  PhoneNumbers: string[];
  Email: string;
  Address: string;
  Nationality: string;
  PersonType: string;
  ZoneDepartment: string;
  ZoneMunicipality: string;
  PersonalReferences: Array<{
    IdentityCard: string;
    FullName: string;
    Phone: string[];
    Address: string;
    Relationship: string;
    TimeFriendship: string;
  }>;
  Assets: Array<{
    Item: string;
    Brand: string;
    Model: string;
    SerialNumber: string;
    Color: string;
    ItemConditions: string;
    Observation: string;
    EstimatedValue: number;
    Disposition: string;
    ItemEvidencePdf: string | null;
  }>;
  CommerceType: string;
  /** Nombre del negocio → economic_activity.activity_name (commerce.commerceName). */
  CommerceName: string;
  /** Formal | Informal — coincide con commerce.businessType en Pic/create-customer. */
  CommerceBusinessType: string;
  CommerceAddress: string;
  CommerceNote: string;
  OperatingTime: number | null;
  EmployeesNumber: number | null;
};

@Component({
  selector: 'app-pending-requests',
  standalone: true,
  imports: [
    Breadcrumbs,
    ReactiveFormsModule,
    GoogleMapsModule,
    MatFormFieldModule,
    MatInputModule,
    MatDatepickerModule,
    Loader,
    PendingRequestsStepOneComponent,
    // PendingRequestsStepTwoComponent — ver comentario en imports arriba (paso deshabilitado).
    PendingRequestsStepThreeComponent,
    PendingRequestsStepFourComponent,
    PendingRequestsStepFiveComponent,
    PendingRequestsStepSixComponent,
    PendingRequestsStepSevenComponent
],
  providers: [provideNativeDateAdapter()],
  templateUrl: './pending-requests.html',
  styleUrls: ['./pending-requests.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PendingRequests {
  readonly branch = input<string | null>(null);
  protected readonly self = this;
  protected readonly CustomerHomeIcon = '/assets/location_customer_home.svg';
  private readonly formBuilder = inject(FormBuilder);
  private readonly pendingRequestsDataService = inject(PendingRequestsDataService);
  private readonly branchesService = inject(BranchesService);
  private readonly areasService = inject(AreasService);
  private readonly sessionService = inject(SessionService);
  private readonly identityCardPattern = /^\d{3}-\d{6}-\d{4}[A-Z]$/;
  private readonly phonePattern = /^\d{4}-\d{4}$/;
  private readonly fallbackMapCenter: google.maps.LatLngLiteral = { lat: 12.136389, lng: -86.251389 };
  private readonly googleMapsScriptId = 'google-maps-script';
  protected readonly currentStep = signal<PendingRequestStepId>(1);
  protected readonly selectedCustomer = signal<Customer | null>(null);
  protected readonly formSubmitted = signal(false);
  /** Listado legible de bloqueos al registrar el PIC (validación local o armado de FormData). */
  protected readonly picFormValidationIssues = signal<string[]>([]);
  private readonly picDebugLogPrefix = '[PIC / solicitud pendiente]';
  protected readonly stepErrorMessage = signal('');
  protected readonly isLoadingCustomers = signal(false);
  protected readonly customersLoadError = signal('');
  protected readonly isSubmitting = signal(false);
  protected readonly submitErrorMessage = signal('');
  protected readonly submitSuccessMessage = signal('');
  protected readonly isSubmitSuccessDialogOpen = signal(false);
  protected readonly isLoadingCompletedCustomers = signal(false);
  protected readonly completedCustomersLoadError = signal('');
  protected readonly isSubmitConfirmationOpen = signal(false);
  protected readonly identityCardImageIndex = signal<0 | 1>(0);
  protected readonly isAssetPopupOpen = signal(false);
  protected readonly assetPopupSubmitted = signal(false);
  protected readonly isPersonalReferencePopupOpen = signal(false);
  protected readonly personalReferencePopupSubmitted = signal(false);
  protected readonly editingPersonalReferenceIndex = signal<number | null>(null);
  protected readonly isCreditQualitativeAccordionOpen = signal(true);
  protected readonly isCreditQuantitativeAccordionOpen = signal(false);
  protected readonly isCreditCriterionPopupOpen = signal(false);
  protected readonly creditQuestionnairePopupSubmitted = signal(false);
  protected readonly creditValuePopupSubmitted = signal(false);
  protected readonly editingCreditCriterionSection = signal<CreditSection | null>(null);
  protected readonly editingCreditCriterionIndex = signal<number | null>(null);
  /** Fuente cualitativa en edición (popup cuestionario). */
  protected readonly editingQualitativeSource = signal<QualitativeEvaluationSource | null>(null);
  protected readonly creditQuestionnaireRecords = signal<Record<string, CreditQuestionnaireRecord>>({});
  protected readonly creditQuestionnaireCode = signal('');
  protected readonly isImagePreviewOpen = signal(false);
  protected readonly isImagePreviewVisible = signal(false);
  protected readonly imagePreviewUrl = signal<string>('');
  protected readonly branchOptions = signal<string[]>([]);
  private readonly branchesCatalog = signal<Branch[]>([]);
  protected readonly zoneAreaOptions = signal<string[]>([]);
  private readonly areasCatalog = signal<AreaResponse[]>([]);
  protected readonly commerceCategories = signal<CommerceCategoryOption[]>([]);
  protected readonly commerceCategoriesLoadError = signal('');
  protected readonly assetBrands = signal<BrandOption[]>([]);
  protected readonly assetBrandsLoadError = signal('');
  protected readonly assetItemOptions = signal<ArticleTypeOption[]>([]);
  protected readonly assetItemOptionsLoadError = signal('');
  protected readonly evaluationCriteriaLoadError = signal('');
  private readonly creditQualitativeVariableCatalog = signal<CreditEvaluationMacroCriterionItem[]>([]);
  private readonly creditQuantitativeVariableCatalog = signal<CreditEvaluationMacroCriterionItem[]>([]);
  /** Pesos (%) por variable (macroCriterionId) según amount del cliente. */
  private readonly creditQualitativeWeightsByMacroCriterionId = signal<Record<number, number>>({});
  protected readonly creditQualitativeWeightsLoadError = signal('');
  protected readonly questionnaireQuestionsLoadError = signal('');
  /** Solo respuestas (opciones de calificación); las preguntas pueden mostrarse igual. */
  protected readonly creditQuestionnaireAnswersLoadError = signal('');
  protected readonly isLoadingQuestionnaireQuestions = signal(false);
  private readonly questionnaireQuestions = signal<CreditQuestion[]>([]);
  protected readonly questionnairesLoadError = signal('');
  private readonly creditQuestionnairesCatalog = signal<CreditQuestionnaireItem[]>([]);
  private readonly creditQuestionAnswersByQuestionId = signal<Record<number, CreditMacroCriterionAnswerItem[]>>({});
  /** Ids reales de fuente (Solicitante / Referente 1 / 2) desde el API. */
  private readonly qualitativeReferenceSourceIdMap = signal<Partial<Record<QualitativeEvaluationSource, number>>>({});
  protected readonly areasLoadError = signal('');
  protected readonly isMapReady = signal(false);
  protected readonly mapLoadError = signal('');
  protected readonly mapCenter = signal<google.maps.LatLngLiteral>(this.fallbackMapCenter);
  protected readonly mapZoom = signal(13);
  protected readonly selectedMapPoint = signal<google.maps.LatLngLiteral | null>(null);
  protected readonly customerMapPoint = computed(() => this.getSelectedCustomerCoordinates());
  protected readonly hasCustomerCoordinates = computed(() => this.customerMapPoint() !== null);

  protected readonly isLocationConfirmationOpen = signal(false);
  protected readonly pendingMapPoint = signal<google.maps.LatLngLiteral | null>(null);
  protected readonly mapOptions = computed<google.maps.MapOptions>(() => ({
    streetViewControl: false,
    fullscreenControl: false,
    mapTypeControl: false,
    clickableIcons: false,
  }));

  protected readonly customers = signal<Customer[]>([]);
  protected readonly completedCustomers = signal<PicCustomerItem[]>([]);
  protected readonly totalCount = signal(0);

  protected readonly search = signal<string>('');
  protected readonly page = signal<number>(1);
  protected readonly pageSize = signal<number>(10);
  protected readonly nationalityOptions = ['Nacional', 'Extranjero'];
  protected readonly personTypeOptions = ['Natural', 'Jurídica'];
  protected readonly DocumentTypeOptions = ['Cédula de identidad', 'Pasaporte', 'Licencia de conducir', 'Otro'];
  protected readonly professionOptions = ['Comerciante', 'Docente', 'Conductor', 'Agricultor', 'Técnico', 'Emprendedor'];
  /** Catálogo parentesco solo desde Kinship/Get-Kinships (sin datos estáticos). */
  protected readonly kinshipCatalogOptions = signal<Array<{ id: number; label: string }>>([]);
  protected readonly kinshipsLoadError = signal('');
  protected readonly maritalStatusCatalog = signal<MaritalStatusItem[]>([]);
  protected readonly maritalStatusesLoadError = signal('');
  /**
   * Nombres de campo en multipart para URL del dorso. Deben coincidir con el DTO C# (sufijo **Numer**, no `Number`);
   * `urlBackIdentityCardNumber` no enlaza y deja [Required] sin valor.
   */
  private static readonly picFormUrlBackIdentityCardNumerCamel = 'urlBackIdentityCardNumer';
  /** Pic/create-customer: clasificación de cliente; sustituir cuando exista catálogo en UI. */
  private static readonly picDefaultCustomerClassificationId = 1;
  private static readonly qualitativeEvaluationContextTags = ['APPLICANT', 'REFERENCE_1', 'REFERENCE_2'] as const;
  /** Escala máxima de calificación cualitativa (indicadores 1.0 – 5.0). */
  private static readonly qualitativeRatingMax = 5;
  /** Encuestas cualitativas: solicitante + 2 referentes. */
  private static readonly qualitativeEvaluationSourceCount = 3;
  protected readonly personalReferenceTimeFriendshipOptions = ['Menos de 1 año', '1 a 2 años', '3 a 5 años', 'Más de 5 años', 'Toda la vida', 'No sabe/No responde'];
  protected readonly stepDefinitions: ReadonlyArray<PendingRequestStepDefinition> = [
    {
      id: 1,
      title: 'Información del Perfil',
      subtitle: 'Primer paso: Información General del cliente',
      canContinue: () => this.canContinueFromGeneralInformationStep(),
      getErrorMessage: () => this.getGeneralInformationStepErrorMessage(),
    },
    {
      id: 2,
      title: 'Información del Perfil Integral',
      subtitle: 'Segundo paso: Información del Negocio',
      canContinue: () => this.canContinueFromBusinessInformationStep(),
      getErrorMessage: () => this.getBusinessInformationStepErrorMessage(),
    },
    {
      id: 3,
      title: 'Información del Perfil',
      subtitle: 'Tercer paso: Evaluación patrimonial',
      canContinue: () => this.canContinueFromAssetEvaluationStep(),
      getErrorMessage: () => this.getAssetEvaluationStepErrorMessage(),
    },
    {
      id: 4,
      title: 'Información del Perfil',
      subtitle: 'Cuarto paso: Evaluación crediticia',
      canContinue: () => this.canContinueFromCreditEvaluationStep(),
      getErrorMessage: () => this.getCreditEvaluationStepErrorMessage(),
    },
    {
      id: 5,
      title: 'Información del Perfil',
      subtitle: 'Quinto paso: Referencias personales',
      canContinue: () => this.canContinueFromPersonalReferencesStep(),
      getErrorMessage: () => this.getPersonalReferencesStepErrorMessage(),
    },
    {
      id: 6,
      title: 'Resumen de información',
      subtitle: 'Sexto paso: Resumen de la información',
      canContinue: () => true,
      getErrorMessage: () => 'Completa los campos requeridos de este paso.',
    },
  ];
  protected readonly totalSteps = this.stepDefinitions.length;
  protected readonly stepIds = this.stepDefinitions.map((step) => step.id);
  protected readonly assetColorOptions = ['Negro', 'Blanco', 'Gris', 'Rojo', 'Azul', 'Verde', 'Plateado'];
  protected readonly itemConditionOptions = ['Excelente', 'Bueno', 'Regular'];
  protected readonly commerceTypeOptions = ['Pulpería', 'Tienda', 'Venta ambulante', 'Servicio profesional', 'Taller', 'Otro'];
  protected readonly creditQuantitativeFlowTypeOptions: Exclude<CreditFlowType, ''>[] = ['Ingreso', 'Egreso'];
  /** Criterios cualitativos por fuente; cada fuente tiene la misma grilla de variables y pesos. */
  protected readonly creditQualitativeCriteriaBySource = signal<
    Record<QualitativeEvaluationSource, CreditCriterion[]>
  >({
    applicant: [],
    referent1: [],
    referent2: [],
  });
  protected readonly qualitativeEvaluationSources = QUALITATIVE_EVALUATION_SOURCES;
  protected readonly creditQuantitativeCriteria = signal<CreditCriterion[]>([]);
  protected readonly creditQuantitativeIncomeTotal = computed(() => this.calculateQuantitativeTotalByFlowType('Ingreso'));
  protected readonly creditQuantitativeEgressTotal = computed(() => this.calculateQuantitativeTotalByFlowType('Egreso'));
  protected readonly creditQuantitativeNetTotal = computed(() => this.creditQuantitativeIncomeTotal() - this.creditQuantitativeEgressTotal());
  protected readonly creditPaymentCapacity = computed(() => {
    const netFlow = this.creditQuantitativeNetTotal();
    return Number((netFlow * 0.6).toFixed(2));
  });

  protected readonly isSavedNotificationVisible = signal(false)
  private showSavedNotificationMessage(show: boolean) {
    this.isSavedNotificationVisible.set(show);

    // Esperar 3000ms para ocultar automáticamente
    setTimeout(() => {
      this.isSavedNotificationVisible.set(false);
    }, 3000);
  }


  protected readonly assetPopupForm = this.formBuilder.group({
    assetCode: ['ART-', [Validators.required, Validators.minLength(4), Validators.maxLength(32)]],
    item: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(128)]],
    serialNumber: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(64)]],
    brand: ['', Validators.required],
    model: ['', [Validators.maxLength(64)]],
    color: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(24)]],
    itemConditions: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(32)]],
    isAvailable: [true, Validators.required],
    commercialValue: [0, [Validators.required, Validators.min(0.01)]],
    estimatedValue: [0, [Validators.required, Validators.min(0.01)]],
    owedAmount: [0, [Validators.required, Validators.min(0)]],
    netCommercialValue: [0],
    itemEvidencePdf: this.formBuilder.control<string | File>('', [this.pdfFileValidator()]),
    observation: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(300)]],
  });

  protected readonly personalReferencePopupForm = this.createPersonalReferenceGroup();
  protected readonly creditQuestionnairePopupForm = this.formBuilder.group({
    questionnaireId: [null as number | null, Validators.required],
    responses: this.formBuilder.array<FormGroup>([]),
  });
  /** Selección global del cuestionario cualitativo (aplica a Solicitante/Referentes). */
  protected readonly qualitativeQuestionnaireSelectorForm = this.formBuilder.group({
    questionnaireId: [null as number | null, Validators.required],
  });
  protected readonly creditValuePopupForm = this.formBuilder.group({
    value: [0, [Validators.required, Validators.min(0)]],
    flowOperation: ['', Validators.required],
  });

  protected readonly customerForm = this.formBuilder.group({
    areaName: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(100)]],
    documentType: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(50)]],
    identityCard: ['', [Validators.required, Validators.pattern(this.identityCardPattern)]],
    name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
    surname: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
    /** ISO yyyy-mm-dd (input date); CreateCustomerCommand birthDate + customerAge */
    birthDate: ['', Validators.required],
    // Beneficiario (se captura en el paso 1 para evitar un paso adicional)
    beneficiaryOwnAction: [true, Validators.required],
    beneficiaryName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
    beneficiaryLastName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
    beneficiaryKinshipId: [null as number | null, [Validators.required, Validators.min(1)]],
    maritalStatusId: [null as number | null, [Validators.required, Validators.min(1)]],
    profession: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
    phoneNumbers: this.formBuilder.array<FormControl<string>>([
      this.formBuilder.nonNullable.control('', [Validators.required, Validators.pattern(this.phonePattern)]),
    ]),
    /** CreateCustomerCommand.Email: obligatorio, máx. 128, formato tipo MailAddress. */
    email: ['', [Validators.required, Validators.maxLength(128), Validators.email]],
    address: ['', [Validators.required, Validators.minLength(5), Validators.maxLength(300)]],
    nationality: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
    personType: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(30)]],
    zoneDepartment: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
    zoneMunicipality: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
    businessCode: [''],
    businessLatitude: [''],
    businessLongitude: [''],
    evaluationNumber: ['', Validators.required],
    evaluationDate: [new Date(), Validators.required],
    patrimonyObservation: [''],
    totalAssetValue: [''],
    totalLiabilityValue: [''],
    creditEvaluationType: ['Cualitativa'],
    creditEvaluationDate: [new Date()],
    creditTotalWeight: ['100'],
    creditQualitativeResult: ['0.00'],
    creditQuantitativeResult: ['0.00'],
    creditQualitativeObservation: [''],
    creditQuantitativeObservation: [''],
    personalReferences: this.formBuilder.array<FormGroup>([]),
    assets: this.formBuilder.array<FormGroup>([]),
    commerceType: ['', Validators.required],
    /** Pic/create-customer → commerce.commerceName → activity_name. */
    commerceBusinessName: ['', [Validators.required, Validators.maxLength(200)]],
    /** Pic/create-customer → commerce.businessType: "Formal" | "Informal". */
    commerceBusinessType: ['Formal', [Validators.required]],
    commerceAddress: ['', Validators.required],
    commerceNote: ['', Validators.required],
    operatingTime: [null as number | null, [Validators.required, Validators.min(0)]],
    employeesNumber: [null as number | null, [Validators.required, Validators.min(0)]],
  });

  refreshCustomers(): void {
    this.loadCustomers();
  }

  protected getSummaryPayload(): CreateCustomerPayload | null {
    const selectedCustomer = this.selectedCustomer();
    if (!selectedCustomer) {
      return null;
    }

    const value = this.customerForm.getRawValue();
    return {
      AreaName: value.areaName ?? '',
      IdentityCard: value.identityCard ?? '',
      UrlIdentityCardNumber: selectedCustomer.urlFrontCardnumber ?? '',
      Name: value.name ?? '',
      Surname: value.surname ?? '',
      MaritalStatus: this.getMaritalStatusDescriptionById(value.maritalStatusId),
      Profession: value.profession ?? '',
      PhoneNumbers: (value.phoneNumbers ?? []).filter((phone) => Boolean(phone)),
      Email: String(value.email ?? '').trim(),
      Address: value.address ?? '',
      Nationality: value.nationality ?? '',
      PersonType: value.personType ?? '',
      ZoneDepartment: value.zoneDepartment ?? '',
      ZoneMunicipality: value.zoneMunicipality ?? '',
      PersonalReferences: (value.personalReferences ?? []).map((reference) => ({
        IdentityCard: reference['identityCard'] ?? '',
        FullName: reference['fullName'] ?? '',
        Phone: [reference['phone'] ?? ''].filter((phone) => Boolean(phone)),
        Address: reference['address'] ?? '',
        Relationship: this.resolveKinshipLabel(reference['kinshipId']),
        TimeFriendship: reference['timeFriendship'] ?? '',
      })),
      Assets: (value.assets ?? []).map((asset) => ({
        Item: asset['item'] ?? '',
        Brand: this.getAssetBrandName(asset['brand']),
        Model: asset['model'] ?? '',
        SerialNumber: asset['serialNumber'] ?? '',
        Color: asset['color'] ?? '',
        ItemConditions: asset['itemConditions'] ?? '',
        Observation: asset['observation'] ?? '',
        EstimatedValue: Number(asset['estimatedValue'] ?? 0),
        Disposition: asset['disposition'] ?? '',
        ItemEvidencePdf: this.getEvidenceFileName(asset['itemEvidencePdf']),
      })),
      CommerceType: this.getCommerceCategoryName(value.commerceType ?? ''),
      CommerceName: String(value.commerceBusinessName ?? '').trim(),
      CommerceBusinessType: String(value.commerceBusinessType ?? 'Formal').trim() || 'Formal',
      CommerceAddress: value.commerceAddress ?? '',
      CommerceNote: value.commerceNote ?? '',
      OperatingTime: this.toNullableNumberValue(value.operatingTime),
      EmployeesNumber: this.toNullableNumberValue(value.employeesNumber),
    };
  }

  private getCommerceCategoryName(categoryIdValue: string): string {
    const categoryId = Number(categoryIdValue);
    if (!Number.isFinite(categoryId) || categoryId <= 0) {
      return '';
    }

    const category = this.commerceCategories().find((item) => item.id === categoryId);
    return category?.name ?? '';
  }

  protected readonly filteredCustomers = computed(() => {
    const q = this.search().trim().toLowerCase();
    return this.customers().filter((c) => {
      if (!q) return true;
      const full = `${c.names ?? ''} ${c.surnames ?? ''}`.toLowerCase();
      const identityCard = (c.identCardnumber ?? '').toLowerCase();
      return (
        full.includes(q) ||
        identityCard.includes(q)
      );
    });
  });

  protected getIdentityCardCarouselTitle(): string {
    return this.identityCardImageIndex() === 0 ? 'Foto Cédula (Frente)' : 'Foto Cédula (Dorso)';
  }

  protected getIdentityCardCarouselSrc(): string {
    const customer = this.selectedCustomer();
    const front = customer?.urlFrontCardnumber ?? '';
    const back = customer?.urlBackCardnumber ?? '';
    const index = this.identityCardImageIndex();

    const resolved = (index === 0 ? front : (back || front)).trim();
    return resolved || '/assets/IdentityCard.png';
  }

  protected prevIdentityCardImage(): void {
    this.identityCardImageIndex.update((idx) => (idx === 0 ? 1 : 0));
  }

  protected nextIdentityCardImage(): void {
    this.identityCardImageIndex.update((idx) => (idx === 0 ? 1 : 0));
  }

  protected readonly totalPages = computed(() => {
    return Math.max(1, Math.ceil(this.totalCount() / this.pageSize()));
  });

  protected readonly pageCustomers = computed(() => {
    return this.filteredCustomers();
  });

  protected readonly completedCustomersBySelectedBranch = computed(() => {
    const selectedBranch = this.branch();
    if (!selectedBranch) {
      return [] as PicCustomerItem[];
    }

    const normalizedSelectedBranch = this.normalizeText(selectedBranch);

    return this.completedCustomers().filter((customer) => {
      const customerBranch = String(customer.branchName ?? customer.areaName ?? '').trim();
      if (!customerBranch) {
        return false;
      }

      return this.normalizeText(customerBranch) === normalizedSelectedBranch;
    });
  });

  protected readonly rangeStart = computed(() => {
    const total = this.totalCount();
    if (total === 0) return 0;
    return (this.page() - 1) * this.pageSize() + 1;
  });

  protected readonly rangeEnd = computed(() => {
    const pageStart = (this.page() - 1) * this.pageSize();
    return Math.min(pageStart + this.customers().length, this.totalCount());
  });

  protected readonly completedCustomersTotalByBranch = computed(() => this.completedCustomersBySelectedBranch().length);

  constructor() {
    this.loadCustomers();
    this.loadBranches();
    this.loadAreas();
    this.loadCommerceCategories();
    this.loadAssetBrands();
    this.loadAssetItemOptions();
    this.loadCreditEvaluationMacroVariables();
    this.loadKinships();
    this.loadMaritalStatuses();
    this.loadCreditQuestionnaires();
    this.loadQualitativeReferenceSourceIds();
    this.loadGoogleMapsApi();

    effect(() => {
      const selectedBranch = this.branch();
      if (selectedBranch && selectedBranch.trim().length > 0) {
        this.loadCompletedCustomers();
        return;
      }

      this.completedCustomers.set([]);
      this.completedCustomersLoadError.set('');
      this.isLoadingCompletedCustomers.set(false);
    });

    effect(() => {
      if (this.currentStep() === 4 && this.selectedCustomer()) {
        this.reloadQualitativeWeightsForSelectedCustomer();
      }
    });
  }

  protected getQualitativeQuestionnaireOptions(): CreditQuestionnaireItem[] {
    return [...this.creditQuestionnairesCatalog()].sort(
      (a, b) => a.questionnaireType - b.questionnaireType || a.questionnaireCode - b.questionnaireCode,
    );
  }

  protected getSelectedQualitativeQuestionnaireCode(): string {
    const id = this.qualitativeQuestionnaireSelectorForm.controls.questionnaireId.value;
    if (!id || id <= 0) {
      return '';
    }

    const selected = this.creditQuestionnairesCatalog().find((q) => q.questionnaireId === id) ?? null;
    return selected ? String(selected.questionnaireCode ?? '') : '';
  }

  protected onQualitativeQuestionnaireGlobalChange(): void {
    // Al cambiar el cuestionario global, limpiamos respuestas guardadas para evitar inconsistencias.
    this.creditQuestionnaireRecords.set({});
  }

  private loadCreditQuestionnaires(): void {
    this.questionnairesLoadError.set('');

    this.pendingRequestsDataService.getCreditQuestionnaires().subscribe({
      next: (items) => {
        const normalized = (Array.isArray(items) ? items : [])
          .filter((q) => q && typeof q === 'object')
          .map((q) => ({
            questionnaireId: Number((q as CreditQuestionnaireItem).questionnaireId ?? 0),
            questionnaireCode: Number((q as CreditQuestionnaireItem).questionnaireCode ?? 0),
            questionnaireType: Number((q as CreditQuestionnaireItem).questionnaireType ?? 0),
            status: Boolean((q as CreditQuestionnaireItem).status ?? true),
          }))
          .filter((q) => Number.isFinite(q.questionnaireId) && q.questionnaireId > 0)
          .filter((q) => q.status)
          .sort((a, b) => a.questionnaireType - b.questionnaireType || a.questionnaireCode - b.questionnaireCode);

        this.creditQuestionnairesCatalog.set(normalized);
      },
      error: () => {
        this.creditQuestionnairesCatalog.set([]);
        this.questionnairesLoadError.set('No fue posible cargar el catálogo de cuestionarios.');
      },
    });
  }

  private loadQualitativeReferenceSourceIds(): void {
    this.pendingRequestsDataService.getReferenceSources().subscribe({
      next: (items) => {
        const active = (Array.isArray(items) ? items : [])
          .filter((i): i is ReferenceSourceOptionItem => Boolean(i && typeof i === 'object'))
          .filter((i) => i.status)
          .sort((a, b) => a.referenceSourceId - b.referenceSourceId);

        const nextMap: Partial<Record<QualitativeEvaluationSource, number>> = {};

        const norm = (s: string) => this.normalizeText(String(s ?? ''));

        for (const item of active) {
          const src = norm(item.source);
          if (src.includes('solicitante') || src.includes('solicit')) {
            nextMap.applicant = item.referenceSourceId;
          }
        }

        for (const item of active) {
          const src = norm(item.source);
          const isRef =
            src.includes('referente') ||
            src.includes('referent') ||
            src.includes('referencia');
          if (!isRef) {
            continue;
          }
          if (src.includes('1') || src.includes('primera') || src.includes('uno')) {
            nextMap.referent1 = item.referenceSourceId;
          }
          if (src.includes('2') || src.includes('segunda') || src.includes('dos')) {
            nextMap.referent2 = item.referenceSourceId;
          }
        }

        this.qualitativeReferenceSourceIdMap.set(nextMap);
      },
      error: () => {
        this.qualitativeReferenceSourceIdMap.set({});
      },
    });
  }

  private getReferenceSourceIdForQualitativeSource(source: QualitativeEvaluationSource): number | null {
    const id = this.qualitativeReferenceSourceIdMap()[source];
    return typeof id === 'number' && Number.isFinite(id) && id > 0 ? id : null;
  }

  protected onMapClick(event: google.maps.MapMouseEvent): void {
    if (!event.latLng) {
      return;
    }

    const selectedPoint = {
      lat: Number(event.latLng.lat().toFixed(6)),
      lng: Number(event.latLng.lng().toFixed(6)),
    };
    const customerCoordinates = this.getSelectedCustomerCoordinates();

    if (customerCoordinates && this.areSameCoordinates(selectedPoint, customerCoordinates)) {
      this.pendingMapPoint.set(selectedPoint);
      this.isLocationConfirmationOpen.set(true);
      return;
    }

    this.applyMapPoint(selectedPoint);
  }

  protected closeLocationConfirmation(): void {
    this.isLocationConfirmationOpen.set(false);
    this.pendingMapPoint.set(null);
  }

  protected confirmUseDetectedLocation(): void {
    const pendingPoint = this.pendingMapPoint();
    if (pendingPoint) {
      this.applyMapPoint(pendingPoint);
    }

    this.closeLocationConfirmation();
  }

  protected canContinue(): boolean {
    return this.getCurrentStepDefinition().canContinue();
  }

  protected getCurrentStepTitle(): string {
    return this.getCurrentStepDefinition().title;
  }

  protected getCurrentStepSubtitle(): string {
    return this.getCurrentStepDefinition().subtitle;
  }

  protected get phoneNumbersArray(): FormArray<FormControl<string>> {
    return this.customerForm.controls.phoneNumbers;
  }

  protected get personalReferencesArray(): FormArray<FormGroup> {
    return this.customerForm.controls.personalReferences;
  }

  protected get creditQuestionnaireResponsesArray(): FormArray<FormGroup> {
    return this.creditQuestionnairePopupForm.controls.responses;
  }


  protected formatDisplayDate(value: unknown): string {
    const date = this.toDateOrNull(value);
    if (!date) {
      return '-';
    }

    return new Intl.DateTimeFormat('es-NI', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(date);
  }

  protected get assetsArray(): FormArray<FormGroup> {
    return this.customerForm.controls.assets;
  }

  protected setQuantitativeCriterionFlowType(index: number, flowTypeValue: string): void {
    if (index < 0 || index >= this.creditQuantitativeCriteria().length) {
      return;
    }

    const resolvedFlowType: CreditFlowType = flowTypeValue === 'Ingreso' || flowTypeValue === 'Egreso'
      ? flowTypeValue
      : '';

    this.creditQuantitativeCriteria.update((criteria) => criteria.map((criterion, criterionIndex) => (
      criterionIndex === index
        ? {
          ...criterion,
          flowType: resolvedFlowType,
        }
        : criterion
    )));
  }

  protected setSearch(value: string): void {
    this.search.set(value);
    this.page.set(1);
  }

  protected setPage(p: number): void {
    const tp = this.totalPages();
    if (p < 1) p = 1;
    if (p > tp) p = tp;
    this.page.set(p);
    this.loadCustomers();
  }

  protected setPageSize(size: number): void {
    this.pageSize.set(Number(size));
    this.page.set(1);
    this.loadCustomers();
  }

  protected getCompletedCustomerName(customer: PicCustomerItem): string {
    if (customer.fullName && customer.fullName.trim().length > 0) {
      return customer.fullName;
    }

    return '-';
  }

  protected getCompletedCustomerBranch(customer: PicCustomerItem): string {
    return customer.branchName ?? customer.areaName ?? '-';
  }

  protected refreshCompletedCustomers(): void {
    this.loadCompletedCustomers();
  }

  protected openCompletionForm(customer: Customer): void {
    this.selectedCustomer.set(customer);
    this.currentStep.set(1);
    this.formSubmitted.set(false);
    this.picFormValidationIssues.set([]);
    this.stepErrorMessage.set('');
    this.submitErrorMessage.set('');
    this.submitSuccessMessage.set('');
    this.isSubmitSuccessDialogOpen.set(false);
    this.isSubmitConfirmationOpen.set(false);
    this.resetFormWithCustomer(customer);
    this.reloadQualitativeWeightsForSelectedCustomer();
  }

  protected closeCompletionForm(): void {
    this.selectedCustomer.set(null);
    this.currentStep.set(1);
    this.formSubmitted.set(false);
    this.picFormValidationIssues.set([]);
    this.stepErrorMessage.set('');
    this.submitErrorMessage.set('');
    this.submitSuccessMessage.set('');
    this.isSubmitSuccessDialogOpen.set(false);
    this.isSubmitConfirmationOpen.set(false);
    this.creditQualitativeWeightsByMacroCriterionId.set({});
    this.creditQualitativeWeightsLoadError.set('');
    this.applyMacroCriterionCatalogToCreditCriteria();
  }

  private reloadQualitativeWeightsForSelectedCustomer(): void {
    this.loadQualitativeWeightsFromAmount(this.resolveCustomerRequestedAmount(this.selectedCustomer()));
  }

  private resolveCustomerRequestedAmount(customer: Customer | null): number | null {
    if (!customer) {
      return null;
    }

    const raw = customer.amount;
    if (raw === null || raw === undefined) {
      return null;
    }

    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      return null;
    }

    return Math.round(parsed);
  }

  private loadQualitativeWeightsFromAmount(amount: number | null): void {
    const resolvedAmount = amount ?? null;
    if (resolvedAmount === null || resolvedAmount <= 0) {
      this.creditQualitativeWeightsByMacroCriterionId.set({});
      this.creditQualitativeWeightsLoadError.set(
        'No se encontró el monto solicitado del prospecto. Los pesos (%) de las variables cualitativas no se pueden calcular.',
      );
      this.applyMacroCriterionCatalogToCreditCriteria();
      return;
    }

    this.creditQualitativeWeightsLoadError.set('');

    this.pendingRequestsDataService.getQuantitativeWeights(resolvedAmount).subscribe({
      next: (items) => {
        const map = this.buildMacroCriterionWeightMap(items);

        if (Object.keys(map).length === 0) {
          this.creditQualitativeWeightsLoadError.set(
            `No hay pesos configurados en el catálogo para el monto solicitado (${this.formatCurrency(resolvedAmount)}).`,
          );
        }

        this.creditQualitativeWeightsByMacroCriterionId.set(map);
        this.applyMacroCriterionCatalogToCreditCriteria();
      },
      error: () => {
        this.creditQualitativeWeightsByMacroCriterionId.set({});
        this.creditQualitativeWeightsLoadError.set(
          'No fue posible cargar los pesos de las variables según el monto solicitado.',
        );
        this.applyMacroCriterionCatalogToCreditCriteria();
      },
    });
  }

  private buildMacroCriterionWeightMap(items: unknown): Record<number, number> {
    const map: Record<number, number> = {};

    for (const raw of Array.isArray(items) ? items : []) {
      if (!raw || typeof raw !== 'object') {
        continue;
      }

      const source = raw as Record<string, unknown>;
      const status = source['status'] ?? source['Status'];
      if (status === false) {
        continue;
      }

      const macroId = Number(source['macroCriterionId'] ?? source['MacroCriterionId'] ?? 0);
      const pct = Number(source['percentageWeight'] ?? source['PercentageWeight'] ?? NaN);
      if (!Number.isFinite(macroId) || macroId <= 0) {
        continue;
      }
      if (!Number.isFinite(pct) || pct < 0) {
        continue;
      }

      map[Math.trunc(macroId)] = pct;
    }

    return map;
  }

  protected confirmSubmitSuccessDialog(): void {
    this.isSubmitSuccessDialogOpen.set(false);
    this.closeCompletionForm();
    this.loadCustomers();

    const selectedBranch = this.branch();
    if (selectedBranch && selectedBranch.trim().length > 0) {
      this.loadCompletedCustomers();
    }
  }

  protected openSubmitConfirmation(): void {
    this.isSubmitConfirmationOpen.set(true);
  }

  protected closeSubmitConfirmation(): void {
    this.isSubmitConfirmationOpen.set(false);
  }

  protected confirmSubmitForm(): void {
    this.isSubmitConfirmationOpen.set(false);
    this.submitForm();
  }

  protected openAssetPopup(): void {
    this.assetPopupSubmitted.set(false);
    this.assetPopupForm.reset({
      assetCode: 'ART-',
      item: '',
      serialNumber: '',
      brand: '',
      model: '',
      color: '',
      itemConditions: '',
      isAvailable: true,
      commercialValue: 0,
      estimatedValue: 0,
      owedAmount: 0,
      netCommercialValue: 0,
      itemEvidencePdf: '',
      observation: '',
    });
    this.onAssetAvailabilityChange();
    this.isAssetPopupOpen.set(true);
  }

  protected updateAssetPopupAmounts(): void {
    const commercialValue = this.parseMonetaryAmount(this.assetPopupForm.controls.commercialValue.value);
    const estimatedValue = this.calculateEstimatedValue(commercialValue, this.assetPopupForm.controls.itemConditions.value);
    const isAvailable = Boolean(this.assetPopupForm.controls.isAvailable.value);
    const owedAmount = isAvailable ? 0 : this.parseMonetaryAmount(this.assetPopupForm.controls.owedAmount.value);
    const netCommercialValue = estimatedValue - owedAmount;

    if (isAvailable) {
      this.assetPopupForm.controls.owedAmount.setValue(0, { emitEvent: false });
    }

    this.assetPopupForm.controls.estimatedValue.setValue(Number(estimatedValue.toFixed(2)), { emitEvent: false });
    this.assetPopupForm.controls.netCommercialValue.setValue(Number(netCommercialValue.toFixed(2)), { emitEvent: false });
  }

  protected preventNegativeNumberInput(event: KeyboardEvent): void {
    if (event.key === '-' || event.key === 'Minus') {
      event.preventDefault();
    }
  }

  protected onNonNegativeNumberInput(controlName: 'commercialValue' | 'owedAmount'): void {
    const control = this.assetPopupForm.controls[controlName];
    const rawValue = String(control.value ?? '').trim();

    if (!rawValue) {
      return;
    }

    const numericValue = Number(rawValue);
    if (!Number.isFinite(numericValue) || numericValue < 0) {
      control.setValue(0, { emitEvent: false });
    }
  }

  protected onAssetAvailabilityChange(): void {
    const isAvailable = Boolean(this.assetPopupForm.controls.isAvailable.value);
    const owedAmountControl = this.assetPopupForm.controls.owedAmount;

    if (isAvailable) {
      owedAmountControl.setValue(0, { emitEvent: false });
      owedAmountControl.disable({ emitEvent: false });
    } else {
      owedAmountControl.enable({ emitEvent: false });
    }

    this.updateAssetPopupAmounts();
  }

  protected onCommerceTypeChange(commerceTypeValue: string): void {
    this.customerForm.controls.commerceType.setValue(commerceTypeValue);
    this.updateBusinessCodeFromCommerceType(commerceTypeValue);
  }

  protected closeAssetPopup(): void {
    this.isAssetPopupOpen.set(false);
    this.assetPopupSubmitted.set(false);
  }

  protected openPersonalReferencePopup(referenceIndex?: number): void {
    this.personalReferencePopupSubmitted.set(false);
    this.editingPersonalReferenceIndex.set(Number.isInteger(referenceIndex) ? referenceIndex ?? null : null);

    const existingReference = Number.isInteger(referenceIndex) ? this.personalReferencesArray.at(referenceIndex ?? -1) : null;
    this.personalReferencePopupForm.reset({
      identityCard: this.formatIdentityCardValue(String(existingReference?.get('identityCard')?.value ?? '')),
      fullName: String(existingReference?.get('fullName')?.value ?? ''),
      phone: this.formatPhoneValue(String(existingReference?.get('phone')?.value ?? '')),
      address: String(existingReference?.get('address')?.value ?? ''),
      kinshipId: this.resolveKinshipIdForUi(existingReference?.get('kinshipId')?.value),
      timeFriendship: String(existingReference?.get('timeFriendship')?.value ?? ''),
    });

    this.isPersonalReferencePopupOpen.set(true);
  }

  protected closePersonalReferencePopup(): void {
    this.isPersonalReferencePopupOpen.set(false);
    this.personalReferencePopupSubmitted.set(false);
    this.editingPersonalReferenceIndex.set(null);
  }

  protected savePersonalReferenceFromPopup(): void {
    this.personalReferencePopupSubmitted.set(true);
    this.personalReferencePopupForm.markAllAsTouched();

    if (!this.personalReferencePopupForm.valid) {
      return;
    }

    const popupValue = this.personalReferencePopupForm.getRawValue();
    const referenceGroup = this.createPersonalReferenceGroup();
    referenceGroup.patchValue({
      identityCard: this.formatIdentityCardValue(String(popupValue.identityCard ?? '')),
      fullName: String(popupValue.fullName ?? '').trim(),
      phone: this.formatPhoneValue(String(popupValue.phone ?? '')),
      address: String(popupValue.address ?? '').trim(),
      kinshipId: this.resolveKinshipIdForUi(popupValue.kinshipId),
      timeFriendship: String(popupValue.timeFriendship ?? '').trim(),
    });

    const editingIndex = this.editingPersonalReferenceIndex();
    if (editingIndex !== null && editingIndex >= 0 && editingIndex < this.personalReferencesArray.length) {
      this.personalReferencesArray.setControl(editingIndex, referenceGroup);
      this.closePersonalReferencePopup();
      return;
    }

    if (this.personalReferencesArray.length >= 3) {
      this.stepErrorMessage.set('Solo se permiten hasta 3 referencias personales.');
      return;
    }

    this.personalReferencesArray.push(referenceGroup);
    this.stepErrorMessage.set('');
    this.closePersonalReferencePopup();
  }

  protected removePersonalReference(index: number): void {
    if (index < 0 || index >= this.personalReferencesArray.length) {
      return;
    }

    this.personalReferencesArray.removeAt(index);
  }

  protected toggleCreditAccordion(section: 'qualitative' | 'quantitative'): void {
    if (section === 'qualitative') {
      this.isCreditQualitativeAccordionOpen.update((isOpen) => !isOpen);
      return;
    }

    this.isCreditQuantitativeAccordionOpen.update((isOpen) => !isOpen);
  }

  protected getQualitativeCriteriaForSource(source: QualitativeEvaluationSource): CreditCriterion[] {
    return this.creditQualitativeCriteriaBySource()[source];
  }

  protected getQualitativeTotalForSource(source: QualitativeEvaluationSource): number {
    return this.calculateCriteriaTotal(this.getQualitativeCriteriaForSource(source));
  }

  /** Peso del catálogo vs % obtenido con las respuestas: "27% / 19%". */
  protected getQualitativeCriterionWeightDisplay(criterion: CreditCriterion): string {
    const catalogWeight = Number(criterion.weight ?? 0);
    const obtainedWeight = this.getQualitativeCriterionObtainedWeightPercent(criterion);

    if (!Number.isFinite(catalogWeight) || catalogWeight <= 0) {
      return '0% / 0%';
    }

    return `${this.formatQualitativePercent(catalogWeight)} / ${this.formatQualitativePercent(obtainedWeight)}`;
  }

  /** Suma de % obtenidos por variable en una fuente (solicitante, referente 1 o 2). */
  protected getQualitativeObtainedWeightTotalForSource(source: QualitativeEvaluationSource): number {
    return this.getQualitativeCriteriaForSource(source).reduce(
      (sum, criterion) => sum + this.getQualitativeCriterionObtainedWeightPercent(criterion),
      0,
    );
  }

  /** Suma de % obtenidos en las 3 encuestas cualitativas. */
  protected getQualitativeObtainedWeightTotalAllSources(): number {
    const sources: QualitativeEvaluationSource[] = ['applicant', 'referent1', 'referent2'];
    return sources.reduce((sum, source) => sum + this.getQualitativeObtainedWeightTotalForSource(source), 0);
  }

  /** Suma de valoraciones de las 3 encuestas cualitativas. */
  protected getQualitativeValuationTotalAllSources(): number {
    const sources: QualitativeEvaluationSource[] = ['applicant', 'referent1', 'referent2'];
    return sources.reduce((sum, source) => sum + this.getQualitativeTotalForSource(source), 0);
  }

  /** Promedio de % obtenidos: (solicitante + ref.1 + ref.2) ÷ 3 → Peso total (%). */
  protected getQualitativeObtainedWeightAverageAllSources(): number {
    return (
      this.getQualitativeObtainedWeightTotalAllSources() / PendingRequests.qualitativeEvaluationSourceCount
    );
  }

  /** Promedio de valoraciones: (solicitante + ref.1 + ref.2) ÷ 3 → Evaluación cualitativa. */
  protected getQualitativeValuationAverageAllSources(): number {
    return this.getQualitativeValuationTotalAllSources() / PendingRequests.qualitativeEvaluationSourceCount;
  }

  protected hasSavedQualitativeQuestionnaire(source: QualitativeEvaluationSource, criterionIndex: number): boolean {
    const key = this.buildCreditQuestionnaireKey('qualitative', criterionIndex, source);
    const record = this.creditQuestionnaireRecords()[key];
    return Boolean(record?.answers?.length);
  }

  protected getQualitativeWeightPercentForSource(source: QualitativeEvaluationSource): string {
    return this.getQualitativeObtainedWeightTotalForSource(source).toFixed(2);
  }

  protected getSelectedCustomerRequestedAmount(): number | null {
    return this.resolveCustomerRequestedAmount(this.selectedCustomer());
  }

  protected getSelectedCustomerRequestedAmountLabel(): string | null {
    const amount = this.getSelectedCustomerRequestedAmount();
    if (amount === null || amount <= 0) {
      return null;
    }

    return this.formatCurrency(amount);
  }

  protected hasQualitativeWeightsForCurrentAmount(): boolean {
    const weights = this.creditQualitativeWeightsByMacroCriterionId();
    return Object.keys(weights).length > 0;
  }

  /** Preguntas y respuestas guardadas de una variable (para resumen paso 7). */
  protected getQualitativeAnswerDetailsForCriterion(
    source: QualitativeEvaluationSource,
    criterionIndex: number,
  ): QualitativeAnswerDetailRow[] {
    const key = this.buildCreditQuestionnaireKey('qualitative', criterionIndex, source);
    const record = this.creditQuestionnaireRecords()[key];
    if (!record?.answers?.length) {
      return [];
    }

    return record.answers.map((answer) => ({
      questionText:
        String(answer.questionText ?? '').trim() ||
        `Pregunta #${answer.questionId}`,
      answerLabel:
        String(answer.answerLabel ?? answer.letter ?? '').trim() ||
        (answer.answerId > 0 ? `Respuesta #${answer.answerId}` : 'Sin respuesta'),
    }));
  }

  protected hasQualitativeAnswerDetailsForSource(source: QualitativeEvaluationSource): boolean {
    const criteria = this.getQualitativeCriteriaForSource(source);
    return criteria.some((_, index) => this.getQualitativeAnswerDetailsForCriterion(source, index).length > 0);
  }

  private cloneCreditCriteriaList(criteria: CreditCriterion[]): CreditCriterion[] {
    return criteria.map((criterion) => ({ ...criterion }));
  }

  protected openCreditCriterionPopup(
    section: CreditSection,
    index: number,
    qualitativeSource?: QualitativeEvaluationSource
  ): void {
    if (section === 'qualitative') {
      if (!qualitativeSource) {
        return;
      }
      this.editingQualitativeSource.set(qualitativeSource);
    } else {
      this.editingQualitativeSource.set(null);
    }

    const criteria =
      section === 'qualitative' && qualitativeSource
        ? this.getQualitativeCriteriaForSource(qualitativeSource)
        : this.creditQuantitativeCriteria();
    const criterion = criteria[index];

    if (!criterion) {
      this.editingQualitativeSource.set(null);
      return;
    }

    this.creditQuestionnairePopupSubmitted.set(false);
    this.creditValuePopupSubmitted.set(false);
    this.editingCreditCriterionSection.set(section);
    this.editingCreditCriterionIndex.set(index);

    if (section === 'qualitative' && qualitativeSource) {
      const globalQuestionnaireId = this.qualitativeQuestionnaireSelectorForm.controls.questionnaireId.value;
      if (!globalQuestionnaireId || globalQuestionnaireId <= 0) {
        this.questionnaireQuestions.set([]);
        this.creditQuestionAnswersByQuestionId.set({});
        this.creditQuestionnaireResponsesArray.clear();
        this.creditQuestionnaireCode.set('');
        this.creditQuestionnairePopupForm.controls.questionnaireId.setValue(null);
        this.questionnaireQuestionsLoadError.set('Seleccione el tipo de cuestionario antes de responder.');
        this.creditQuestionnaireAnswersLoadError.set('');
        this.isLoadingQuestionnaireQuestions.set(false);
        this.isCreditCriterionPopupOpen.set(true);
        return;
      }

      const questionnaireKey = this.buildCreditQuestionnaireKey(section, index, qualitativeSource);
      const savedRecord = this.creditQuestionnaireRecords()[questionnaireKey];

      const selectedQuestionnaireId = globalQuestionnaireId;

      const selectedQuestionnaire = selectedQuestionnaireId
        ? this.creditQuestionnairesCatalog().find((q) => q.questionnaireId === selectedQuestionnaireId) ?? null
        : null;

      this.creditQuestionnaireCode.set(String(selectedQuestionnaire?.questionnaireCode ?? ''));
      this.creditQuestionnairePopupForm.controls.questionnaireId.setValue(selectedQuestionnaireId);

      if (selectedQuestionnaireId && criterion.macroCriterionId) {
        const referenceSourceId = this.getReferenceSourceIdForQualitativeSource(qualitativeSource);
        if (referenceSourceId === null) {
          this.questionnaireQuestions.set([]);
          this.creditQuestionAnswersByQuestionId.set({});
          this.creditQuestionnaireResponsesArray.clear();
          this.questionnaireQuestionsLoadError.set('No se pudieron determinar las fuentes de referencia. Intente recargar.');
          this.creditQuestionnaireAnswersLoadError.set('');
          this.isLoadingQuestionnaireQuestions.set(false);
          return;
        }

        this.loadCreditQuestionsForPopup(
          {
            questionnaireId: selectedQuestionnaireId,
            macroCriterionId: criterion.macroCriterionId,
            referenceSourceId,
          },
          savedRecord?.questionnaireId === selectedQuestionnaireId ? (savedRecord?.answers ?? []) : [],
        );
      } else {
        this.questionnaireQuestions.set([]);
        this.creditQuestionAnswersByQuestionId.set({});
        this.creditQuestionnaireResponsesArray.clear();
        this.questionnaireQuestionsLoadError.set('');
        this.creditQuestionnaireAnswersLoadError.set('');
        this.isLoadingQuestionnaireQuestions.set(false);
      }
    } else {
      this.creditValuePopupForm.controls.value.setValue(this.parseMonetaryAmount(criterion.valuation));
      this.creditValuePopupForm.controls.flowOperation.setValue(criterion.flowType);
    }

    this.isCreditCriterionPopupOpen.set(true);
  }

  protected closeCreditCriterionPopup(): void {
    this.isCreditCriterionPopupOpen.set(false);
    this.creditQuestionnairePopupSubmitted.set(false);
    this.creditValuePopupSubmitted.set(false);
    this.editingCreditCriterionSection.set(null);
    this.editingCreditCriterionIndex.set(null);
    this.editingQualitativeSource.set(null);
    this.creditQuestionnaireCode.set('');
    this.creditQuestionnairePopupForm.reset({ questionnaireId: this.qualitativeQuestionnaireSelectorForm.controls.questionnaireId.value });
    this.questionnaireQuestionsLoadError.set('');
    this.creditQuestionnaireAnswersLoadError.set('');
    this.isLoadingQuestionnaireQuestions.set(false);
    this.questionnaireQuestions.set([]);
    this.creditQuestionAnswersByQuestionId.set({});
    this.creditQuestionnaireResponsesArray.clear();
    this.creditValuePopupForm.reset({ value: 0, flowOperation: '' });
  }

  protected getCreditQuestionnaireQuestions(): CreditQuestion[] {
    const questionnaireId = this.qualitativeQuestionnaireSelectorForm.controls.questionnaireId.value;
    if (!questionnaireId || questionnaireId <= 0) {
      return [];
    }

    return this.questionnaireQuestions();
  }

  protected getCreditQuestionnaireDate(): string {
    const value = this.customerForm.controls.creditEvaluationDate.value;
    const date = value instanceof Date ? value : new Date(String(value ?? ''));

    if (Number.isNaN(date.getTime())) {
      return '';
    }

    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    return `${day}/${month}/${year}`;
  }

  protected canSubmitCreditQuestionnaire(): boolean {
    const questionnaireId = this.qualitativeQuestionnaireSelectorForm.controls.questionnaireId.value;
    if (!questionnaireId || questionnaireId <= 0) {
      return false;
    }

    if (this.creditQuestionnaireResponsesArray.length === 0) {
      return false;
    }

    return this.creditQuestionnaireResponsesArray.controls.every((responseGroup) => responseGroup.valid);
  }

  /** Texto visible del combo (solo nivel; el valor sigue siendo questionnaireId). */
  protected getCreditQuestionnaireSelectLabel(q: CreditQuestionnaireItem): string {
    return this.getCreditQuestionnaireTypeLabel(q.questionnaireType);
  }

  protected getCreditQuestionnaireTypeLabel(questionnaireType: number): string {
    if (questionnaireType === 1) {
      return 'Básico';
    }

    if (questionnaireType === 2) {
      return 'Intermedio';
    }

    if (questionnaireType === 3) {
      return 'Avanzado';
    }

    return 'Desconocido';
  }

  protected getAnswersForQuestion(questionId: number): CreditMacroCriterionAnswerItem[] {
    return this.creditQuestionAnswersByQuestionId()[questionId] ?? [];
  }

  protected getEditingCreditCriterionVariable(): string {
    const section = this.editingCreditCriterionSection();
    const index = this.editingCreditCriterionIndex();

    if (!section || index === null) {
      return '-';
    }

    if (section === 'qualitative') {
      const qSrc = this.editingQualitativeSource();
      if (!qSrc) {
        return '-';
      }

      return this.getQualitativeCriteriaForSource(qSrc)[index]?.variable ?? '-';
    }

    return this.creditQuantitativeCriteria()[index]?.variable ?? '-';
  }

  protected getCreditPopupValueControl(): FormControl<number | null> {
    return this.creditValuePopupForm.controls.value as FormControl<number | null>;
  }

  protected getCreditPopupFlowOperationControl(): FormControl<string | null> {
    return this.creditValuePopupForm.controls.flowOperation as FormControl<string | null>;
  }

  protected getQuantitativeFlowOperationLabel(flowType: CreditFlowType): string {
    if (flowType === 'Ingreso') {
      return 'Sumar';
    }

    if (flowType === 'Egreso') {
      return 'Restar';
    }

    return '-';
  }

  protected saveCreditCriterionFromPopup(): void {
    const section = this.editingCreditCriterionSection();
    const index = this.editingCreditCriterionIndex();

    if (!section || index === null) {
      return;
    }

    if (section === 'qualitative') {
      this.creditQuestionnairePopupSubmitted.set(true);
      this.creditQuestionnairePopupForm.markAllAsTouched();
      this.creditQuestionnaireResponsesArray.markAllAsTouched();

      if (!this.canSubmitCreditQuestionnaire()) {
        return;
      }

      const questionnaireId = Number(this.qualitativeQuestionnaireSelectorForm.controls.questionnaireId.value ?? 0);
      if (!Number.isFinite(questionnaireId) || questionnaireId <= 0) {
        return;
      }

      const qualitativeSource = this.editingQualitativeSource();
      if (!qualitativeSource) {
        return;
      }

      const selectedQuestionnaire = this.creditQuestionnairesCatalog().find((q) => q.questionnaireId === questionnaireId) ?? null;
      if (!selectedQuestionnaire) {
        return;
      }

      const questions = this.questionnaireQuestions();
      const answers = this.creditQuestionnaireResponsesArray.controls.map((responseControl) => {
          const questionId = Number(responseControl.get('questionId')?.value ?? 0);
          const rawAnswerId = responseControl.get('answerId')?.value;
          const answerId =
            rawAnswerId === null || rawAnswerId === undefined || rawAnswerId === ''
              ? 0
              : Number(rawAnswerId);
          const answer = this.getAnswersForQuestion(questionId).find((a) => a.answerId === answerId);
          const questionText = questions.find((q) => q.id === questionId)?.text ?? '';
          const answerLabel = String(answer?.letter ?? '').trim();
        return {
          questionId,
          answerId,
          letter: answerLabel,
          numericValue: Number(answer?.numericValue ?? 0),
          questionText,
          answerLabel,
        };
      });

      const questionnaireKey = this.buildCreditQuestionnaireKey(section, index, qualitativeSource);
      this.creditQuestionnaireRecords.update((records) => ({
        ...records,
        [questionnaireKey]: {
          questionnaireId: selectedQuestionnaire.questionnaireId,
          questionnaireCode: selectedQuestionnaire.questionnaireCode,
          questionnaireType: selectedQuestionnaire.questionnaireType,
          answers,
        },
      }));

      const averageValuation = this.calculateAverageQuestionnaireValuation(answers);
      const criterionRating = averageValuation.toFixed(2);
      const criteria = this.getQualitativeCriteriaForSource(qualitativeSource);
      const criterionWeight = Number(criteria[index]?.weight ?? 0);
      const criterionValuation = ((criterionWeight / 100) * averageValuation).toFixed(2);

      this.creditQualitativeCriteriaBySource.update((bySource) => ({
        ...bySource,
        [qualitativeSource]: bySource[qualitativeSource].map((criterion, criterionIndex) => (
          criterionIndex === index
            ? { ...criterion, rating: criterionRating, valuation: criterionValuation }
            : criterion
        )),
      }));

      this.updateCreditResultsSummary();
      this.closeCreditCriterionPopup();
      this.showSavedNotificationMessage(true);
      return;
    }

    this.creditValuePopupSubmitted.set(true);
    this.creditValuePopupForm.markAllAsTouched();

    if (!this.creditValuePopupForm.valid) {
      return;
    }

    const value = Math.max(0, Number(this.creditValuePopupForm.controls.value.value ?? 0));
    const flowOperation = this.creditValuePopupForm.controls.flowOperation.value;
    const resolvedFlowType: CreditFlowType = flowOperation === 'Ingreso' || flowOperation === 'Egreso'
      ? flowOperation
      : '';
    const criterionValuation = value.toFixed(1);

    const updateCriterion = (criterion: CreditCriterion): CreditCriterion => ({
      ...criterion,
      rating: criterion.rating,
      valuation: criterionValuation,
      flowType: resolvedFlowType,
    });

    this.creditQuantitativeCriteria.update((criteria) => criteria.map((criterion, criterionIndex) => (
      criterionIndex === index ? updateCriterion(criterion) : criterion
    )));

    this.updateCreditResultsSummary();
    this.closeCreditCriterionPopup();
  }

  private syncCreditQuestionnaireResponses(questions: CreditQuestion[], answers: CreditQuestionAnswer[]): void {
    this.creditQuestionnaireResponsesArray.clear();

    const answerByQuestionId = new Map<number, CreditQuestionAnswer>(answers.map((answer) => [answer.questionId, answer]));

    for (const question of questions) {
      const existingAnswer = answerByQuestionId.get(question.id);
      this.creditQuestionnaireResponsesArray.push(this.createCreditQuestionnaireResponseGroup(question, existingAnswer));
    }
  }

  private createCreditQuestionnaireResponseGroup(question: CreditQuestion, answer?: CreditQuestionAnswer): FormGroup {
    return this.formBuilder.group({
      questionId: [question.id, Validators.required],
      answerId: [answer?.answerId ?? null, Validators.required],
    });
  }

  private buildCreditQuestionnaireKey(
    section: CreditSection,
    index: number,
    qualitativeSource?: QualitativeEvaluationSource | null
  ): string {
    if (section === 'qualitative' && qualitativeSource) {
      return `${section}-${qualitativeSource}-${index}`;
    }

    return `${section}-${index}`;
  }

  private loadCreditQuestionsForPopup(
    params: { questionnaireId: number; macroCriterionId: number; referenceSourceId: number },
    answers: CreditQuestionAnswer[],
  ): void {
    this.questionnaireQuestionsLoadError.set('');
    this.creditQuestionnaireAnswersLoadError.set('');
    this.questionnaireQuestions.set([]);
    this.creditQuestionAnswersByQuestionId.set({});
    this.creditQuestionnaireResponsesArray.clear();

    const section = this.editingCreditCriterionSection();
    const index = this.editingCreditCriterionIndex();
    const qualitativeSource = this.editingQualitativeSource();
    if (section !== 'qualitative' || index === null || !qualitativeSource) {
      return;
    }

    this.isLoadingQuestionnaireQuestions.set(true);

    this.pendingRequestsDataService.getCreditQuestions(params).subscribe({
      next: (raw) => {
        const normalized = (Array.isArray(raw) ? raw : [])
          .map((q) => ({
            macroCriterionQuestionId: Number((q as CreditMacroCriterionQuestionItem).macroCriterionQuestionId ?? 0),
            macroCriterionId: Number((q as CreditMacroCriterionQuestionItem).macroCriterionId ?? 0),
            referenceSourceId: Number((q as CreditMacroCriterionQuestionItem).referenceSourceId ?? 0),
            number: Number((q as CreditMacroCriterionQuestionItem).number ?? 0),
            question: String((q as CreditMacroCriterionQuestionItem).question ?? '').trim(),
            level: Number((q as CreditMacroCriterionQuestionItem).level ?? 0),
            status: Boolean((q as CreditMacroCriterionQuestionItem).status ?? true),
          }))
          .filter((q) => q.status)
          .filter((q) => Number.isFinite(q.macroCriterionQuestionId) && q.macroCriterionQuestionId > 0)
          .filter((q) => q.question.length > 0)
          .sort((a, b) => a.number - b.number || a.macroCriterionQuestionId - b.macroCriterionQuestionId);

        const questions: CreditQuestion[] = normalized.map((q) => ({
          id: q.macroCriterionQuestionId,
          text: q.question,
          number: q.number,
          level: q.level,
        }));

        this.questionnaireQuestions.set(questions);

        const questionIds = questions.map((q) => q.id);
        if (questionIds.length === 0) {
          this.isLoadingQuestionnaireQuestions.set(false);
          this.syncCreditQuestionnaireResponses([], answers);
          return;
        }

        const requests: Record<string, ReturnType<PendingRequestsDataService['getCreditAnswers']>> = {};
        for (const qId of questionIds) {
          requests[String(qId)] = this.pendingRequestsDataService.getCreditAnswers(qId);
        }

        forkJoin(requests).subscribe({
          next: (answersById) => {
            const map: Record<number, CreditMacroCriterionAnswerItem[]> = {};
            for (const [key, list] of Object.entries(answersById)) {
              const qId = Number(key);
              map[qId] = (Array.isArray(list) ? list : [])
                .map((a) => ({
                  answerId: Number((a as CreditMacroCriterionAnswerItem).answerId ?? 0),
                  macroCriterionQuestionId: Number((a as CreditMacroCriterionAnswerItem).macroCriterionQuestionId ?? 0),
                  letter: String((a as CreditMacroCriterionAnswerItem).letter ?? '').trim(),
                  numericValue: Number((a as CreditMacroCriterionAnswerItem).numericValue ?? 0),
                  status: Boolean((a as CreditMacroCriterionAnswerItem).status ?? true),
                }))
                .filter((a) => a.status)
                .filter((a) => Number.isFinite(a.answerId) && a.answerId > 0)
                .sort((a, b) => a.answerId - b.answerId);
            }

            this.creditQuestionAnswersByQuestionId.set(map);
            this.creditQuestionnaireAnswersLoadError.set('');
            this.syncCreditQuestionnaireResponses(questions, answers);
            this.isLoadingQuestionnaireQuestions.set(false);
          },
          error: () => {
            this.isLoadingQuestionnaireQuestions.set(false);
            this.creditQuestionAnswersByQuestionId.set({});
            this.syncCreditQuestionnaireResponses(questions, answers);
            this.creditQuestionnaireAnswersLoadError.set(
              'Las preguntas se cargaron, pero no fue posible cargar las opciones de calificación. Revisa el endpoint de respuestas.',
            );
          },
        });
      },
      error: () => {
        this.isLoadingQuestionnaireQuestions.set(false);
        this.questionnaireQuestions.set([]);
        this.creditQuestionAnswersByQuestionId.set({});
        this.creditQuestionnaireResponsesArray.clear();
        this.questionnaireQuestionsLoadError.set('No fue posible cargar las preguntas del cuestionario.');
      },
    });
  }

  private calculateAverageQuestionnaireValuation(answers: CreditQuestionAnswer[]): number {
    if (answers.length === 0) {
      return 0;
    }

    const total = answers.reduce((sum, answer) => sum + (Number(answer.numericValue ?? 0) || 0), 0);

    return total / answers.length;
  }

  private resolveCriterionRatingFromValuation(valuation: number): string {
    if (valuation >= 4.5) {
      return 'A';
    }

    if (valuation >= 3.5) {
      return 'B';
    }

    if (valuation >= 2.5) {
      return 'C';
    }

    if (valuation >= 1.5) {
      return 'D';
    }

    return 'E';
  }

  private updateCreditResultsSummary(): void {
    const averageObtainedWeight = this.getQualitativeObtainedWeightAverageAllSources();
    const averageQualitativeValuation = this.getQualitativeValuationAverageAllSources();
    const quantitativeAverage = this.calculateCriteriaAverage(this.creditQuantitativeCriteria());

    this.customerForm.controls.creditTotalWeight.setValue(averageObtainedWeight.toFixed(2));
    this.customerForm.controls.creditQualitativeResult.setValue(averageQualitativeValuation.toFixed(2));
    this.customerForm.controls.creditQuantitativeResult.setValue(quantitativeAverage.toFixed(2));
  }

  /** % del peso del catálogo que se obtuvo: (calificación / 5) × peso. */
  private getQualitativeCriterionObtainedWeightPercent(criterion: CreditCriterion): number {
    const catalogWeight = Number(criterion.weight ?? 0);
    const rating = Number(criterion.rating);

    if (!Number.isFinite(catalogWeight) || catalogWeight <= 0) {
      return 0;
    }

    if (!Number.isFinite(rating) || criterion.rating === 'N/A') {
      return 0;
    }

    return (rating / PendingRequests.qualitativeRatingMax) * catalogWeight;
  }

  private formatQualitativePercent(value: number): string {
    if (!Number.isFinite(value)) {
      return '0%';
    }

    const rounded = Math.round(value * 100) / 100;
    const label = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2);
    return `${label}%`;
  }

  private calculateCriteriaTotal(criteria: CreditCriterion[]): number {
    if (criteria.length === 0) {
      return 0;
    }

    return criteria.reduce((sum, criterion) => {
      const valuation = Number(criterion.valuation ?? 0);
      return Number.isFinite(valuation) ? sum + valuation : sum;
    }, 0);
  }

  private calculateCriteriaAverage(criteria: CreditCriterion[]): number {
    if (criteria.length === 0) {
      return 0;
    }

    const total = criteria.reduce((sum, criterion) => {
      const valuation = Number(criterion.valuation ?? 0);
      return Number.isFinite(valuation) ? sum + valuation : sum;
    }, 0);

    return total / criteria.length;
  }

  private calculateQuantitativeTotalByFlowType(flowType: Exclude<CreditFlowType, ''>): number {
    return this.creditQuantitativeCriteria().reduce((sum, criterion) => {
      if (criterion.flowType !== flowType) {
        return sum;
      }

      const valuation = Number(criterion.valuation ?? 0);
      return Number.isFinite(valuation) ? sum + valuation : sum;
    }, 0);
  }

  protected openImagePreview(url: string | null): void {
    this.imagePreviewUrl.set(url || '/assets/IdentityCard.png');
    this.isImagePreviewOpen.set(true);

    if (this.shouldSkipImagePreviewTransitions()) {
      this.isImagePreviewVisible.set(true);
      return;
    }

    this.isImagePreviewVisible.set(false);
    requestAnimationFrame(() => {
      this.isImagePreviewVisible.set(true);
    });
  }

  protected closeImagePreview(): void {
    if (!this.isImagePreviewOpen()) {
      return;
    }

    if (this.shouldSkipImagePreviewTransitions()) {
      this.finalizeImagePreviewClose();
      return;
    }

    this.isImagePreviewVisible.set(false);
  }

  protected onImagePreviewTransitionEnd(event: TransitionEvent): void {
    if (event.target !== event.currentTarget || event.propertyName !== 'opacity') {
      return;
    }

    if (this.isImagePreviewVisible()) {
      return;
    }

    this.finalizeImagePreviewClose();
  }

  private finalizeImagePreviewClose(): void {
    this.isImagePreviewOpen.set(false);
    this.isImagePreviewVisible.set(false);
    this.imagePreviewUrl.set('');
  }

  private shouldSkipImagePreviewTransitions(): boolean {
    return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  protected confirmAddAssetFromPopup(): void {
    this.updateAssetPopupAmounts();
    this.assetPopupSubmitted.set(true);
    this.assetPopupForm.markAllAsTouched();

    if (!this.assetPopupForm.valid) {
      return;
    }

    const popupValue = this.assetPopupForm.getRawValue();
    const newAsset = this.createAssetGroup();
    newAsset.patchValue({
      assetCode: popupValue.assetCode ?? '',
      item: popupValue.item ?? '',
      serialNumber: popupValue.serialNumber ?? '',
      brand: this.parseAssetBrandId(popupValue.brand),
      model: popupValue.model ?? 'N/A',
      color: popupValue.color ?? '',
      itemConditions: popupValue.itemConditions ?? '',
      commercialValue: Number(popupValue.commercialValue ?? 0),
      estimatedValue: Number(popupValue.estimatedValue ?? 0),
      owedAmount: Number(popupValue.owedAmount ?? 0),
      netCommercialValue: Number(popupValue.netCommercialValue ?? 0),
      disposition: popupValue.isAvailable ? 'Disponible' : 'Prendado',
      observation: popupValue.observation ?? '',
    });

    // Set evidence file directly to preserve the File object reference
    // patchValue can lose File objects due to validator coercion in the destination control
    const evidenceFile = popupValue.itemEvidencePdf;
    if (evidenceFile instanceof File) {
      newAsset.controls['itemEvidencePdf'].setValue(evidenceFile);
    }

    this.assetsArray.push(newAsset);
    this.updateTotalAssetValueFromAssets();
    this.closeAssetPopup();
  }

  protected addPhoneNumber(): void {
    this.phoneNumbersArray.push(this.formBuilder.nonNullable.control('', [Validators.required, Validators.pattern(this.phonePattern)]));
  }

  protected removePhoneNumber(index: number): void {
    if (this.phoneNumbersArray.length === 1) {
      this.phoneNumbersArray.at(0).setValue('');
      return;
    }
    this.phoneNumbersArray.removeAt(index);
  }

  protected previousStep(): void {
    const previous = this.currentStep() - 1;
    if (previous >= 1) {
      this.stepErrorMessage.set('');
      this.currentStep.set(previous as PendingRequestStepId);
    }
  }

  protected nextStep(): void {
    if (!this.canContinue()) {
      this.stepErrorMessage.set(this.getCurrentStepDefinition().getErrorMessage());
      return;
    }

    this.stepErrorMessage.set('');
    const next = this.currentStep() + 1;
    if (next <= this.totalSteps) {
      this.currentStep.set(next as PendingRequestStepId);
    }
  }

  protected submitForm(): void {
    const formIsValid = this.customerForm.valid;
    this.formSubmitted.set(true);
    this.customerForm.markAllAsTouched();
    this.stepErrorMessage.set('');
    this.picFormValidationIssues.set([]);

    if (!formIsValid) {
      const issues = this.buildCustomerFormValidationIssueList();
      this.picFormValidationIssues.set(issues);
      this.logPicFormValidation('Formulario del PIC inválido', issues, {
        customerFormStatus: this.customerForm.status,
        selectedCustomerId: this.selectedCustomer()?.customerId ?? null,
      });
      return;
    }

    if (!this.getSummaryPayload()) {
      const issues = [
        'No hay prospecto seleccionado: elige un cliente en la lista (paso 1) antes de registrar el PIC.',
      ];
      this.picFormValidationIssues.set(issues);
      this.logPicFormValidation('getSummaryPayload() devolvió null', issues, {
        selectedCustomer: this.selectedCustomer(),
      });
      return;
    }

    const transactionalEmployeeId = this.resolveTransactionalEmployeeId();
    if (transactionalEmployeeId === null) {
      const issues = [
        'Falta el identificador de empleado en la sesión (employeeId). Vuelve a iniciar sesión para registrar el perfil, o verifica que el login devuelva un userId numérico.',
      ];
      this.picFormValidationIssues.set(issues);
      this.logPicFormValidation('employeeId no resuelto', issues, { userIdRaw: this.sessionService.userId() });
      this.submitErrorMessage.set(issues[0]);
      return;
    }

    const formData = this.buildCreateCustomerFormData();
    if (!formData) {
      const issues = this.buildCreateCustomerFormDataBlockers();
      this.picFormValidationIssues.set(issues);
      this.logPicFormValidation('No se pudo armar FormData (create-customer)', issues, {
        birthDateRaw: this.customerForm.getRawValue().birthDate,
        qualitativeSnapshot: this.buildQualitativeSubmitDebugSnapshot(),
      });
      return;
    }

    this.logPicSubmitPreview(formData, transactionalEmployeeId);

    this.isSubmitting.set(true);
    this.submitErrorMessage.set('');
    this.submitSuccessMessage.set('');

    this.pendingRequestsDataService.createCustomer(formData).subscribe({
      next: (_response: unknown) => {
        this.isSubmitting.set(false);
        const backendMessage = this.extractBackendMessage(_response);
        this.logPicSubmitSuccess(_response, backendMessage);
        this.submitSuccessMessage.set(
          backendMessage || 'Cliente creado correctamente.'
        );
        this.formSubmitted.set(false);
        this.picFormValidationIssues.set([]);
        this.isSubmitSuccessDialogOpen.set(true);
      },
      error: (error: HttpErrorResponse) => {
        this.isSubmitting.set(false);
        this.logPicHttpError(error, {
          qualitativeSnapshot: this.buildQualitativeSubmitDebugSnapshot(),
          formDataKeys: this.buildFormDataKeysSummary(formData),
          formDataFieldCount: this.countFormDataEntries(formData),
        });
        const aggregated = this.extractAllBackendErrorMessages(error.error);
        const fallback =
          this.extractBackendMessage(error.error) ??
          this.extractBackendMessage(error.message);
        const lines =
          aggregated.length > 0
            ? aggregated.map((line, index) => `${index + 1}. ${line}`).join('\n')
            : null;
        this.submitErrorMessage.set(
          error.status === 0
            ? 'No se pudo conectar con el servidor para registrar el cliente.'
            : lines ??
                fallback ??
                'No fue posible registrar el cliente en este momento.'
        );
      },
    });
  }

  protected getIdentityCardValidationMessage(control: AbstractControl | null, label = 'Cédula'): string {
    if (!control || !(control.touched || this.formSubmitted())) {
      return '';
    }

    if (control.hasError('required')) {
      return `${label} es obligatoria.`;
    }

    if (control.hasError('pattern')) {
      return `${label} debe tener el formato 000-000000-0000A.`;
    }

    return '';
  }

  protected getPhoneValidationMessage(control: AbstractControl | null, label = 'Número de teléfono'): string {
    if (!control || !(control.touched || this.formSubmitted())) {
      return '';
    }

    if (control.hasError('required')) {
      return `${label} es obligatorio.`;
    }

    if (control.hasError('pattern')) {
      return `${label} debe tener el formato 0000-0000.`;
    }

    return '';
  }

  protected getEmailValidationMessage(control: AbstractControl | null, label = 'Correo electrónico'): string {
    if (!control || !(control.touched || this.formSubmitted())) {
      return '';
    }

    if (control.hasError('required')) {
      return `${label} es obligatorio.`;
    }

    if (control.hasError('maxlength')) {
      return `${label} admite como máximo 128 caracteres.`;
    }

    if (control.hasError('email')) {
      return `${label} no es válido. Usa un formato con @ y dominio (ej. nombre@gmail.com, cuenta@hotmail.com).`;
    }

    return '';
  }

  protected formatCurrency(value: unknown): string {
    const numericValue = Number(value ?? 0);
    if (!Number.isFinite(numericValue)) {
      return 'C$0.00';
    }

    return new Intl.NumberFormat('es-NI', {
      style: 'currency',
      currency: 'NIO',
      currencyDisplay: 'symbol',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(numericValue);
  }

  private describeAngularValidationErrors(errors: ValidationErrors): string[] {
    const messages: string[] = [];
    for (const key of Object.keys(errors)) {
      const err = errors[key] as Record<string, unknown> | string | boolean | undefined;
      switch (key) {
        case 'required':
          messages.push('campo obligatorio');
          break;
        case 'minlength': {
          const min = typeof err === 'object' && err !== null ? Number((err as { requiredLength?: unknown }).requiredLength) : NaN;
          messages.push(Number.isFinite(min) ? `mínimo ${min} caracteres` : 'longitud insuficiente');
          break;
        }
        case 'maxlength': {
          const max = typeof err === 'object' && err !== null ? Number((err as { requiredLength?: unknown }).requiredLength) : NaN;
          messages.push(Number.isFinite(max) ? `máximo ${max} caracteres` : 'longitud excesiva');
          break;
        }
        case 'min': {
          const min = typeof err === 'object' && err !== null ? (err as { min?: unknown }).min : err;
          messages.push(`valor mínimo ${String(min)}`);
          break;
        }
        case 'max': {
          const max = typeof err === 'object' && err !== null ? (err as { max?: unknown }).max : err;
          messages.push(`valor máximo ${String(max)}`);
          break;
        }
        case 'pattern':
          messages.push('formato no válido');
          break;
        case 'email':
          messages.push('correo electrónico no válido (debe incluir @ y dominio, p. ej. usuario@gmail.com)');
          break;
        case 'pdfOnly':
          messages.push('el soporte del activo debe ser un archivo PDF');
          break;
        default:
          messages.push(
            typeof err === 'object' && err !== null ? `${key}: ${JSON.stringify(err)}` : `${key}: ${String(err)}`,
          );
      }
    }
    return messages;
  }

  private resolveCustomerFormFieldHumanLabel(path: string): string {
    const leafLabels: Record<string, string> = {
      areaName: 'Área / zona operativa',
      documentType: 'Tipo de documento',
      identityCard: 'Cédula',
      name: 'Nombres',
      surname: 'Apellidos',
      birthDate: 'Fecha de nacimiento',
      beneficiaryOwnAction: 'Beneficiario (acción propia)',
      beneficiaryName: 'Nombre del beneficiario',
      beneficiaryLastName: 'Apellido del beneficiario',
      beneficiaryKinshipId: 'Parentesco del beneficiario',
      maritalStatusId: 'Estado civil',
      profession: 'Profesión',
      address: 'Dirección del cliente',
      nationality: 'Nacionalidad',
      personType: 'Tipo de persona',
      zoneDepartment: 'Departamento',
      zoneMunicipality: 'Municipio',
      email: 'Correo electrónico',
      businessLatitude: 'Latitud del comercio',
      businessLongitude: 'Longitud del comercio',
      evaluationNumber: 'Número de evaluación patrimonial',
      evaluationDate: 'Fecha de evaluación patrimonial',
      patrimonyObservation: 'Observación patrimonial',
      totalAssetValue: 'Total activos',
      totalLiabilityValue: 'Total pasivos',
      creditEvaluationType: 'Tipo de evaluación crediticia',
      creditEvaluationDate: 'Fecha de evaluación crediticia',
      creditTotalWeight: 'Peso total (%)',
      creditQualitativeResult: 'Resultado cualitativo',
      creditQuantitativeResult: 'Resultado cuantitativo',
      creditQualitativeObservation: 'Apreciación cualitativa',
      creditQuantitativeObservation: 'Apreciación cuantitativa',
      commerceType: 'Categoría de comercio',
      commerceBusinessName: 'Nombre del negocio',
      commerceBusinessType: 'Formal / Informal',
      commerceAddress: 'Dirección del comercio',
      commerceNote: 'Nota del comercio',
      operatingTime: 'Tiempo de operación del negocio',
      employeesNumber: 'Número de empleados',
      fullName: 'Nombre completo',
      phone: 'Teléfono',
      kinshipId: 'Parentesco',
      timeFriendship: 'Tiempo de conocerse',
      assetCode: 'Código del bien',
      item: 'Ítem / descripción del bien',
      brand: 'Marca',
      model: 'Modelo',
      serialNumber: 'Serie',
      color: 'Color',
      itemConditions: 'Condición del bien',
      commercialValue: 'Valor comercial',
      estimatedValue: 'Valor estimado',
      owedAmount: 'Monto adeudado',
      netCommercialValue: 'Valor neto comercial',
      disposition: 'Disposición (disponible / prendado)',
      itemEvidencePdf: 'Documento PDF del bien',
      observation: 'Observación del bien',
    };

    const phoneMatch = /^phoneNumbers\[(\d+)]$/.exec(path);
    if (phoneMatch) {
      return `Teléfono ${Number(phoneMatch[1]) + 1}`;
    }

    const refMatch = /^personalReferences\[(\d+)]\.(.+)$/.exec(path);
    if (refMatch) {
      const n = Number(refMatch[1]) + 1;
      const leaf = refMatch[2];
      return `Referencia personal ${n} · ${leafLabels[leaf] ?? leaf}`;
    }

    const assetMatch = /^assets\[(\d+)]\.(.+)$/.exec(path);
    if (assetMatch) {
      const n = Number(assetMatch[1]) + 1;
      const leaf = assetMatch[2];
      return `Activo ${n} · ${leafLabels[leaf] ?? leaf}`;
    }

    const leaf = path.includes('.') ? path.slice(path.lastIndexOf('.') + 1) : path;
    return leafLabels[leaf] ?? path;
  }

  private appendInvalidCustomerFormLeaves(control: AbstractControl, path: string, out: string[]): void {
    if (control.disabled) {
      return;
    }

    if (control.valid) {
      return;
    }

    if (control instanceof FormControl) {
      if (control.errors && Object.keys(control.errors).length > 0) {
        const msgs = this.describeAngularValidationErrors(control.errors);
        const label = this.resolveCustomerFormFieldHumanLabel(path);
        out.push(`${label}: ${msgs.join(' · ')}`);
      }
      return;
    }

    if (control instanceof FormGroup) {
      for (const key of Object.keys(control.controls)) {
        const child = control.get(key);
        if (!child) {
          continue;
        }
        const childPath = path ? `${path}.${key}` : key;
        this.appendInvalidCustomerFormLeaves(child, childPath, out);
      }
      return;
    }

    if (control instanceof FormArray) {
      for (let i = 0; i < control.length; i += 1) {
        const child = control.at(i);
        const childPath = `${path}[${i}]`;
        this.appendInvalidCustomerFormLeaves(child, childPath, out);
      }
    }
  }

  private buildCustomerFormValidationIssueList(): string[] {
    const out: string[] = [];
    this.appendInvalidCustomerFormLeaves(this.customerForm, '', out);
    return out;
  }

  private buildCreateCustomerFormDataBlockers(): string[] {
    const issues: string[] = [];
    if (!this.selectedCustomer()) {
      issues.push('No hay prospecto seleccionado (no se puede armar el FormData).');
    }
    if (this.resolveTransactionalEmployeeId() === null) {
      issues.push('Falta el identificador de empleado en la sesión (employeeId / userId).');
    }
    const birthRaw = this.customerForm.getRawValue().birthDate;
    if (!this.parseBirthDateControl(birthRaw)) {
      issues.push('Fecha de nacimiento vacía o inválida: corrígela en el paso 1 (formato de fecha requerido).');
    }
    const beneficiaryKinshipRaw = Number(this.customerForm.getRawValue().beneficiaryKinshipId);
    if (!Number.isFinite(beneficiaryKinshipRaw) || beneficiaryKinshipRaw < 1) {
      issues.push('Seleccione el parentesco del beneficiario (Kinship/Get-Kinships).');
    }

    const questionnaireId = this.qualitativeQuestionnaireSelectorForm.controls.questionnaireId.value;
    if (!questionnaireId || questionnaireId <= 0) {
      issues.push('Seleccione el tipo de cuestionario cualitativo en el paso 5 (Evaluación crediticia).');
    }

    const qualitativeSources: QualitativeEvaluationSource[] = ['applicant', 'referent1', 'referent2'];
    const sourceLabels: Record<QualitativeEvaluationSource, string> = {
      applicant: 'Solicitante',
      referent1: 'Referente 1',
      referent2: 'Referente 2',
    };

    for (const source of qualitativeSources) {
      const criteria = this.getQualitativeCriteriaForSource(source);
      for (let index = 0; index < criteria.length; index += 1) {
        if (!this.hasSavedQualitativeQuestionnaire(source, index)) {
          const variable = criteria[index]?.variable ?? `variable #${index + 1}`;
          issues.push(
            `Complete el cuestionario cualitativo (${sourceLabels[source]} · ${variable}): abra la variable, responda y guarde.`,
          );
        }
      }
    }

    return issues;
  }

  private logPicFormValidation(context: string, issues: string[], extras?: Record<string, unknown>): void {
    if (typeof console === 'undefined') {
      return;
    }
    console.groupCollapsed(`${this.picDebugLogPrefix} ${context}`);
    console.info('Problemas detectados:', issues.length);
    if (issues.length > 0) {
      console.table(issues.map((detail, i) => ({ '#': i + 1, detalle: detail })));
    }
    if (extras && Object.keys(extras).length > 0) {
      console.info('Contexto adicional:', extras);
    }
    console.groupEnd();
  }

  private logPicHttpError(error: HttpErrorResponse, extras?: Record<string, unknown>): void {
    if (typeof console === 'undefined') {
      return;
    }
    const aggregated = this.extractAllBackendErrorMessages(error.error);
    console.group(`${this.picDebugLogPrefix} Error HTTP al registrar cliente (Pic/create-customer)`);
    console.error('HTTP status:', error.status, error.statusText);
    console.error('URL:', error.url ?? '(no disponible)');
    console.error('Método esperado: POST multipart/form-data');
    if (aggregated.length > 0) {
      console.table(aggregated.map((line, i) => ({ '#': i + 1, mensaje: line })));
    } else {
      console.error('Cuerpo de error (raw):', error.error);
    }
    if (extras && Object.keys(extras).length > 0) {
      console.info('Contexto de depuración:', extras);
    }
    console.groupEnd();
  }

  private logPicSubmitPreview(formData: FormData, employeeId: number): void {
    if (typeof console === 'undefined') {
      return;
    }

    const customer = this.selectedCustomer();
    console.groupCollapsed(`${this.picDebugLogPrefix} Pre-envío Pic/create-customer`);
    console.info('Endpoint:', 'POST api/Pic/create-customer');
    console.info('employeeId:', employeeId);
    console.info('customerId (prospecto):', customer?.customerId ?? null);
    console.info('identCardnumber:', customer?.identCardnumber ?? null);
    console.info('monto solicitado:', this.getSelectedCustomerRequestedAmount());
    console.info(
      'peso total cualitativo (% obtenido, promedio 3 fuentes):',
      this.customerForm.controls.creditTotalWeight.value,
    );
    console.info(
      'evaluación cualitativa (promedio valoraciones 3 fuentes):',
      this.customerForm.controls.creditQualitativeResult.value,
    );
    console.table(this.buildQualitativeSubmitDebugTable());
    console.info('FormData — total de campos:', this.countFormDataEntries(formData));
    console.debug('FormData — claves enviadas:', this.buildFormDataKeysSummary(formData));
    console.groupEnd();
  }

  private logPicSubmitSuccess(response: unknown, message: string | null): void {
    if (typeof console === 'undefined') {
      return;
    }
    console.groupCollapsed(`${this.picDebugLogPrefix} Pic/create-customer OK`);
    console.info('Mensaje:', message ?? '(sin mensaje)');
    console.debug('Respuesta:', response);
    console.groupEnd();
  }

  private buildQualitativeSubmitDebugSnapshot(): Record<string, unknown> {
    return {
      questionnaireId: this.qualitativeQuestionnaireSelectorForm.controls.questionnaireId.value,
      pesoTotalObtenidoSuma: this.getQualitativeObtainedWeightTotalAllSources(),
      pesoTotalObtenidoPromedio: this.getQualitativeObtainedWeightAverageAllSources(),
      valoracionTotalSuma: this.getQualitativeValuationTotalAllSources(),
      valoracionTotalPromedio: this.getQualitativeValuationAverageAllSources(),
      fuentes: this.buildQualitativeSubmitDebugTable(),
    };
  }

  private buildQualitativeSubmitDebugTable(): Array<Record<string, string | number>> {
    const rows: Array<Record<string, string | number>> = [];

    for (const sourceBlock of this.qualitativeEvaluationSources) {
      const criteria = this.getQualitativeCriteriaForSource(sourceBlock.key);
      for (let index = 0; index < criteria.length; index += 1) {
        const criterion = criteria[index];
        const details = this.getQualitativeAnswerDetailsForCriterion(sourceBlock.key, index);
        if (details.length === 0) {
          rows.push({
            fuente: sourceBlock.label,
            variable: criterion.variable,
            preguntas: 0,
            detalle: 'Sin cuestionario guardado',
          });
          continue;
        }

        for (const detail of details) {
          rows.push({
            fuente: sourceBlock.label,
            variable: criterion.variable,
            pregunta: detail.questionText,
            escala: detail.answerLabel,
            peso: criterion.weight,
            calificacion: criterion.rating,
            valoracion: criterion.valuation,
          });
        }
      }
    }

    return rows;
  }

  private countFormDataEntries(formData: FormData): number {
    let count = 0;
    formData.forEach(() => {
      count += 1;
    });
    return count;
  }

  private buildFormDataKeysSummary(formData: FormData | null): string[] {
    if (!formData) {
      return [];
    }

    const keys: string[] = [];
    formData.forEach((_value, key) => {
      keys.push(key);
    });
    return keys.sort();
  }

  private getCurrentStepDefinition(): PendingRequestStepDefinition {
    return this.stepDefinitions.find((step) => step.id === this.currentStep()) ?? this.stepDefinitions[0];
  }

  /** Fecha por defecto (25 años atrás) solo para UX; el usuario debe confirmar. */
  private defaultBirthDateStringForPic(): string {
    const d = new Date();
    d.setFullYear(d.getFullYear() - 25);
    return d.toISOString().slice(0, 10);
  }

  private hasBirthDateValue(value: unknown): boolean {
    return this.parseBirthDateControl(value) !== null;
  }

  private parseBirthDateControl(value: unknown): Date | null {
    if (value instanceof Date && !Number.isNaN(value.getTime())) {
      return value;
    }
    if (typeof value === 'string' && value.trim()) {
      const d = new Date(`${value.trim()}T12:00:00`);
      return Number.isNaN(d.getTime()) ? null : d;
    }
    return null;
  }

  /** Edad en años enteros; mínimo 1 para cumplir validación servidor. */
  private computeCustomerAgeYears(birth: Date): number {
    const today = new Date();
    let age = today.getFullYear() - birth.getFullYear();
    const md = today.getMonth() - birth.getMonth();
    if (md < 0 || (md === 0 && today.getDate() < birth.getDate())) {
      age -= 1;
    }
    if (!Number.isFinite(age)) {
      return 1;
    }
    return Math.min(120, Math.max(1, age));
  }

  private canContinueFromGeneralInformationStep(): boolean {
    const controls = this.customerForm.controls;
    return (
      this.hasValue(controls.areaName.value) &&
      this.hasValue(controls.documentType.value) &&
      this.hasValue(controls.identityCard.value) &&
      this.hasValue(controls.name.value) &&
      this.hasValue(controls.surname.value) &&
      this.hasBirthDateValue(controls.birthDate.value) &&
      this.hasValue(controls.maritalStatusId.value) &&
      this.hasValue(controls.profession.value) &&
      this.hasValue(controls.address.value) &&
      this.hasValue(controls.nationality.value) &&
      this.hasValue(controls.personType.value) &&
      this.hasValue(controls.zoneDepartment.value) &&
      this.hasValue(controls.zoneMunicipality.value) &&
      this.hasValue(controls.email.value) &&
      controls.email.valid &&
      this.phoneNumbersArray.controls.every((phoneControl) => this.hasValue(phoneControl.value))
    );
  }

  private canContinueFromBusinessInformationStep(): boolean {
    const controls = this.customerForm.controls;
    return (
      this.hasValue(controls.commerceType.value) &&
      this.hasValue(controls.commerceBusinessName.value) &&
      this.hasValue(controls.commerceBusinessType.value) &&
      this.hasValue(controls.commerceAddress.value) &&
      this.hasValue(controls.commerceNote.value) &&
      this.hasValue(controls.operatingTime.value) &&
      this.hasValue(controls.employeesNumber.value)
    );
  }

  private canContinueFromAssetEvaluationStep(): boolean {
    const controls = this.customerForm.controls;
    if (!this.hasValue(controls.evaluationNumber.value) || !this.hasValue(controls.evaluationDate.value)) {
      return false;
    }

    if (this.assetsArray.length === 0) {
      return false;
    }

    return this.assetsArray.controls.every((assetControl) => assetControl.valid);
  }

  private canContinueFromCreditEvaluationStep(): boolean {
    const questionnaireId = this.qualitativeQuestionnaireSelectorForm.controls.questionnaireId.value;
    if (!questionnaireId || questionnaireId <= 0) {
      return false;
    }

    const qualitativeSources: QualitativeEvaluationSource[] = ['applicant', 'referent1', 'referent2'];
    for (const source of qualitativeSources) {
      const criteria = this.getQualitativeCriteriaForSource(source);
      if (criteria.length === 0) {
        return false;
      }

      for (let index = 0; index < criteria.length; index += 1) {
        if (!this.hasSavedQualitativeQuestionnaire(source, index)) {
          return false;
        }
      }
    }

    if (this.creditQuantitativeCriteria().length === 0) {
      return false;
    }

    return this.creditQuantitativeCriteria().every((criterion) => {
      const valuation = Number(criterion.valuation ?? 0);
      const flowType = criterion.flowType;
      return Number.isFinite(valuation) && valuation > 0 && (flowType === 'Ingreso' || flowType === 'Egreso');
    });
  }

  private canContinueFromPersonalReferencesStep(): boolean {
    return this.personalReferencesArray.length >= 2 && this.personalReferencesArray.length <= 3 &&
      this.personalReferencesArray.controls.every((referenceControl) => referenceControl.valid);
  }

  private getGeneralInformationStepErrorMessage(): string {
    const controls = this.customerForm.controls;
    const fields: Array<{ label: string; value: unknown }> = [
      { label: 'Sucursal', value: controls.areaName.value },
      { label: 'Tipo de documento', value: controls.documentType.value },
      { label: 'Cédula', value: controls.identityCard.value },
      { label: 'Nombres', value: controls.name.value },
      { label: 'Apellidos', value: controls.surname.value },
      { label: 'Fecha de nacimiento', value: controls.birthDate.value },
      { label: 'Estado civil', value: controls.maritalStatusId.value },
      { label: 'Profesión', value: controls.profession.value },
      { label: 'Dirección', value: controls.address.value },
      { label: 'Nacionalidad', value: controls.nationality.value },
      { label: 'Tipo de persona', value: controls.personType.value },
      { label: 'Zona', value: controls.zoneMunicipality.value },
      { label: 'Correo electrónico', value: controls.email.value },
    ];

    const firstMissing = fields.find((field) => !this.hasValue(field.value));
    if (firstMissing) {
      return `Completa el campo ${firstMissing.label}.`;
    }

    if (controls.email.invalid) {
      return 'Indica un correo electrónico válido (debe incluir @ y un dominio, por ejemplo usuario@gmail.com).';
    }

    const missingPhoneIndex = this.phoneNumbersArray.controls.findIndex((control) => !this.hasValue(control.value));
    if (missingPhoneIndex >= 0) {
      return `Completa el teléfono #${missingPhoneIndex + 1}.`;
    }

    return 'Completa los campos requeridos de este paso.';
  }

  private getBusinessInformationStepErrorMessage(): string {
    const controls = this.customerForm.controls;
    const fields: Array<{ label: string; value: unknown }> = [
      { label: 'Tipo de negocio', value: controls.commerceType.value },
      { label: 'Nombre del negocio', value: controls.commerceBusinessName.value },
      { label: 'Negocio formal o informal', value: controls.commerceBusinessType.value },
      { label: 'Dirección del negocio', value: controls.commerceAddress.value },
      { label: 'Observación del negocio', value: controls.commerceNote.value },
      { label: 'Tiempo operando el negocio', value: controls.operatingTime.value },
      { label: 'Cantidad de empleados', value: controls.employeesNumber.value },
    ];

    const firstMissing = fields.find((field) => !this.hasValue(field.value));
    if (firstMissing) {
      return `Completa el campo ${firstMissing.label}.`;
    }

    return 'Completa los campos requeridos de este paso.';
  }

  private getAssetEvaluationStepErrorMessage(): string {
    const controls = this.customerForm.controls;
    if (!this.hasValue(controls.evaluationNumber.value)) {
      return 'Completa el campo Número de evaluación.';
    }

    if (!this.hasValue(controls.evaluationDate.value)) {
      return 'Completa el campo Fecha.';
    }

    if (this.assetsArray.length === 0) {
      return 'Agrega al menos un bien en Detalle de bienes.';
    }

    for (let index = 0; index < this.assetsArray.length; index += 1) {
      const asset = this.assetsArray.at(index);

      const entries: Array<{ key: string; label: string }> = [
        { key: 'item', label: 'Artículo' },
        { key: 'serialNumber', label: 'Número de serie' },
        { key: 'brand', label: 'Marca' },
        { key: 'model', label: 'Modelo' },
        { key: 'color', label: 'Color' },
        { key: 'itemConditions', label: 'Condición' },
        { key: 'commercialValue', label: 'Valor comercial' },
        { key: 'estimatedValue', label: 'Valor estimado' },
        { key: 'disposition', label: 'Disponibilidad' },
        { key: 'observation', label: 'Observación' },
        { key: 'itemEvidencePdf', label: 'Evidencias' },
      ];

      const missing = entries.find((entry) => !this.hasValue(asset.get(entry.key)?.value));
      if (missing) {
        return `Bien #${index + 1}: completa ${missing.label}.`;
      }
    }

    return 'Completa los campos requeridos de este paso.';
  }

  private getCreditEvaluationStepErrorMessage(): string {
    const controls = this.customerForm.controls;
    const fields: Array<{ label: string; value: unknown }> = [
      { label: 'Tipo de evaluación', value: controls.creditEvaluationType.value },
      { label: 'Fecha de evaluación', value: controls.creditEvaluationDate.value },
      { label: 'Peso total (%)', value: controls.creditTotalWeight.value },
      { label: 'Evaluación cualitativa', value: controls.creditQualitativeResult.value },
      { label: 'Apreciación cualitativa', value: controls.creditQualitativeObservation.value },
      { label: 'Apreciación cuantitativa', value: controls.creditQuantitativeObservation.value },
    ];

    const firstMissing = fields.find((field) => !this.hasValue(field.value));
    if (firstMissing) {
      return `Completa el campo ${firstMissing.label}.`;
    }

    return 'Completa los campos requeridos de este paso.';
  }

  private getPersonalReferencesStepErrorMessage(): string {
    if (this.personalReferencesArray.length < 2) {
      return 'Agrega al menos 2 referencias personales.';
    }

    if (this.personalReferencesArray.length > 3) {
      return 'Solo se permiten hasta 3 referencias personales.';
    }

    for (let index = 0; index < this.personalReferencesArray.length; index += 1) {
      const reference = this.personalReferencesArray.at(index);
      const entries: Array<{ key: string; label: string }> = [
        { key: 'identityCard', label: 'Cédula de identidad' },
        { key: 'fullName', label: 'Nombre completo' },
        { key: 'phone', label: 'Teléfono' },
        { key: 'address', label: 'Domicilio' },
        { key: 'kinshipId', label: 'Parentesco' },
        { key: 'timeFriendship', label: 'Tiempo de conocerse' },
      ];

      const missing = entries.find((entry) => !this.hasValue(reference.get(entry.key)?.value));
      if (missing) {
        return `Referencia #${index + 1}: completa ${missing.label}.`;
      }
    }

    return 'Completa los campos requeridos de este paso.';
  }

  private hasValue(value: unknown): boolean {
    if (typeof value === 'string') {
      return value.trim().length > 0;
    }

    if (typeof value === 'number') {
      return Number.isFinite(value) && value > 0;
    }

    if (Array.isArray(value)) {
      return value.length > 0;
    }

    return value !== null && value !== undefined;
  }

  protected onZoneMunicipalityChange(municipality: string): void {
    const department = municipality;
    this.customerForm.controls.zoneMunicipality.setValue(municipality);
    this.customerForm.controls.zoneDepartment.setValue(department);
  }

  private resetFormWithCustomer(customer: Customer): void {
    const selectedBranchName = this.resolveBranchName(this.branch());

    this.customerForm.reset({
      areaName: selectedBranchName,
      documentType: this.DocumentTypeOptions[0],
      identityCard: this.formatIdentityCardValue(customer.identCardnumber ?? ''),
      name: customer.names ?? '',
      surname: customer.surnames ?? '',
      birthDate: this.defaultBirthDateStringForPic(),
      beneficiaryOwnAction: true,
      beneficiaryName: '',
      beneficiaryLastName: '',
      beneficiaryKinshipId: this.peekFirstKinshipId() ?? null,
      maritalStatusId: this.peekFirstMaritalStatusId(),
      profession: '',
      email: String(customer.email ?? '').trim(),
      address: customer.address ?? '',
      nationality: this.nationalityOptions[0],
      personType: this.personTypeOptions[0],
      zoneDepartment: '',
      zoneMunicipality: '',
      businessCode: '',
      businessLatitude: '',
      businessLongitude: '',
      evaluationNumber: 'Auto generado',
      evaluationDate: new Date(),
      patrimonyObservation: '',
      totalAssetValue: '',
      totalLiabilityValue: '',
      creditEvaluationType: 'Cualitativa',
      creditEvaluationDate: new Date(),
      creditTotalWeight: '100',
      creditQualitativeResult: '0.00',
      creditQuantitativeResult: '0.00',
      creditQualitativeObservation: '',
      creditQuantitativeObservation: '',
      commerceType: '',
      commerceBusinessName: '',
      commerceBusinessType: 'Formal',
      commerceAddress: '',
      commerceNote: '',
      operatingTime: null,
      employeesNumber: null,
    });

    this.syncCoordinatesFromForm();

    this.phoneNumbersArray.clear();
    const phones = customer.phoneNumbers.length > 0 ? customer.phoneNumbers : [''];
    for (const phone of phones) {
      this.phoneNumbersArray.push(
        this.formBuilder.nonNullable.control(this.formatPhoneValue(phone), [Validators.required, Validators.pattern(this.phonePattern)])
      );
    }

    this.personalReferencesArray.clear();
    this.closePersonalReferencePopup();
    this.isCreditQualitativeAccordionOpen.set(true);
    this.isCreditQuantitativeAccordionOpen.set(false);
    this.closeCreditCriterionPopup();
    this.creditQuestionnaireRecords.set({});
    this.applyMacroCriterionCatalogToCreditCriteria();
    this.updateCreditResultsSummary();

    this.assetsArray.clear();
    this.updateTotalAssetValueFromAssets();
  }

  private updateTotalAssetValueFromAssets(): void {
    const totalAssetValue = this.assetsArray.controls.reduce((sum, assetControl) => {
      const commercialValue = Number(assetControl.get('commercialValue')?.value ?? 0);
      return Number.isFinite(commercialValue) && commercialValue > 0
        ? sum + commercialValue
        : sum;
    }, 0);

    const totalLiabilityValue = this.assetsArray.controls.reduce((sum, assetControl) => {
      const owedAmount = Number(assetControl.get('owedAmount')?.value ?? 0);
      return Number.isFinite(owedAmount) && owedAmount > 0
        ? sum + owedAmount
        : sum;
    }, 0);

    this.customerForm.controls.totalAssetValue.setValue(totalAssetValue > 0 ? totalAssetValue.toFixed(2) : '');
    this.customerForm.controls.totalLiabilityValue.setValue(totalLiabilityValue > 0 ? totalLiabilityValue.toFixed(2) : '');
  }

  private calculateEstimatedValue(commercialValue: number, itemCondition: string | null | undefined): number {
    const normalizedCondition = this.normalizeText(String(itemCondition ?? ''));

    if (normalizedCondition === this.normalizeText('Excelente')) {
      return commercialValue * 0.8;
    }

    if (normalizedCondition === this.normalizeText('Bueno')) {
      return commercialValue * 0.6;
    }

    if (normalizedCondition === this.normalizeText('Regular')) {
      return commercialValue * 0.4;
    }

    return 0;
  }

  private resolveBranchName(branchName: string | null): string {
    if (!branchName) {
      return '';
    }

    const normalizedBranch = this.normalizeText(branchName);
    const branchOption = this.branchOptions().find((option) => this.normalizeText(option) === normalizedBranch);
    return branchOption ?? branchName;
  }

  private normalizeText(value: string): string {
    return value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[()]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  private createPersonalReferenceGroup(): FormGroup {
    return this.formBuilder.group({
      identityCard: ['', [Validators.required, Validators.pattern(this.identityCardPattern)]],
      fullName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
      phone: ['', [Validators.required, Validators.pattern(this.phonePattern)]],
      address: ['', [Validators.required, Validators.minLength(5), Validators.maxLength(300)]],
      kinshipId: [null as number | null, [Validators.required, Validators.min(1)]],
      timeFriendship: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(50)]],
    });
  }

  private peekFirstKinshipId(): number | null {
    const opts = this.kinshipCatalogOptions();
    const first = opts[0]?.id;
    return Number.isFinite(first) && first !== undefined && first > 0 ? first : null;
  }

  /** Valor numérico de parentesco para selects: respeta id existente o primer id del catálogo API. */
  private resolveKinshipIdForUi(raw: unknown): number | null {
    const n = Number(raw);
    if (Number.isFinite(n) && n > 0) {
      return Math.trunc(n);
    }
    return this.peekFirstKinshipId();
  }

  /** Etiqueta para UI / resumen a partir del id devuelto por GET Kinship/Get-Kinships. */
  protected resolveKinshipLabel(kinshipId: unknown): string {
    const id = Number(kinshipId);
    if (!Number.isFinite(id) || id <= 0) {
      return '';
    }
    const hit = this.kinshipCatalogOptions().find((o) => o.id === id);
    return hit?.label ?? `#${id}`;
  }

  private normalizeKinshipCatalog(payload: unknown): Array<{ id: number; label: string }> {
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
            '',
        ).trim();
        const active = row['status'] ?? row['Status'];
        const isActive = active === undefined || active === null || active === true;
        return { id: Math.trunc(id), label, isActive };
      })
      .filter((x) => Number.isFinite(x.id) && x.id > 0 && x.label.length > 0 && x.isActive)
      .map(({ id, label }) => ({ id, label }))
      .sort((a, b) => a.id - b.id);

    const seen = new Map<number, { id: number; label: string }>();
    for (const row of mapped) {
      if (!seen.has(row.id)) {
        seen.set(row.id, row);
      }
    }
    return [...seen.values()].sort((a, b) => a.id - b.id);
  }

  private loadKinships(): void {
    this.kinshipsLoadError.set('');
    this.pendingRequestsDataService.getKinships().subscribe({
      next: (response) => {
        const normalized = this.normalizeKinshipCatalog(response);
        this.kinshipCatalogOptions.set(normalized);
        if (normalized.length === 0) {
          this.kinshipsLoadError.set('No hay parentescos activos en el catálogo (Kinship/Get-Kinships).');
        } else {
          this.kinshipsLoadError.set('');
        }
        const firstId = normalized[0]?.id;
        if (firstId != null && this.customerForm.controls.beneficiaryKinshipId.value == null) {
          this.customerForm.controls.beneficiaryKinshipId.patchValue(firstId, { emitEvent: false });
        }
      },
      error: () => {
        this.kinshipCatalogOptions.set([]);
        this.kinshipsLoadError.set(
          'No se pudo cargar el catálogo de parentescos (Kinship/Get-Kinships). Revise la conexión o intente de nuevo.',
        );
      },
    });
  }

  private loadMaritalStatuses(): void {
    this.maritalStatusesLoadError.set('');
    this.pendingRequestsDataService.getMaritalStatuses().subscribe({
      next: (response) => {
        const normalized = this.normalizeMaritalStatusCatalog(response);
        this.maritalStatusCatalog.set(normalized);
        if (normalized.length === 0) {
          this.maritalStatusesLoadError.set('No hay estados civiles activos en el catálogo (Pic/Get-marital-statuses).');
        }
        if (this.selectedCustomer() && this.customerForm.controls.maritalStatusId.value == null && normalized.length > 0) {
          const first = this.peekFirstMaritalStatusId();
          if (first !== null) {
            this.customerForm.controls.maritalStatusId.patchValue(first, { emitEvent: false });
          }
        }
      },
      error: () => {
        this.maritalStatusCatalog.set([]);
        this.maritalStatusesLoadError.set('No se pudo cargar el catálogo de estado civil. Revisa la conexión o el endpoint Pic/Get-marital-statuses.');
      },
    });
  }

  private normalizeMaritalStatusCatalog(payload: unknown): MaritalStatusItem[] {
    const rawItems = Array.isArray(payload) ? payload : this.toArray(payload);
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

  private peekFirstMaritalStatusId(): number | null {
    const first = this.maritalStatusCatalog()[0]?.maritalStatusId;
    return Number.isFinite(first) && first !== undefined && first > 0 ? first : null;
  }

  private getMaritalStatusDescriptionById(id: unknown): string {
    const n = Number(id);
    if (!Number.isFinite(n) || n <= 0) {
      return '';
    }
    const hit = this.maritalStatusCatalog().find((m) => m.maritalStatusId === Math.trunc(n));
    return hit?.description ?? '';
  }

  private formatIdentityCardValue(value: string): string {
    const lettersOnly = value.toUpperCase().replace(/[^A-Z]/g, '');
    const numbersOnly = value.replace(/\D/g, '').slice(0, 13);

    const firstBlock = numbersOnly.slice(0, 3);
    const secondBlock = numbersOnly.slice(3, 9);
    const thirdBlock = numbersOnly.slice(9, 13);

    let formattedValue = firstBlock;

    if (numbersOnly.length > 3) {
      formattedValue += `-${secondBlock}`;
    }

    if (numbersOnly.length > 9) {
      formattedValue += `-${thirdBlock}`;
    }

    if (numbersOnly.length === 13 && lettersOnly.length > 0) {
      formattedValue += lettersOnly.charAt(0);
    }

    return formattedValue;
  }

  private formatPhoneValue(value: string): string {
    const numbersOnly = value.replace(/\D/g, '').slice(0, 8);
    const firstBlock = numbersOnly.slice(0, 4);
    const secondBlock = numbersOnly.slice(4, 8);

    if (numbersOnly.length <= 4) {
      return firstBlock;
    }

    return `${firstBlock}-${secondBlock}`;
  }

  private toDateOrNull(value: unknown): Date | null {
    if (value instanceof Date) {
      return Number.isNaN(value.getTime()) ? null : value;
    }

    if (typeof value === 'string' || typeof value === 'number') {
      const parsedDate = new Date(value);
      return Number.isNaN(parsedDate.getTime()) ? null : parsedDate;
    }

    return null;
  }

  private createAssetGroup(): FormGroup {
    return this.formBuilder.group({
      assetCode: ['ART-', [Validators.required, Validators.minLength(4), Validators.maxLength(32)]],
      item: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(128)]],
      brand: ['', Validators.required],
      model: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(48)]],
      serialNumber: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(64)]],
      color: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(24)]],
      itemConditions: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(32)]],
      commercialValue: [0, [Validators.required, Validators.min(0.01)]],
      observation: ['', Validators.required],
      estimatedValue: [0, [Validators.required, Validators.min(0.01)]],
      owedAmount: [0, [Validators.required, Validators.min(0)]],
      netCommercialValue: [0],
      disposition: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(24)]],
      itemEvidencePdf: this.formBuilder.control<string | File>('', [this.pdfFileValidator()]),
    });
  }

  /**
   * CreateCustomerCommand.EmployeeId: entero > 0 del empleado que registra el PIC.
   * Se toma de la sesión (userId del login); debe ser numérico para enlazar al comando.
   */
  private resolveTransactionalEmployeeId(): number | null {
    const raw = this.sessionService.userId().trim();
    if (!raw) {
      return null;
    }
    const n = Number(raw);
    if (!Number.isFinite(n) || n <= 0) {
      return null;
    }
    return Math.trunc(n);
  }

  private resolveMaritalStatusIdForSubmit(rawId: number): number {
    const id = Math.trunc(Number(rawId));
    if (!Number.isFinite(id) || id <= 0) {
      return 1;
    }
    const exists = this.maritalStatusCatalog().some((m) => m.maritalStatusId === id);
    return exists ? id : 1;
  }

  /**
   * Emisión y vencimiento de documento hasta tener captura dedicada en UI.
   * Ancla: fecha evaluación cualitativa; ±10 años (ajustar si negocio define otras reglas).
   */
  private resolveIdentityDocumentDates(value: { creditEvaluationDate?: unknown }): {
    issueDate: string;
    expirationDate: string;
  } {
    const raw = value.creditEvaluationDate;
    let base: Date;
    if (raw instanceof Date) {
      base = raw;
    } else if (typeof raw === 'string' && raw.trim()) {
      base = new Date(raw);
    } else {
      base = new Date();
    }
    if (Number.isNaN(base.getTime())) {
      base = new Date();
    }
    const issue = new Date(base);
    issue.setFullYear(issue.getFullYear() - 10);
    const expiration = new Date(base);
    expiration.setFullYear(expiration.getFullYear() + 10);
    return {
      issueDate: this.toBackendDateTimeString(issue),
      expirationDate: this.toBackendDateTimeString(expiration),
    };
  }

  private buildCreateCustomerFormData(): FormData | null {
    const customer = this.selectedCustomer();
    if (!customer) {
      return null;
    }

    const employeeId = this.resolveTransactionalEmployeeId();
    if (employeeId === null) {
      return null;
    }

    const value = this.customerForm.getRawValue();
    const formData = new FormData();

    formData.append('areaId', String(this.resolveAreaId()));
    formData.append('branchId', String(this.resolveBranchId()));
    formData.append('employeeId', String(employeeId));
    formData.append('identityCard', value.identityCard ?? '');
    formData.append('documentType', value.documentType ?? '');
    formData.append('Email', String(value.email ?? '').trim());
    const frontUrl = customer.urlFrontCardnumber ?? '';
    const backUrl = customer.urlBackCardnumber ?? '';
    const resolvedBackUrl = (backUrl || frontUrl || '').trim();
    formData.append('urlFrontIdentityCardNumber', frontUrl);
    formData.append(PendingRequests.picFormUrlBackIdentityCardNumerCamel, resolvedBackUrl);
    const docDates = this.resolveIdentityDocumentDates(value);
    formData.append('issueDate', docDates.issueDate);
    formData.append('expirationDate', docDates.expirationDate);
    formData.append('name', value.name ?? '');
    formData.append('surname', value.surname ?? '');
    const birthParsed = this.parseBirthDateControl(value.birthDate);
    if (!birthParsed) {
      return null;
    }
    formData.append('birthDate', this.toBackendDateTimeString(birthParsed));
    formData.append('customerAge', String(this.computeCustomerAgeYears(birthParsed)));
    // Beneficiarie ahora es un OBJETO requerido en el comando.
    const ownAction = Boolean(value.beneficiaryOwnAction);
    const beneficiaryName = String(value.beneficiaryName ?? '').trim() || 'N/A';
    const beneficiaryLastName = String(value.beneficiaryLastName ?? '').trim() || 'N/A';
    const beneficiaryKinshipRaw = Number(value.beneficiaryKinshipId);
    if (!Number.isFinite(beneficiaryKinshipRaw) || beneficiaryKinshipRaw < 1) {
      return null;
    }
    const kinshipId = String(Math.trunc(beneficiaryKinshipRaw));

    formData.append('beneficiarie.beneficiaryName', beneficiaryName);
    formData.append('beneficiarie.beneficiaryLastName', beneficiaryLastName);
    formData.append('beneficiarie.ownAction', ownAction ? 'true' : 'false');
    formData.append('beneficiarie.kinshipId', kinshipId);

    formData.append('maritalStatusId', String(this.resolveMaritalStatusIdForSubmit(Number(value.maritalStatusId))));
    formData.append('customerClassificationId', String(PendingRequests.picDefaultCustomerClassificationId));
    formData.append('profession', value.profession ?? '');
    formData.append('address', value.address ?? '');
    formData.append('nationality', value.nationality ?? '');
    // Categoría: nombre del catálogo (Core resuelve commerce_category_id). Nombre del negocio → activity_name.
    formData.append('commerce.commerceCategory', this.getCommerceCategoryName(value.commerceType ?? ''));
    const commerceBusinessName = String(value.commerceBusinessName ?? '').trim();
    formData.append('commerce.commerceName', commerceBusinessName || 'N/A');
    formData.append('commerce.commerceAddress', value.commerceAddress ?? '');
    formData.append('commerce.commerceNote', value.commerceNote ?? '');
    const businessTypeLabel = String(value.commerceBusinessType ?? 'Formal').trim();
    formData.append(
      'commerce.businessType',
      businessTypeLabel === 'Informal' ? 'Informal' : 'Formal',
    );
    this.appendNullableNumber(formData, 'commerce.operatingTime', this.toNullableNumberValue(value.operatingTime));
    this.appendNullableNumber(formData, 'commerce.employeesNumber', this.toNullableNumberValue(value.employeesNumber));

    const commerceLatitude = this.parseCoordinate(value.businessLatitude);
    if (commerceLatitude !== null) {
      formData.append('commerce.commerceLatitude', String(commerceLatitude));
    }

    const commerceLongitude = this.parseCoordinate(value.businessLongitude);
    if (commerceLongitude !== null) {
      formData.append('commerce.commerceLongitude', String(commerceLongitude));
    }

    // qualitativeEvaluations[0..2]: solicitante + 2 referentes. Cada evaluación lleva analyses[] (macro + cuestionario + respuestas).
    const qualitativeSources: QualitativeEvaluationSource[] = ['applicant', 'referent1', 'referent2'];
    for (let evaluationIndex = 0; evaluationIndex < qualitativeSources.length; evaluationIndex += 1) {
      const source = qualitativeSources[evaluationIndex];
      const sourceWeight = this.getQualitativeObtainedWeightTotalForSource(source);
      const sourceTotal = this.getQualitativeTotalForSource(source);

      formData.append(
        `qualitativeEvaluations[${evaluationIndex}].evaluationDate`,
        this.toBackendDateTimeString(value.creditEvaluationDate),
      );
      formData.append(
        `qualitativeEvaluations[${evaluationIndex}].totalWeight`,
        this.formatQualitativeMetricForApi(sourceWeight),
      );
      formData.append(
        `qualitativeEvaluations[${evaluationIndex}].totalValuation`,
        this.formatQualitativeMetricForApi(sourceTotal),
      );
      formData.append(
        `qualitativeEvaluations[${evaluationIndex}].appreciationAnalysis`,
        String(value.creditQualitativeObservation?.trim() || 'N/A'),
      );
      formData.append(`qualitativeEvaluations[${evaluationIndex}].status`, 'true');
      formData.append(
        `qualitativeEvaluations[${evaluationIndex}].contextTag`,
        PendingRequests.qualitativeEvaluationContextTags[evaluationIndex] ?? 'APPLICANT',
      );

      const qualitativeAnalyses = this.buildQualitativeAnalysesPayloadForSource(
        source,
        value.creditEvaluationDate,
      );
      if (qualitativeAnalyses === null) {
        return null;
      }

      for (let analysisIndex = 0; analysisIndex < qualitativeAnalyses.length; analysisIndex += 1) {
        const analysis = qualitativeAnalyses[analysisIndex];
        const base = `qualitativeEvaluations[${evaluationIndex}].analyses[${analysisIndex}]`;

        formData.append(`${base}.macroCriterionId`, String(analysis.macroCriterionId));
        formData.append(`${base}.questionnaireId`, String(analysis.questionnaireId));
        formData.append(`${base}.analysisCode`, analysis.analysisCode);
        formData.append(`${base}.analysisDate`, this.toBackendDateTimeString(analysis.analysisDate));
        formData.append(`${base}.percentageWeight`, String(analysis.percentageWeight));
        formData.append(`${base}.rating`, String(analysis.rating));

        for (let sourceGroupIndex = 0; sourceGroupIndex < analysis.details.length; sourceGroupIndex += 1) {
          const sourceGroup = analysis.details[sourceGroupIndex];
          const sourceBase = `${base}.details[${sourceGroupIndex}]`;
          formData.append(`${sourceBase}.consultedSourceId`, String(sourceGroup.consultedSourceId));

          for (let answerIndex = 0; answerIndex < sourceGroup.details.length; answerIndex += 1) {
            const answer = sourceGroup.details[answerIndex];
            const answerBase = `${sourceBase}.details[${answerIndex}]`;
            formData.append(`${answerBase}.macroCriterionQuestionId`, String(answer.macroCriterionQuestionId));
            formData.append(`${answerBase}.equivalenceScaleId`, String(answer.equivalenceScaleId));
          }
        }
      }
    }

    const quantitativeIncomeTotal = this.creditQuantitativeIncomeTotal();
    const quantitativeEgressTotal = this.creditQuantitativeEgressTotal();
    const quantitativeNetTotal = this.creditQuantitativeNetTotal();

    this.appendNullableNumber(formData, 'quantitativeEvaluation.totalPositive', quantitativeIncomeTotal);
    this.appendNullableNumber(formData, 'quantitativeEvaluation.totalNegative', quantitativeEgressTotal);
    this.appendNullableNumber(formData, 'quantitativeEvaluation.netFlow', quantitativeNetTotal);
    // Algunos DTOs exigen abilityPay/capacidad de pago.
    this.appendNullableNumber(formData, 'quantitativeEvaluation.abilityPay', this.creditPaymentCapacity());
    formData.append('quantitativeEvaluation.evaluationDate', this.toBackendDateTimeString(value.creditEvaluationDate));

    const quantitativeObservation = this.toNullableStringValue(value.creditQuantitativeObservation);
    formData.append('quantitativeEvaluation.appreciationAnalysis', quantitativeObservation?.trim() || 'N/A');
    formData.append('quantitativeEvaluation.status', 'true');

    const quantitativeCriteria = this.creditQuantitativeCriteria();
    for (let index = 0; index < quantitativeCriteria.length; index += 1) {
      const criterion = quantitativeCriteria[index];
      const macroCriterionId = this.resolveMacroCriterionId(criterion.macroCriterionId, index);

      formData.append(`quantitativeEvaluation.details[${index}].macroCriterionId`, String(macroCriterionId));
      formData.append(`quantitativeEvaluation.details[${index}].valueReceived`, String(this.parseMonetaryAmount(criterion.valuation)));
      formData.append(
        `quantitativeEvaluation.details[${index}].evaluationFunction`,
        String(this.resolveQuantitativeEvaluationFunction(criterion.flowType))
      );
    }

    formData.append('assetEvaluation.evaluationDate', this.toBackendDateTimeString(value.evaluationDate));

    const assetEvaluationObservation = this.toNullableStringValue(value.patrimonyObservation);
    if (assetEvaluationObservation !== null) {
      formData.append('assetEvaluation.observation', assetEvaluationObservation);
    }

    formData.append('assetEvaluation.totalAssets', String(this.parseMonetaryAmount(value.totalAssetValue)));

    const totalLiabilities = this.toNullableStringValue(value.totalLiabilityValue);
    if (totalLiabilities !== null) {
      formData.append('assetEvaluation.totalLiabilities', String(this.parseMonetaryAmount(totalLiabilities)));
    }

    const personType = this.toNullableStringValue(value.personType);
    if (personType !== null) {
      formData.append('personType', personType);
    }

    const phoneNumbers = value.phoneNumbers ?? [];
    for (let index = 0; index < phoneNumbers.length; index += 1) {
      formData.append(`phoneNumbers[${index}]`, phoneNumbers[index] ?? '');
    }

    const assets = value.assets ?? [];
    for (let index = 0; index < assets.length; index += 1) {
      const asset = assets[index] as Record<string, unknown>;
      const isAvailable = this.resolveAssetDispositionValue(asset['disposition']);
      const amountOwed = this.parseMonetaryAmount(asset['owedAmount']);

      formData.append(`assets[${index}].item`, String(asset['item'] ?? ''));
      formData.append(`assets[${index}].brandId`, String(this.parseAssetBrandId(asset['brand'])));
      formData.append(`assets[${index}].model`, String(asset['model'] ?? ''));
      formData.append(`assets[${index}].serialNumber`, String(asset['serialNumber'] ?? ''));
      formData.append(`assets[${index}].color`, String(asset['color'] ?? ''));
      formData.append(`assets[${index}].itemConditions`, String(asset['itemConditions'] ?? ''));
      formData.append(`assets[${index}].observation`, String(asset['observation'] ?? ''));
      formData.append(`assets[${index}].availability`, String(isAvailable));
      formData.append(`assets[${index}].purchasePrice`, String(this.parseMonetaryAmount(asset['commercialValue'])));
      formData.append(`assets[${index}].estimatedValue`, String(Number(asset['estimatedValue'] ?? 0)));
      if (!isAvailable) {
        formData.append(`assets[${index}].amountOwed`, String(amountOwed));
      }
      formData.append(`assets[${index}].netAssetValue`, String(this.parseMonetaryAmount(asset['netCommercialValue'])));

      const evidence = asset['itemEvidencePdf'];
      if (evidence instanceof File) {
        formData.append(`assets[${index}].itemEvidencePdf`, evidence, evidence.name);
      } else {
        formData.append(`assets[${index}].itemEvidencePdf`, String(evidence ?? ''));
      }
    }

    const personalReferences = value.personalReferences ?? [];
    for (let index = 0; index < personalReferences.length; index += 1) {
      const reference = personalReferences[index] as Record<string, unknown>;
      formData.append(`personalReferences[${index}].identityCard`, String(reference['identityCard'] ?? ''));
      formData.append(`personalReferences[${index}].fullName`, String(reference['fullName'] ?? ''));
      formData.append(`personalReferences[${index}].phone[0]`, String(reference['phone'] ?? ''));
      formData.append(`personalReferences[${index}].address`, String(reference['address'] ?? ''));
      formData.append(`personalReferences[${index}].kinshipId`, String(Number(reference['kinshipId'] ?? 0) || 0));
      formData.append(`personalReferences[${index}].timeFriendship`, String(reference['timeFriendship'] ?? ''));
    }

    return formData;
  }

  /**
   * Arma analyses[] para Pic/create-customer (flujo Eboro): un qualitative_analysis por macro-criterio con respuestas del cuestionario guardado.
   */
  private buildQualitativeAnalysesPayloadForSource(
    source: QualitativeEvaluationSource,
    evaluationDate: unknown,
  ): Array<{
    macroCriterionId: number;
    questionnaireId: number;
    analysisCode: string;
    analysisDate: unknown;
    percentageWeight: number;
    rating: number;
    details: Array<{
      consultedSourceId: number;
      details: Array<{ macroCriterionQuestionId: number; equivalenceScaleId: number }>;
    }>;
  }> | null {
    const consultedSourceId = this.getReferenceSourceIdForQualitativeSource(source);
    if (consultedSourceId === null) {
      return null;
    }

    const criteria = this.getQualitativeCriteriaForSource(source);
    const analyses: Array<{
      macroCriterionId: number;
      questionnaireId: number;
      analysisCode: string;
      analysisDate: unknown;
      percentageWeight: number;
      rating: number;
      details: Array<{
        consultedSourceId: number;
        details: Array<{ macroCriterionQuestionId: number; equivalenceScaleId: number }>;
      }>;
    }> = [];

    for (let index = 0; index < criteria.length; index += 1) {
      const criterion = criteria[index];
      const macroCriterionId = this.resolveMacroCriterionId(criterion.macroCriterionId, index);
      const questionnaireKey = this.buildCreditQuestionnaireKey('qualitative', index, source);
      const record = this.creditQuestionnaireRecords()[questionnaireKey];

      if (!record || record.answers.length === 0) {
        return null;
      }

      const answerDetails = record.answers
        .filter((a) => a.questionId > 0 && a.answerId > 0)
        .map((a) => ({
          macroCriterionQuestionId: Math.trunc(a.questionId),
          equivalenceScaleId: Math.trunc(a.answerId),
        }));

      if (answerDetails.length === 0) {
        return null;
      }

      const rating = this.parseMonetaryAmount(criterion.rating);
      const percentageWeight = this.parseMonetaryAmount(criterion.weight);

      analyses.push({
        macroCriterionId,
        questionnaireId: record.questionnaireId,
        analysisCode: `${record.questionnaireCode}-MC${macroCriterionId}`,
        analysisDate: evaluationDate,
        percentageWeight: Number.isFinite(percentageWeight) ? percentageWeight : 0,
        rating: Number.isFinite(rating) ? rating : 0,
        details: [
          {
            consultedSourceId,
            details: answerDetails,
          },
        ],
      });
    }

    return analyses.length > 0 ? analyses : null;
  }

  private resolveMacroCriterionId(macroCriterionId: number | null, index: number): number {
    return Number.isFinite(macroCriterionId) && (macroCriterionId ?? 0) > 0
      ? Number(macroCriterionId)
      : index + 1;
  }

  private resolveQualitativeRatingId(macroCriterionId: number): number {
    // Maps each macro_criterion_id to the first macro_rating_criterion_id in the DB.
    // These IDs correspond to records inserted in macro_rating_criterion (51 rows total).
    // Verify with: SELECT "MacroCriterionId", MIN(macro_rating_criterion_id) FROM macro_rating_criterion GROUP BY "MacroCriterionId" ORDER BY 1;
    const criterionToRatingId: Record<number, number> = {
      2: 225, // Honestidad         (13 records: 225–237)
      4: 238, // Propiedad Vivienda  (3 records:  238–240)
      5: 241, // Capacidad Gestión   (13 records: 241–253)
      3: 254, // Entorno Familiar    (16 records: 254–269)
      6: 270, // Voluntad de Pago    (6 records:  270–275)
    };
    return criterionToRatingId[macroCriterionId] ?? 225;
  }

  private resolveQuantitativeEvaluationFunction(flowType: CreditFlowType): number {
    if (flowType === 'Ingreso') {
      return 1;
    }

    if (flowType === 'Egreso') {
      return 2;
    }

    return 0;
  }

  private appendNullableNumber(formData: FormData, key: string, value: unknown): void {
    if (value === null || value === undefined) {
      return;
    }

    const numericValue = this.parseMonetaryAmount(value);
    if (!Number.isFinite(numericValue)) {
      return;
    }

    formData.append(key, String(numericValue));
  }

  /** Peso/valoración cualitativa al crear PIC: 2 decimales, sin Math.round a entero. */
  private formatQualitativeMetricForApi(value: unknown): string {
    const numericValue = this.parseMonetaryAmount(value);
    if (!Number.isFinite(numericValue)) {
      return '0.00';
    }

    return numericValue.toFixed(2);
  }

  private toShortNumber(value: unknown): number {
    const numericValue = this.parseMonetaryAmount(value);
    if (!Number.isFinite(numericValue)) {
      return 0;
    }

    // Solo para campos que el backend aún exige como entero corto.
    const roundedValue = Math.round(numericValue);
    return Math.max(-32768, Math.min(32767, roundedValue));
  }

  private parseMonetaryAmount(value: unknown): number {
    if (typeof value === 'number') {
      return Number.isFinite(value) ? value : 0;
    }

    if (typeof value === 'string') {
      const normalized = value.trim().replace(/,/g, '.');
      if (!normalized) {
        return 0;
      }

      const parsed = Number(normalized);
      return Number.isFinite(parsed) ? parsed : 0;
    }

    return 0;
  }

  private toNullableStringValue(value: unknown): string | null {
    if (value === null || value === undefined) {
      return null;
    }

    const normalized = String(value).trim();
    return normalized.length > 0 ? normalized : null;
  }

  private toNullableNumberValue(value: unknown): number | null {
    if (value === null || value === undefined || value === '') {
      return null;
    }

    const parsed = typeof value === 'number' ? value : Number(String(value).trim());
    return Number.isFinite(parsed) ? parsed : null;
  }

  private toBackendDateTimeString(value: unknown): string {
    const fromDate = (date: Date): string => {
      if (Number.isNaN(date.getTime())) {
        return '';
      }

      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}T00:00:00.000Z`;
    };

    if (value instanceof Date) {
      return fromDate(value);
    }

    if (typeof value !== 'string') {
      return '';
    }

    const normalized = value.trim();
    if (!normalized) {
      return '';
    }

    const dayMonthYearMatch = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(normalized);
    if (dayMonthYearMatch) {
      const [, day, month, year] = dayMonthYearMatch;
      return `${year}-${month}-${day}T00:00:00.000Z`;
    }

    const yearMonthDayMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(normalized);
    if (yearMonthDayMatch) {
      return `${normalized}T00:00:00.000Z`;
    }

    const parsed = new Date(normalized);
    return fromDate(parsed);
  }

  protected getAssetBrandName(brandValue: unknown): string {
    const brandId = this.parseAssetBrandId(brandValue);
    const brand = this.assetBrands().find((option) => option.id === brandId);

    if (brand) {
      return brand.name;
    }

    const normalizedBrand = String(brandValue ?? '').trim();
    return normalizedBrand.length > 0 ? normalizedBrand : '-';
  }

  private parseAssetBrandId(brand: unknown): number {
    const brandId = Number(brand);
    return Number.isFinite(brandId) && brandId > 0 ? brandId : 1;
  }

  private resolveAssetDispositionValue(disposition: unknown): boolean {
    if (typeof disposition === 'boolean') {
      return disposition;
    }

    const normalizedDisposition = this.normalizeText(String(disposition ?? ''));
    return normalizedDisposition === this.normalizeText('Disponible') || normalizedDisposition === 'true';
  }

  private resolveBranchId(): number {
    const selectedBranchName = String(this.customerForm.controls.areaName.value ?? this.branch() ?? '').trim();
    if (!selectedBranchName) {
      return 1;
    }

    const normalizedSelectedBranch = this.normalizeText(selectedBranchName);
    const foundBranch = this.branchesCatalog().find((branch) => this.normalizeText(branch.branchName) === normalizedSelectedBranch);
    return foundBranch?.id ?? 1;
  }

  private resolveAreaId(): number {
    const selectedZoneName = String(this.customerForm.controls.zoneMunicipality.value ?? '').trim();

    if (selectedZoneName) {
      const normalizedZoneName = this.normalizeText(selectedZoneName);
      const foundArea = this.areasCatalog().find((area) => this.normalizeText(area.name) === normalizedZoneName);
      if (foundArea) {
        return foundArea.areaId;
      }
    }

    const selectedBranchName = String(this.customerForm.controls.areaName.value ?? this.branch() ?? '').trim();
    if (selectedBranchName) {
      const normalizedSelectedBranch = this.normalizeText(selectedBranchName);
      const foundBranch = this.branchesCatalog().find((branch) => this.normalizeText(branch.branchName) === normalizedSelectedBranch);
      if (foundBranch?.areaId) {
        return foundBranch.areaId;
      }
    }

    return 1;
  }

  private loadCommerceCategories(): void {
    this.commerceCategoriesLoadError.set('');

    this.pendingRequestsDataService.getAllCommerceCategories().subscribe({
      next: (response) => {
        const categories = this.normalizeCommerceCategories(response);
        this.commerceCategories.set(categories);
        this.updateBusinessCodeFromCommerceType(this.customerForm.controls.commerceType.value ?? '');
      },
      error: () => {
        this.commerceCategories.set([]);
        this.commerceCategoriesLoadError.set('No fue posible cargar las categorías de negocio.');
        this.customerForm.controls.businessCode.setValue('');
      },
    });
  }

  private updateBusinessCodeFromCommerceType(commerceTypeValue: string): void {
    const commerceCategoryId = Number(commerceTypeValue);
    if (!Number.isFinite(commerceCategoryId) || commerceCategoryId <= 0) {
      this.customerForm.controls.businessCode.setValue('');
      return;
    }

    const selectedCategory = this.commerceCategories().find((category) => category.id === commerceCategoryId);
    this.customerForm.controls.businessCode.setValue(selectedCategory?.code ?? '');
  }

  private loadAssetBrands(): void {
    this.assetBrandsLoadError.set('');

    this.pendingRequestsDataService.getAllBrands().subscribe({
      next: (response) => {
        this.assetBrands.set(this.normalizeAssetBrands(response));
      },
      error: () => {
        this.assetBrands.set([]);
        this.assetBrandsLoadError.set('No fue posible cargar las marcas.');
      },
    });
  }

  private loadAssetItemOptions(): void {
    this.assetItemOptionsLoadError.set('');

    this.pendingRequestsDataService.getAllArticleTypes().subscribe({
      next: (response) => {
        this.assetItemOptions.set(this.normalizeAssetItemOptions(response));
      },
      error: () => {
        this.assetItemOptions.set([]);
        this.assetItemOptionsLoadError.set('No fue posible cargar los tipos de artículo.');
      },
    });
  }

  private loadCreditEvaluationMacroVariables(): void {
    this.evaluationCriteriaLoadError.set('');

    forkJoin({
      qualitative: this.pendingRequestsDataService.getQualitativeVariables(),
      quantitative: this.pendingRequestsDataService.getQuantitativeVariables(),
    }).subscribe({
      next: ({ qualitative, quantitative }) => {
        this.creditQualitativeVariableCatalog.set(this.normalizeMacroCriterionItems(qualitative));
        this.creditQuantitativeVariableCatalog.set(this.normalizeMacroCriterionItems(quantitative));
        this.applyMacroCriterionCatalogToCreditCriteria();
        if (this.selectedCustomer()) {
          this.reloadQualitativeWeightsForSelectedCustomer();
        }
      },
      error: () => {
        this.creditQualitativeVariableCatalog.set([]);
        this.creditQuantitativeVariableCatalog.set([]);
        this.applyMacroCriterionCatalogToCreditCriteria();
        this.evaluationCriteriaLoadError.set(
          'No fue posible cargar las variables cualitativas o cuantitativas. Reintenta o revisa la conexión con el servidor.'
        );
      },
    });
  }

  private normalizeMacroCriterionItems(payload: unknown): CreditEvaluationMacroCriterionItem[] {
    const rawItems = Array.isArray(payload) ? payload : [];

    return rawItems
      .filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
      .map((source) => {
        const evalFn = source['evaluationFunction'] ?? source['EvaluationFunction'];
        const rawAnalysis =
          source['analysisId'] ??
          source['AnalysisId'] ??
          source['analysis_ID'] ??
          source['Analysis_ID'] ??
          source['analysis_id'] ??
          source['qualitativeAnalysisId'] ??
          source['QualitativeAnalysisId'];
        const parsedAnalysis = Number(rawAnalysis);
        const analysisId =
          Number.isFinite(parsedAnalysis) && parsedAnalysis > 0 ? Math.trunc(parsedAnalysis) : null;

        return {
          macroCriterionId: Number(source['macroCriterionId'] ?? source['MacroCriterionId'] ?? 0),
          analysisId,
          variable: String(source['variable'] ?? source['Variable'] ?? '').trim(),
          variableType: String(source['variableType'] ?? source['VariableType'] ?? '').trim(),
          observation: String(source['observation'] ?? source['Observation'] ?? ''),
          evaluationFunction:
            evalFn === null || evalFn === undefined
              ? null
              : Number.isFinite(Number(evalFn))
                ? Number(evalFn)
                : null,
          status: Boolean(source['status'] ?? source['Status'] ?? true),
        };
      })
      .filter((item) => Number.isFinite(item.macroCriterionId) && item.macroCriterionId > 0 && item.variable.length > 0)
      .filter((item) => item.status)
      .sort((a, b) => a.macroCriterionId - b.macroCriterionId);
  }

  /** Arma criterios cualitativos/cuantitativos desde los catálogos cargados por API (sin listas estáticas). */
  private applyMacroCriterionCatalogToCreditCriteria(): void {
    const qualitativeRows = this.creditQualitativeVariableCatalog();
    const quantitativeRows = this.creditQuantitativeVariableCatalog();

    const apiWeights = this.creditQualitativeWeightsByMacroCriterionId();
    const resolvedQualWithWeights = qualitativeRows.map((v) => ({
      id: v.macroCriterionId,
      name: v.variable,
      qualitativeAnalysisId: v.analysisId ?? null,
      catalogWeight:
        typeof apiWeights[v.macroCriterionId] === 'number'
          ? apiWeights[v.macroCriterionId]
          : null,
    }));

    const qualitativeTemplate = this.buildCreditCriteria(resolvedQualWithWeights, 'qualitative');
    const currentBySource = this.creditQualitativeCriteriaBySource();

    this.creditQualitativeCriteriaBySource.set({
      applicant: this.mergeQualitativeCriteriaTemplate(currentBySource.applicant, qualitativeTemplate),
      referent1: this.mergeQualitativeCriteriaTemplate(currentBySource.referent1, qualitativeTemplate),
      referent2: this.mergeQualitativeCriteriaTemplate(currentBySource.referent2, qualitativeTemplate),
    });

    const resolvedQuantitative = quantitativeRows.map((v) => ({
      id: v.macroCriterionId,
      name: v.variable,
    }));

    this.creditQuantitativeCriteria.set(this.buildCreditCriteria(resolvedQuantitative, 'quantitative'));
    this.updateCreditResultsSummary();
  }

  private normalizeEvaluationQuestions(payload: unknown): CreditQuestion[] {
    const rawItems: unknown[] = [];

    if (Array.isArray(payload)) {
      rawItems.push(...payload);
    } else if (payload && typeof payload === 'object') {
      const groupedPayload = payload as Record<string, unknown>;
      for (const value of Object.values(groupedPayload)) {
        if (Array.isArray(value)) {
          rawItems.push(...value);
        }
      }

      if (rawItems.length === 0) {
        rawItems.push(...this.toArray(payload));
      }
    } else {
      rawItems.push(...this.toArray(payload));
    }

    const uniqueById = new Map<number, CreditQuestion>();

    for (const rawItem of rawItems) {
      if (typeof rawItem !== 'object' || rawItem === null) {
        continue;
      }

      const source = rawItem as Record<string, unknown>;
      const normalized: EvaluationQuestionOption = {
        macroQuestionCriterionId: Number(
          source['macroQuestionCriterionId'] ??
          source['MacroQuestionCriterionId'] ??
          source['id'] ??
          source['Id']
        ),
        question: String(source['question'] ?? source['Question'] ?? '').trim(),
        level: Number(source['level'] ?? source['Level'] ?? NaN),
        referenceSourceName: String(source['referenceSourceName'] ?? source['ReferenceSourceName'] ?? '').trim(),
        status: (source['status'] ?? source['Status'] ?? null) as boolean | null,
      };

      if (!Number.isFinite(normalized.macroQuestionCriterionId) || normalized.macroQuestionCriterionId <= 0) {
        continue;
      }

      if (!normalized.question || normalized.question.length === 0) {
        continue;
      }

      if (!Number.isFinite(Number(normalized.level)) || Number(normalized.level) <= 0) {
        continue;
      }

      if (normalized.status === false) {
        continue;
      }

      if (!uniqueById.has(normalized.macroQuestionCriterionId)) {
        uniqueById.set(normalized.macroQuestionCriterionId, {
          id: normalized.macroQuestionCriterionId,
          text: normalized.question,
          number: uniqueById.size + 1,
          level: Number(normalized.level),
        });
      }
    }

    return [...uniqueById.values()].sort((a, b) => {
      if (a.level !== b.level) {
        return a.level - b.level;
      }

      return a.id - b.id;
    });
  }

  private calculateCriteriaWeightTotal(criteria: CreditCriterion[]): number {
    return criteria.reduce((sum, criterion) => {
      const weight = Number(criterion.weight ?? 0);
      return Number.isFinite(weight) ? sum + weight : sum;
    }, 0);
  }

  private mergeQualitativeCriteriaTemplate(
    existing: CreditCriterion[],
    template: CreditCriterion[],
  ): CreditCriterion[] {
    if (template.length === 0) {
      return [];
    }

    if (existing.length === 0) {
      return this.cloneCreditCriteriaList(template);
    }

    const existingByMacroId = new Map<number, CreditCriterion>();
    for (const criterion of existing) {
      const macroId = Number(criterion.macroCriterionId ?? 0);
      if (macroId > 0) {
        existingByMacroId.set(macroId, criterion);
      }
    }

    return template.map((base) => {
      const macroId = Number(base.macroCriterionId ?? 0);
      const previous = macroId > 0 ? existingByMacroId.get(macroId) : undefined;
      if (!previous) {
        return { ...base };
      }

      const rating = previous.rating;
      const weight = Number(base.weight ?? 0);
      const ratingNumber = Number(rating);
      const valuation =
        Number.isFinite(weight) &&
        weight > 0 &&
        Number.isFinite(ratingNumber) &&
        rating !== 'N/A'
          ? ((weight / 100) * ratingNumber).toFixed(2)
          : previous.valuation;

      return {
        ...base,
        rating,
        valuation,
      };
    });
  }

  /** Valoración = (peso % / 100) × calificación numérica. */
  private recalculateQualitativeValuations(criteria: CreditCriterion[]): CreditCriterion[] {
    return criteria.map((criterion) => {
      const weight = Number(criterion.weight ?? 0);
      const rating = Number(criterion.rating);
      if (!Number.isFinite(weight) || weight <= 0 || !Number.isFinite(rating) || criterion.rating === 'N/A') {
        return criterion;
      }

      return {
        ...criterion,
        valuation: ((weight / 100) * rating).toFixed(2),
      };
    });
  }

  private buildCreditCriteria(
    variables: Array<
      string | { id: number; name: string; catalogWeight?: number | null; qualitativeAnalysisId?: number | null }
    >,
    section: CreditSection
  ): CreditCriterion[] {
    return variables.map((item, index) => {
      const macroCriterionId = typeof item === 'string'
        ? null
        : Number.isFinite(item.id) && item.id > 0
          ? item.id
          : null;

      const variable = typeof item === 'string'
        ? item
        : item.name;

      // Prefer catalog weight over hardcoded weight for qualitative variables
      const catalogWeight = typeof item === 'object' && item !== null
        ? (item as { catalogWeight?: number | null }).catalogWeight
        : null;
      const qualitativeAnalysisId =
        section === 'qualitative' && typeof item === 'object' && item !== null
          ? (item as { qualitativeAnalysisId?: number | null }).qualitativeAnalysisId ?? null
          : null;
      const resolvedWeight =
        section === 'qualitative'
          ? (typeof catalogWeight === 'number' && catalogWeight >= 0 ? catalogWeight : 0)
          : 0;

      return {
        macroCriterionId,
        qualitativeAnalysisId,
        variable,
        weight: resolvedWeight,
        rating: section === 'qualitative' ? 'N/A' : '',
        valuation: section === 'qualitative' ? '0.00' : '0.0',
        flowType: section === 'quantitative' ? '' : '',
        catalogWeight: section === 'qualitative' ? catalogWeight : null,
      };
    });
  }

  private normalizeAssetItemOptions(payload: unknown): ArticleTypeOption[] {
    const rawItems = this.toArray(payload);

    return rawItems
      .filter((item) => typeof item === 'object' && item !== null)
      .map((item) => {
        const source = item as Record<string, unknown>;
        const id = Number(
          source['articleTypeId'] ??
          source['ArticleTypeId'] ??
          source['id'] ??
          source['Id']
        );
        const name = String(
          source['itemName'] ??
          source['ItemName'] ??
          source['name'] ??
          source['Name'] ??
          ''
        ).trim();
        const status = source['status'] ?? source['Status'];

        return { id, name, status };
      })
      .filter((articleType) => Number.isFinite(articleType.id) && articleType.id > 0 && articleType.name.length > 0)
      .filter((articleType) => articleType.status === undefined || articleType.status === null || articleType.status === true)
      .map(({ id, name }) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name, 'es'));
  }

  private normalizeAssetBrands(payload: unknown): BrandOption[] {
    const rawItems = this.toArray(payload);

    return rawItems
      .filter((item) => typeof item === 'object' && item !== null)
      .map((item) => {
        const source = item as Record<string, unknown>;
        const id = Number(
          source['brandId'] ??
          source['BrandId'] ??
          source['id'] ??
          source['Id']
        );
        const name = String(
          source['brandName'] ??
          source['BrandName'] ??
          source['name'] ??
          source['Name'] ??
          ''
        ).trim();
        const status = source['status'] ?? source['Status'];

        return { id, name, status };
      })
      .filter((brand) => Number.isFinite(brand.id) && brand.id > 0 && brand.name.length > 0)
      .filter((brand) => brand.status === undefined || brand.status === null || brand.status === true)
      .map(({ id, name }) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name, 'es'));
  }

  private normalizeCommerceCategories(payload: unknown): CommerceCategoryOption[] {
    const rawItems = this.toArray(payload);

    const categories = rawItems
      .filter((item) => typeof item === 'object' && item !== null)
      .map((item) => {
        const source = item as Record<string, unknown>;
        const id = Number(
          source['commerceCategoryId'] ??
          source['CommerceCategoryId'] ??
          source['id'] ??
          source['Id']
        );
        const name = String(
          source['categoryName'] ??
          source['CategoryName'] ??
          source['commerceCategoryName'] ??
          source['CommerceCategoryName'] ??
          source['name'] ??
          source['Name'] ??
          ''
        ).trim();
        const code = String(
          source['code'] ??
          source['Code'] ??
          ''
        ).trim();
        const status = source['status'] ?? source['Status'];

        return {
          id,
          name,
          code,
          status,
        };
      })
      .filter((category) => Number.isFinite(category.id) && category.id > 0 && category.name.length > 0)
      .filter((category) => category.status === undefined || category.status === null || category.status === true)
      .map(({ id, name, code }) => ({ id, name, code }));

    if (categories.length > 0) {
      return categories;
    }

    return this.commerceTypeOptions.map((option, index) => ({ id: index + 1, name: option, code: '' }));
  }

  private toArray(value: unknown): unknown[] {
    if (Array.isArray(value)) {
      return value;
    }

    if (value && typeof value === 'object') {
      const source = value as Record<string, unknown>;
      const candidates = [source['items'], source['Items'], source['data'], source['Data'], source['categories'], source['Categories']];
      for (const candidate of candidates) {
        if (Array.isArray(candidate)) {
          return candidate;
        }
      }
    }

    return [];
  }

  /**
   * Errores HTTP del PIC / ASP.NET:
   * - Nuevo: `{ message, errors: string[] }` (validación acumulada en handler).
   * - ModelState: `{ errors: { prop: ["msg"] } }` (diccionario por propiedad).
   * - ProblemDetails: `title`, `detail`, `message`.
   */
  private extractAllBackendErrorMessages(payload: unknown): string[] {
    const lines: string[] = [];
    const seen = new Set<string>();

    const add = (raw: string): void => {
      const text = raw.trim();
      if (!text || seen.has(text)) {
        return;
      }
      seen.add(text);
      lines.push(text);
    };

    const walkErrorsObject = (errs: Record<string, unknown>): void => {
      for (const [field, val] of Object.entries(errs)) {
        if (Array.isArray(val)) {
          for (const item of val) {
            if (typeof item === 'string' && item.trim()) {
              add(`${field}: ${item.trim()}`);
            }
          }
        } else if (typeof val === 'string' && val.trim()) {
          add(`${field}: ${val.trim()}`);
        } else if (val && typeof val === 'object') {
          walkErrorsObject(val as Record<string, unknown>);
        }
      }
    };

    if (!payload) {
      return lines;
    }

    if (typeof payload === 'string') {
      add(payload);
      return lines;
    }

    if (typeof payload !== 'object') {
      return lines;
    }

    const root = payload as Record<string, unknown>;
    const errs = root['errors'] ?? root['Errors'];

    if (Array.isArray(errs)) {
      for (const item of errs) {
        if (typeof item === 'string' && item.trim()) {
          add(item.trim());
        }
      }
    } else if (errs && typeof errs === 'object') {
      walkErrorsObject(errs as Record<string, unknown>);
    }

    if (lines.length === 0) {
      if (typeof root['message'] === 'string') {
        add(root['message']);
      }
      if (typeof root['title'] === 'string') {
        add(root['title']);
      }
      if (typeof root['detail'] === 'string') {
        add(root['detail']);
      }
    }

    return lines;
  }

  private extractBackendMessage(payload: unknown): string | null {
    if (!payload) {
      return null;
    }

    if (typeof payload === 'string') {
      const normalizedMessage = payload.trim();
      return normalizedMessage.length > 0 ? normalizedMessage : null;
    }

    if (typeof payload === 'object') {
      const candidate = payload as {
        message?: unknown;
        error?: unknown;
        title?: unknown;
        detail?: unknown;
        errors?: unknown;
      };

      const directFields = [candidate.message, candidate.error, candidate.title, candidate.detail];
      for (const field of directFields) {
        const message = this.extractBackendMessage(field);
        if (message) {
          return message;
        }
      }

      if (candidate.errors && typeof candidate.errors === 'object') {
        const errorEntries = Object.values(candidate.errors as Record<string, unknown>);
        for (const entry of errorEntries) {
          if (Array.isArray(entry)) {
            for (const item of entry) {
              const message = this.extractBackendMessage(item);
              if (message) {
                return message;
              }
            }
          }

          const message = this.extractBackendMessage(entry);
          if (message) {
            return message;
          }
        }
      }
    }

    return null;
  }

  private getEvidenceFileName(value: unknown): string | null {
    if (value instanceof File) {
      return value.name;
    }

    if (typeof value === 'string') {
      const normalizedValue = value.trim();
      return normalizedValue.length > 0 ? normalizedValue : null;
    }

    return null;
  }

  private isPdfFile(file: File): boolean {
    return file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  }

  private pdfFileValidator(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const value = control.value;

      if (!value) {
        return null;
      }

      if (typeof value === 'string') {
        return { pdfOnly: true };
      }

      if (value instanceof File && this.isPdfFile(value)) {
        return null;
      }

      return { pdfOnly: true };
    };
  }

  private loadBranches(): void {
    this.branchesService.getAllBranches().subscribe({
      next: (response) => {
        const branches = response ?? [];
        this.branchesCatalog.set(branches);
        this.branchOptions.set(this.getDistinctBranchNames(branches));
      },
      error: () => {
        this.branchesCatalog.set([]);
        this.branchOptions.set([]);
      },
    });
  }

  private getDistinctBranchNames(branches: Branch[]): string[] {
    const names = branches
      .map((branch) => branch.branchName.trim())
      .filter((branchName) => branchName.length > 0);

    return [...new Map(names.map((name) => [this.normalizeText(name), name])).values()];
  }

  private loadCustomers(): void {
    this.isLoadingCustomers.set(true);
    this.customersLoadError.set('');

    this.pendingRequestsDataService.getCustomersFromEboro(this.page(), this.pageSize()).subscribe({
      next: (response) => {
        const normalized = this.normalizePaginatedCustomersResponse(response);
        this.customers.set(normalized.customers);
        this.totalCount.set(normalized.totalCount);
        this.isLoadingCustomers.set(false);
      },
      error: (error: HttpErrorResponse) => {
        this.isLoadingCustomers.set(false);
        this.customers.set([]);
        this.totalCount.set(0);
        this.customersLoadError.set(
          error.status === 0
            ? 'No se pudo conectar con el servidor para cargar clientes.'
            : 'No fue posible obtener los clientes desde Eboro.'
        );
      },
    });
  }

  private normalizePaginatedCustomersResponse(payload: unknown): PendingRequestCustomersResponse {
    if (!payload || typeof payload !== 'object') {
      return { totalCount: 0, customers: [] };
    }

    const root = payload as Record<string, unknown>;
    const totalCount = Number(root['totalCount'] ?? root['TotalCount'] ?? 0);
    const rawCustomers = root['customers'] ?? root['Customers'] ?? [];
    const customers = (Array.isArray(rawCustomers) ? rawCustomers : [])
      .map((item) => this.normalizePendingRequestCustomer(item))
      .filter((customer) => customer.customerId > 0);

    return {
      totalCount: Number.isFinite(totalCount) ? totalCount : customers.length,
      customers,
    };
  }

  private normalizePendingRequestCustomer(raw: unknown): PendingRequestCustomer {
    const source = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    const amountRaw = source['amount'] ?? source['Amount'];
    let amount: number | null = null;
    if (amountRaw !== null && amountRaw !== undefined && amountRaw !== '') {
      const parsedAmount = Number(amountRaw);
      amount = Number.isFinite(parsedAmount) && parsedAmount > 0 ? parsedAmount : null;
    }

    const rawPhones = source['phoneNumbers'] ?? source['PhoneNumbers'];
    const phoneNumbers = Array.isArray(rawPhones)
      ? rawPhones.map((phone) => String(phone ?? '').trim()).filter((phone) => phone.length > 0)
      : [];

    return {
      customerId: Number(source['customerId'] ?? source['CustomerId'] ?? 0),
      email: this.toNullableStringValue(source['email'] ?? source['Email']),
      names: this.toNullableStringValue(source['names'] ?? source['Names']),
      surnames: this.toNullableStringValue(source['surnames'] ?? source['Surnames']),
      address: this.toNullableStringValue(source['address'] ?? source['Address']),
      neighborhood: this.toNullableStringValue(source['neighborhood'] ?? source['Neighborhood']),
      identCardnumber: this.toNullableStringValue(source['identCardnumber'] ?? source['IdentCardnumber']),
      amount,
      phoneNumbers,
      latitude: (source['latitude'] ?? source['Latitude'] ?? null) as number | string | null,
      longitude: (source['longitude'] ?? source['Longitude'] ?? null) as number | string | null,
      isAlreadyRegistered: Boolean(source['isAlreadyRegistered'] ?? source['IsAlreadyRegistered'] ?? false),
      urlFrontCardnumber: this.toNullableStringValue(
        source['urlFrontCardnumber'] ?? source['UrlFrontCardnumber'],
      ),
      urlBackCardnumber: this.toNullableStringValue(source['urlBackCardnumber'] ?? source['UrlBackCardnumber']),
    };
  }

  private loadCompletedCustomers(): void {
    this.isLoadingCompletedCustomers.set(true);
    this.completedCustomersLoadError.set('');

    this.pendingRequestsDataService.getAllCompletedCustomers(1, 200).subscribe({
      next: (response) => {
        const items = Array.isArray(response.items) ? response.items : [];
        this.completedCustomers.set(items);
        this.isLoadingCompletedCustomers.set(false);
      },
      error: (error: HttpErrorResponse) => {
        this.isLoadingCompletedCustomers.set(false);
        this.completedCustomers.set([]);
        this.completedCustomersLoadError.set(
          error.status === 0
            ? 'No se pudo conectar con el servidor para cargar clientes rellenados.'
            : 'No fue posible obtener los clientes rellenados.'
        );
      },
    });
  }

  private loadAreas(): void {
    this.areasLoadError.set('');

    this.areasService.getAreas().subscribe({
      next: (response: AreaResponse[] | null | undefined) => {
        const areas = response ?? [];
        this.areasCatalog.set(areas);
        this.zoneAreaOptions.set(this.getDistinctAreaNames(areas));
      },
      error: () => {
        this.areasCatalog.set([]);
        this.zoneAreaOptions.set([]);
        this.areasLoadError.set('No fue posible cargar las zonas.');
      },
    });
  }

  private getDistinctAreaNames(areas: AreaResponse[]): string[] {
    const names = areas
      .map((area) => area.name.trim())
      .filter((name) => name.length > 0);

    return [...new Set(names)].sort((a, b) => a.localeCompare(b, 'es'));
  }

  private loadGoogleMapsApi(): void {
    this.mapLoadError.set('');
    (globalThis as { gm_authFailure?: () => void }).gm_authFailure = this.handleGoogleMapsAuthFailure;

    const apiKey = envGoogleMapsApiKey;
    if (!apiKey) {
      this.isMapReady.set(false);
      this.mapLoadError.set('Configura NG_APP_GOOGLE_MAPS_API_KEY para habilitar el mapa.');
      return;
    }

    const googleMaps = (globalThis as { google?: typeof google }).google?.maps;
    if (googleMaps) {
      this.isMapReady.set(true);
      this.syncCoordinatesFromForm();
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
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&loading=async`;
    script.addEventListener('load', this.handleGoogleMapsLoaded);
    script.addEventListener('error', this.handleGoogleMapsLoadError);
    document.head.appendChild(script);
  }

  private readonly handleGoogleMapsLoaded = (): void => {
    this.isMapReady.set(true);
    this.mapLoadError.set('');
    this.syncCoordinatesFromForm();
  };

  private readonly handleGoogleMapsLoadError = (): void => {
    this.isMapReady.set(false);
    this.mapLoadError.set('No se pudo cargar Google Maps. Verifica la API key.');
  };

  private readonly handleGoogleMapsAuthFailure = (): void => {
    this.isMapReady.set(false);
    this.mapLoadError.set('Google Maps rechazó la API key. Verifica facturación, APIs habilitadas y restricciones para localhost:4200.');
  };

  private syncCoordinatesFromForm(): void {
    const latitude = this.parseCoordinate(this.customerForm.controls.businessLatitude.value);
    const longitude = this.parseCoordinate(this.customerForm.controls.businessLongitude.value);

    if (latitude === null || longitude === null) {
      this.selectedMapPoint.set(null);
      this.mapCenter.set(this.fallbackMapCenter);
      return;
    }

    const point = { lat: latitude, lng: longitude };
    this.selectedMapPoint.set(point);
    this.mapCenter.set(point);
  }

  private parseCoordinate(value: unknown): number | null {
    if (typeof value === 'number') {
      return Number.isFinite(value) ? value : null;
    }

    if (typeof value === 'string') {
      const normalized = value.trim();
      if (!normalized) {
        return null;
      }

      const parsed = Number(normalized.replace(',', '.'));
      return Number.isFinite(parsed) ? parsed : null;
    }

    return null;
  }

  private updateCoordinatesFromMap(latitude: number, longitude: number): void {
    this.applyMapPoint({
      lat: Number(latitude.toFixed(6)),
      lng: Number(longitude.toFixed(6)),
    });
  }

  private applyMapPoint(point: google.maps.LatLngLiteral): void {
    const lat = Number(point.lat.toFixed(6));
    const lng = Number(point.lng.toFixed(6));

    this.customerForm.controls.businessLatitude.setValue(String(lat));
    this.customerForm.controls.businessLongitude.setValue(String(lng));

    const normalizedPoint = { lat, lng };
    this.selectedMapPoint.set(normalizedPoint);
    this.mapCenter.set(normalizedPoint);
  }

  private getSelectedCustomerCoordinates(): google.maps.LatLngLiteral | null {
    const customer = this.selectedCustomer() as (Customer & Record<string, unknown>) | null;
    if (!customer) {
      return null;
    }

    const latitude = this.findCustomerCoordinate(customer, 'lat');
    const longitude = this.findCustomerCoordinate(customer, 'lng');

    if (latitude === null || longitude === null) {
      return null;
    }

    return {
      lat: Number(latitude.toFixed(6)),
      lng: Number(longitude.toFixed(6)),
    };
  }

  private findCustomerCoordinate(customer: Record<string, unknown>, type: 'lat' | 'lng'): number | null {
    const candidateEntries: Array<[string, unknown]> = [];

    for (const [key, value] of Object.entries(customer)) {
      candidateEntries.push([key, value]);

      if (value && typeof value === 'object' && !Array.isArray(value)) {
        for (const [nestedKey, nestedValue] of Object.entries(value as Record<string, unknown>)) {
          candidateEntries.push([`${key}.${nestedKey}`, nestedValue]);
        }
      }
    }

    const preferredPatterns = type === 'lat'
      ? ['domicilio', 'home', 'residen', 'address', 'domicile', 'customer']
      : ['domicilio', 'home', 'residen', 'address', 'domicile', 'customer'];

    const coordinateKeyPattern = type === 'lat'
      ? /(lat|latitude|latitud)/i
      : /(lng|lon|long|longitude|longitud)/i;

    const preferredMatch = candidateEntries.find(([key, value]) => {
      const normalizedKey = this.normalizeText(key);
      const hasPreferredHint = preferredPatterns.some((hint) => normalizedKey.includes(this.normalizeText(hint)));
      return hasPreferredHint && coordinateKeyPattern.test(key) && this.parseCoordinate(value) !== null;
    });

    if (preferredMatch) {
      return this.parseCoordinate(preferredMatch[1]);
    }

    const genericMatch = candidateEntries.find(([key, value]) => coordinateKeyPattern.test(key) && this.parseCoordinate(value) !== null);
    if (genericMatch) {
      return this.parseCoordinate(genericMatch[1]);
    }

    return null;
  }

  private areSameCoordinates(a: google.maps.LatLngLiteral, b: google.maps.LatLngLiteral): boolean {
    const tolerance = 0.00001;
    return Math.abs(a.lat - b.lat) <= tolerance && Math.abs(a.lng - b.lng) <= tolerance;
  }

  protected onPhoneInput(control: AbstractControl | null, event: Event): void {
    const input = event.target as HTMLInputElement;
    const formattedValue = this.formatPhoneValue(input.value);
    input.value = formattedValue;
    control?.setValue(formattedValue, { emitEvent: false });
    control?.markAsDirty();
    control?.updateValueAndValidity({ emitEvent: false });
  }

  protected trimCustomerEmail(): void {
    const control = this.customerForm.controls.email;
    const trimmed = String(control.value ?? '').trim();
    if (trimmed !== control.value) {
      control.setValue(trimmed);
    }
  }

  protected onPersonalReferenceIdentityInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const formattedValue = this.formatIdentityCardValue(input.value);
    input.value = formattedValue;

    const control = this.personalReferencePopupForm.controls['identityCard'];
    control.setValue(formattedValue, { emitEvent: false });
    control.markAsDirty();
    control.updateValueAndValidity({ emitEvent: false });
  }

  protected onPersonalReferencePhoneInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const formattedValue = this.formatPhoneValue(input.value);
    input.value = formattedValue;

    const control = this.personalReferencePopupForm.controls['phone'];
    control.setValue(formattedValue, { emitEvent: false });
    control.markAsDirty();
    control.updateValueAndValidity({ emitEvent: false });
  }

  protected onAssetEvidenceSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.item(0) ?? null;
    const control = this.assetPopupForm.controls.itemEvidencePdf;

    if (!file) {
      control.setValue('');
      control.markAsDirty();
      control.updateValueAndValidity();
      return;
    }

    control.setValue(file);
    control.markAsDirty();
    control.markAsTouched();
    control.updateValueAndValidity();
  }

  protected getSelectedAssetEvidenceFileName(): string {
    const selectedEvidence = this.assetPopupForm.controls.itemEvidencePdf.value;
    return selectedEvidence instanceof File ? selectedEvidence.name : '';
  }
}
