export type PendingRequestCustomer = {
  customerId: number;
  /** Correo del prospecto/cliente (API camelCase `email`). */
  email?: string | null;
  names: string | null;
  surnames: string | null;
  address: string | null;
  neighborhood: string | null;
  identCardnumber: string | null;
  /** Nuevo en Pic/customers_from_Eboro. */
  amount: number | null;
  phoneNumbers: string[];
  latitude: number | string | null;
  longitude: number | string | null;
  isAlreadyRegistered: boolean;
  urlFrontCardnumber: string | null;
  /** Dorso de la cédula (nuevo en Pic/customers_from_Eboro). */
  urlBackCardnumber?: string | null;
};

export type PendingRequestCustomersResponse = {
  totalCount: number;
  customers: PendingRequestCustomer[];
};

/** Ítem de GET Pic/Get-marital-statuses. */
export type MaritalStatusItem = {
  maritalStatusId: number;
  description: string;
  status?: boolean | null;
  createdAt?: string | null;
  updatedAt?: string | null;
};

export type EvaluationCriteriaResponseItem = {
  criteriaId: number;
  variable: string | null;
  variableType: string | null;
  observation: string | null;
  createdAt: string | null;
  modifiedAt: string | null;
  status: boolean | null;
  totalUsages: number | null;
};

export type EvaluationQuestionResponseItem = {
  macroQuestionCriterionId: number;
  question: string | null;
  level: number | null;
  scoreId: number | null;
  scaleLetter: string | null;
  scaleValue: number | null;
  referenceSourceId: number | null;
  referenceSourceName: string | null;
  status: boolean | null;
  createdAt: string | null;
  updatedAt: string | null;
};

export type EvaluationQuestionsByVariableResponse = Record<string, EvaluationQuestionResponseItem[]>;

export type BusinessSituationResponseItem = {
  businessSituationId: number;
  situation: string | null;
  status: boolean | null;
  createdAt: string | null;
  updatedAt: string | null;
};

/** GET api/CreditEvaluation/qualitative-variables | quantitative-variables (MacroCriterionOptionDto) */
export type CreditEvaluationMacroCriterionItem = {
  macroCriterionId: number;
  /** Solo informativo en catálogo GET; el POST Pic/create-customer crea nuevos análisis (no reutiliza este id). */
  analysisId?: number | null;
  variable: string;
  variableType: string;
  observation: string;
  evaluationFunction: number | null;
  status: boolean;
};

/** GET api/Kinship/Get-Kinships — ítem de catálogo parentesco (forma típica). */
export type KinshipCatalogItem = {
  kinshipId?: number;
  KinshipId?: number;
  id?: number;
  relationship?: string | null;
  Relationship?: string | null;
  name?: string | null;
  Name?: string | null;
  description?: string | null;
  status?: boolean | null;
};

/** GET api/CreditEvaluation/reference-sources */
export type ReferenceSourceOptionItem = {
  referenceSourceId: number;
  source: string;
  status: boolean;
};

/** Banco de preguntas (EvaluationQuestion/GetQuestions) */
export type QuestionItem = {
  macroQuestionCriterionId: number;
  question: string;
  level: number;
  scoreId: number;
  scaleLetter: string | null;
  scaleValue: number | null;
  referenceSourceId: number;
  referenceSourceName: string | null;
  status: boolean;
  createdAt?: string;
  updatedAt?: string;
};

/** GET api/CreditEvaluation/questionnaires */
export type CreditQuestionnaireItem = {
  questionnaireId: number;
  questionnaireCode: number;
  questionnaireType: number;
  status: boolean;
};

/** GET api/CreditEvaluation/questions?questionnaireId=&macroCriterionId=&referenceSourceId= */
export type CreditMacroCriterionQuestionItem = {
  macroCriterionQuestionId: number;
  macroCriterionId: number;
  referenceSourceId: number;
  number: number;
  question: string;
  level: number;
  status: boolean;
};

/** GET api/CreditEvaluation/answers?macroCriterionQuestionId= */
export type CreditMacroCriterionAnswerItem = {
  answerId: number;
  macroCriterionQuestionId: number;
  letter: string;
  numericValue: number;
  status: boolean;
};

/** GET api/CreditEvaluation/quantitative-weights?amount= */
export type CreditEvaluationQuantitativeWeightItem = {
  weightId: number;
  macroCriterionId: number;
  minAmount: number;
  maxAmount: number;
  percentageWeight: number;
  status: boolean;
};
