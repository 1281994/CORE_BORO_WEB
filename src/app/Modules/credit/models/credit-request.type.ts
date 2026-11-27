import { PicCustomerAsset, PicCustomerQualitativeEvaluation } from "../../pic/Models/pic.types";

export interface AssetWarrantyDetail {
    assetId: number;
    warrantyType: string;
    detailType: string;
    description: string;
    referenceDocument: File;
}

export interface CreateCreditRequestPayload {
    employeeId: number;
    customerId: number;
    qualitativeEvaluationId: number;
    creditTypeId: number;
    amountRequested: number;
    creditPurpose: string;
    observations: string;
    maxFeePayment: number;
    deadLine: number;
    paymentFrequency: string;
    quotaNumber: number;
    hasPreferentialRate: boolean;
    operatingExpenseIds?: number[];
    assetDetails: AssetWarrantyDetail[];
}

export interface CreditInboxFilters {
    pageNumber?: number;
    pageSize?: number;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
    dateFrom?: string;
    dateTo?: string;
    minAmount?: number;
    maxAmount?: number;
    analystId?: number;
    analystName?: string;
}

export interface PaginatedResponse<T> {
    totalCount: number;
    currentPage: number;
    pageSize: number;
    totalPages: number;
    items: T[];
}

export interface ProcessCreditRequestPayload {
    applicationId: number;
    newStatus: string;
    amountApproved: number;
    observations?: string | null;
}


export interface CreditRequestItem {
    creditRequestId: number;
    customerName: string;
    employeeName: string;
    caseCode: string;
    requestDate: string;
    status: string;
    requestedAmount: number;
    approvedAmount: number | null;
    creditPurpose: string;
    observations: string | null;
    paymentFeeMax: number;
    deadline: number;
    unitTime: string;
    quotaNumber: number;
    interestRate: number;
    isActive: boolean;
    customerData: CustomerData | null;
    customerAssets: CustomerAsset[] | null;
    applicationDetails: ApplicationDetail[];
    paymentPlan?: PaymentPlan | null;
}

export interface ApplicationDetail {
    detailId: number;
    creditRequestId: number;
    description: string;
    urlDocument: string;
    item: string;
    warrantyType: string;
    warrantyNote: string;
    uploadedAt: string;
    updatedAt: string | null;
}

export interface PaginatedCreditRequestResponse {
    totalCount: number;
    currentPage: number;
    pageSize: number;
    totalPages: number;
    creditRequests: CreditRequestItem[];
}

export interface CreditRequestFilters {
    pageNumber?: number;
    pageSize?: number;
    status?: string;
    startDate?: string;
    endDate?: string;
}

export interface PaymentPlanDetail {
    quotaNumber: number;
    paymentDate: string;
    mainAmount: number;
    interestAmount: number;
}

export interface PaymentPlan {
    paymentPlanId: number;
    startDate: string;
    closingDate: string;
    frequency: string;
    details: PaymentPlanDetail[];
}

export interface CustomerData {
    customerId: number;
    identityCard: string;
    branchName: string;
    areaName: string;
    phoneNumbers: string[];
    maritalStatus: string;
    profession: string;
    address: string;
    nationality: string;
    personType: string;
    status: boolean;
    createdAt: string;
    updatedAt: string | null;
    personalReferences: PersonalReference[];
}

export interface PersonalReference {
    identityCard: string;
    fullname: string;
    timeFriendship: string;
    phone: string[];
    address: string;
}

export interface CustomerAsset {
    assetId: number;
    heritageCode: string;
    item: string;
    brand: string;
    model: string;
    serialNumber: string;
    color: string;
    itemConditions: string;
    observation: string;
    purchasePrice: number;
    disposition: string;
    itemEvidenceUrl: string;
    warrantyType: string;
    warrantyNote: string;
    createAt: string;
    updateAt: string | null;
    status: boolean;
}

export interface CreditStateQuota {
    paymentPlanDetailsId: number;
    quotaNumber: number;
    paymentDate: string;
    mainAmount: number;
    interestAmount: number;
    paymentInsurance: number;
    otherCharges: number;
    capacitation: number;
    administrativeExpenses: number;
    totalPayment: number;
    feeState: string;
    createdAt: string;
}

export interface CreditStateResponse {
    creditStateId: number;
    paymentPlanId: number;
    applicationId: number;
    caseCode: string;
    amountApproved: number;
    amountRequested: number;
    quotaNumber: number;
    deadline: number;
    applicationStatus: string;
    applicationDate: string;
    startDate: string;
    closingDate: string;
    paymentFrequency: string;
    outstandingCapitalBalance: number;
    outstandingInterestBalance: number;
    totalAmountDea: number;
    paidFees: number | null;
    expiredFees: number;
    daysOverdue: number;
    createdAt: string;
    quotas: CreditStateQuota[];
}

export interface PaymentHistoryItem {
    paymentReceiptHistoryId: number;
    quotaNumber: number;
    paidAmount: number;
    paymentDate: string;
    receptionChannel: boolean | null;
    resultingCapitalBalance: number | null;
    status: string;
    employeeName: string;
    createdAt: string;
}

