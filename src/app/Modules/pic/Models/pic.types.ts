export type EboroCustomer = {
  customerId: number;
  names: string | null;
  surnames: string | null;
  address: string | null;
  neighborhood: string | null;
  identCardnumber: string | null;
  phoneNumbers: string[];
  latitude: number | string | null;
  longitude: number | string | null;
  isAlreadyRegistered: boolean;
  urlFrontCardnumber: string | null;
};

export type EboroCustomersResponse = {
  totalCount: number;
  customers: EboroCustomer[];
};

export type CommerceCategory = {
  commerceCategoryId: number;
  commerceCategoryName: string;
};

export type PicCustomerReference = {
  identityCard: string | null;
  fullname: string | null;
  kinship: string | null;
  /** Si la API envía id numérico y no texto de parentesco, se resuelve con Kinship/Get-Kinships. */
  kinshipId: number | null;
  timeFriendship: string | null;
  phone: string[];
  address: string | null;
};

export type PicCustomerAsset = {
  assetId: number;
  heritageCode: string | null;
  item: string | null;
  brand: string | null;
  model: string | null;
  serialNumber: string | null;
  color: string | null;
  itemConditions: string | null;
  observation: string | null;
  purchasePrice: number | null;
  estimatedValue: number | null;
  disposition: string | null;
  itemEvidenceUrl: string | null;
  createAt: string | null;
  updateAt: string | null;
  status: boolean | null;
};

export type PicCustomerAssetEvaluationDetail = {
  detailId: number;
  evaluationId: number;
  assetId: number;
  assetName: string | null;
  purchasePrice: number | null;
  estimatedValue: number | null;
  amountOwed: number | null;
  netAssetValue: number | null;
};

export type PicCustomerAssetEvaluation = {
  evaluationId: number;
  evaluationNumber: number | null;
  evaluationDate: string | null;
  observation: string | null;
  totalAssets: number | null;
  totalLiabilities: number | null;
  details: PicCustomerAssetEvaluationDetail[];
};

export type PicCustomerQualitativeEvaluationDetail = {
  detailId: number;
  macroCriterionId: number;
  macroCriterionName: string | null;
  ratingValue: number | null;
};

export type PicCustomerQualitativeEvaluation = {
  qualitativeEvaluationId: number;
  evaluationDate: string | null;
  totalWeight: number | null;
  totalValuation: number | null;
  appreciationAnalysis: string | null;
  /** Clave interna para agrupar solicitante + referentes del mismo PIC. */
  batchKey: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  status: boolean | null;
  sourcesAnalyses: SourceAnalysisResponse[];
  details: PicCustomerQualitativeEvaluationDetail[];
};

export type PicQualitativeEvaluationGroup = {
  key: string;
  evaluationDate: string | null;
  evaluations: PicCustomerQualitativeEvaluation[];
  averageWeight: number;
  averageValuation: number;
  appreciationAnalysis: string | null;
  status: boolean | null;
};

export interface SourceAnalysisResponse {
  consultedSourceId: number;
  sourceName: string;
  macroCriterions: MacroCriterionBySourceResponse[];
}

export interface MacroCriterionBySourceResponse {
  macroCriterionId: number;
  macroCriterionName: string;
  questionnaireId: number;
  analysisCode: string;
  details: MacroCriterionDetailBySourceResponse[];
}

export interface MacroCriterionDetailBySourceResponse {
  macroCriterionQuestionId: number;
  macroCriterionQuestion: string;
  equivalenceScaleId: number;
  equivalenceScaleLegend: string;
}

export type PicCustomerQuantitativeEvaluationDetail = {
  detailId: number;
  macroCriterionId: number;
  macroCriterionName: string | null;
  valueReceived: number | null;
  evaluationFunction: number | null;
  createdAt: string | null;
  updatedAt: string | null;
  status: boolean | null;
};

export type PicCustomerQuantitativeEvaluation = {
  quantitativeEvaluationId: number;
  customerProfileId: number | null;
  evaluationDate: string | null;
  totalPositive: number | null;
  totalNegative: number | null;
  netFlow: number | null;
  paymentCapacity: number | null;
  appreciationAnalysis: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  status: boolean | null;
  details: PicCustomerQuantitativeEvaluationDetail[];
};

export type PicCustomerItem = {
  customerId: number;
  fullName: string | null;
  identityCard: string | null;
  documentType: string | null;
  /** Frente de cédula (GET: urlFrontIdentityCardNumber, etc.). */
  urlIdentityCardNumber: string | null;
  /** Reverso; el API puede enviar `UrlBackIdentityCardNumer` (typo en C#). */
  urlBackIdentityCardNumber: string | null;
  commerceName: string | null;
  /** Categoría legacy; el GET nuevo suele usar commerceType plano. */
  commerceCategory: string | null;
  areaName: string | null;
  branchName: string | null;
  phoneNumbers: string[];
  /** GET listado/detalle; opcional hasta migración de datos. */
  email?: string | null;
  maritalStatus: string | null;
  /** GET Pic clientes; opcional si el API lo envía. */
  maritalStatusId?: number | null;
  profession: string | null;
  address: string | null;
  nationality: string | null;
  personType: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  status: boolean | string | null;
  commerceType: string | null;
  commerceAddress: string | null;
  commerceNote: string | null;
  commerceLatitude: number | null;
  commerceLongitude: number | null;
  /** Formal | Informal — GET plano `commerceBusinessType`. */
  commerceBusinessType: string | null;
  /** Otro detalle de negocio si el API lo envía aparte (legacy). */
  businessType: string | null;
  operatingTime: string | null;
  employeesNumber: number | null;
  personalReferences: PicCustomerReference[];
  assets: PicCustomerAsset[];
  assetEvaluations: PicCustomerAssetEvaluation[];
  qualitativeEvaluations: PicCustomerQualitativeEvaluation[];
  quantitativeEvaluations: PicCustomerQuantitativeEvaluation[];
};

export type PicCustomersResponse = {
  items: PicCustomerItem[];
  totalItems: number;
  totalPages: number;
  currentPage: number;
  pageSize?: number;
  isFromCache?: boolean;
};

export type PicUpdateCustomerRequest = {
  areaName: string | null;
  branchName: string | null;
  name: string | null;
  surname: string | null;
  maritalStatus: string | null;
  /** Opcional: FK estado civil si el endpoint de actualización lo acepta. */
  maritalStatusId?: number | null;
  profession: string | null;
  phoneNumbers: string[];
  address: string | null;
  nationality: string | null;
  personType: string | null;
  documentType: string | null;
  state: boolean | null;
  /** null en body = no modificar; "" = borrar; texto = validar y guardar. */
  email?: string | null;
};

export type PicUpdateCustomerResponse = {
  message?: string;
};