export interface PaymentHistoryResponse {
    totalPayments: number;
    lastResultingBalance: number | null;
    pendingQuotaNumbers: number[];
    payments: PaymentHistoryItem[];
}

export interface RegisterPaymentPayload {
    applicationId: number;
    quotaNumber: number;
    userId: number;
    paidAmount: number;
    receptionChannel: boolean;
}

export interface CancelPaymentPayload {
    paymentReceiptHistoryId: number;
    reasonId: number;
    userId: number;
}

export interface AdjustmentNotePayload {
    applicationId: number;
    reasonId: number;
    userId: number;
    noteType: 'CRÉDITO' | 'DÉBITO';
    amount: number;
    notes?: string | null;
}

export interface PaymentAgreementPayload {
    applicationId: number;
    userId: number;
    totalAgreedAmount: number;
    totalInstallments: number;
    installmentAmount: number;
    startDate: string;
    paymentFrequency: string;
    observaciones?: string | null;
}

export interface PaymentAgreementResponseData {
    paymentAgreementId: number;
    agreementCode: string;
    status: string;
}

export interface PaymentAgreementListItem {
    paymentAgreementId: number;
    agreementCode: string;
    totalAgreedAmount: number;
    totalInstallments: number;
    installmentAmount: number;
    startDate: string;
    paymentFrequency: string;
    status: string;
    observaciones: string | null;
    employeeName: string;
    createdAt: string;
}

export interface CancelPaymentResponseData {
    paymentReceiptCancellationId: number;
}

export interface CancellationReasonItem {
    reasonId: number;
    reasonName: string;
    description: string;
}

export interface OperationResponse<T = unknown> {
    success: boolean;
    message: string;
    data: T | null;
    errors: string[];
}

export interface OverdueCreditItem {
    creditStateId: number;
    paymentPlanId: number;
    applicationId: number;
    caseCode: string;
    customerName: string;
    identificationNumber: string;
    branchName: string;
    amountApproved: number;
    outstandingCapitalBalance: number;
    outstandingInterestBalance: number;
    totalAmountDea: number;
    paidFees: number | null;
    expiredFees: number;
    daysOverdue: number;
    startDate: string;
    closingDate: string;
    paymentFrequency: string;
    createdAt: string;
}
export type GuaranteeItem = {
    assetId: number;
    warrantyId?: number;
    type: string;
    description: string;
    estimatedValue: number;
    status: string;
    note: string;
    detailType: string;
    detailDescription: string;
    detailFileName: string;
};

export interface CreditInboxItem {
    applicationId: number;
    caseCode: string;
    customerName: string;
    applicationDate: string;
    amountRequested: number;
    creditOfficerName: string;
    applicationStatus: string;
    creditEvaluationId: number | null;
    observacion: string | null;
    creditClassification: string;
    creditType: string;
    customerIdentification?: string;
    customerEmail?: string;
    customerPhone?: string;
    customerAddress?: string;
    creditTypeName?: string;
    creditTypeDescription?: string;
    evaluationDate?: string | null;
    evaluationTotalWeight?: number | null;
    evaluationTotalValuation?: number | null;
    evaluationAppreciationAnalysis?: string | null;
    quotaNumber: number;
    interestRate: number;
    paymentFeeMax: number;
    deadline: number;
    purposeCredit: string;
    observation: string | null;
    amountApproved: number;
    hasPreferentialRate: boolean;
    qualitativeEvaluation?: QualitativeEvaluationResponse;
    customerQualitativeEvaluations: PicCustomerQualitativeEvaluation[];
    customerAssets: PicCustomerAsset[];
    warranties?: WarrantyInfoResponse[];
    operatingExpenses?: ExpenseInfoResponse[];
    creditFiles?: CreditFileInfoResponse[];
}

export interface QualitativeEvaluationResponse {
    qualitativeEvaluationId: number;
    evaluationDate: string;
    totalWeight: number;
    totalValuation: number;
    appreciationAnalysis: string;
    sourcesAnalyses: SourceAnalysisResponse[];
}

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

export interface WarrantyInfoResponse {
    warrantyId: number;
    assetId: number;
    assetCode: string;
    assetDescription: string;
    guaranteeType: string;
    note: string | null;
    estimatedValue: number;
    amountOwed: number;
    netAssetValue: number;
    detailType: string;
    detailDescription: string;
    referenceDocument: string | null;
}

export interface ExpenseInfoResponse {
    expenseName: string;
    expenseDescription: string | null;
    appliedAmount: number;
}

export interface CreditFileInfoResponse {
    creditFileId: number;
    fileCode: string;
    creationDate: string;
}

export interface UpdateCreditRequestPayload {
    applicationId: number;
    employeeId: number;
    creditTypeId: number;
    amountRequested: number;
    creditPurpose: string;
    observations: string;
    maxFeePayment: number;
    deadLine: number;
    paymentFrequency: string;
    quotaNumber: number;
    hasPreferentialRate: boolean;
    operatingExpenseIds: number[];
    newAssetDetails?: {
        assetId: number;
        warrantyType: string;
        detailType: string;
        description: string;
        referenceDocument: File;
    }[];
    removeWarrantyIds?: number[];
}
