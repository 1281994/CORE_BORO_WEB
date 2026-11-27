import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { CreateCreditRequestApi } from './create-credit-request.api';
import { AdjustmentNotePayload, CancellationReasonItem, CancelPaymentPayload, CancelPaymentResponseData, CreditStateResponse, OperationResponse, OverdueCreditItem, PaymentAgreementListItem, PaymentAgreementPayload, PaymentAgreementResponseData, PaymentHistoryResponse, RegisterPaymentPayload } from '../models/credit-request.type';
import { GetCreditStateApi } from './get-credit-state.api';
import { GetPaymentHistoryApi } from './get-payment-history.api';
import { RegisterPaymentApi } from './register-payment.api';
import { RegisterPaymentAgreementApi } from './register-payment-agreement.api';
import { RegisterAdjustmentNoteApi } from './register-adjustment-note.api';
import { GetOverdueCreditsApi, OverdueCreditsFilters } from './get-overdue-credits.api';
import { CancelPaymentApi } from './cancel-payment.api';
import { GetCancellationReasonsApi } from './get-cancellation-reasons.api';
import { GetPaymentAgreementsApi } from './get-payment-agreements.api';
import { CreateCreditRequestPayload, CreditInboxFilters, CreditInboxItem, CreditRequestFilters, PaginatedCreditRequestResponse, PaginatedResponse, ProcessCreditRequestPayload, UpdateCreditRequestPayload } from '../models/credit-request.type';
import { GetCreditInboxApi } from './get-credit-inbox.api';
import { ProcessCreditRequestApi } from './process-credit-request.api';
import { GetCreditRequestsApi } from './get-credit-requests.api';
import { UpdateCreditRequestApi } from './update-credit-request.api';

@Injectable({
    providedIn: 'root',
})
export class CreditService {
    private readonly createCreditRequestApi = inject(CreateCreditRequestApi);
    private readonly getCreditInboxApi = inject(GetCreditInboxApi);
    private readonly processCreditRequestApi = inject(ProcessCreditRequestApi);
    private readonly getCreditRequestsApi = inject(GetCreditRequestsApi);
    private readonly getCreditStateApi = inject(GetCreditStateApi);
    private readonly getPaymentHistoryApi = inject(GetPaymentHistoryApi);
    private readonly registerPaymentApi = inject(RegisterPaymentApi);
    private readonly registerPaymentAgreementApi = inject(RegisterPaymentAgreementApi);
    private readonly registerAdjustmentNoteApi = inject(RegisterAdjustmentNoteApi);
    private readonly getOverdueCreditsApi = inject(GetOverdueCreditsApi);
    private readonly cancelPaymentApi = inject(CancelPaymentApi);
    private readonly getCancellationReasonsApi = inject(GetCancellationReasonsApi);
    private readonly getPaymentAgreementsApi = inject(GetPaymentAgreementsApi);
    private readonly updateCreditRequestApi = inject(UpdateCreditRequestApi);

    createCreditRequest(payload: CreateCreditRequestPayload): Observable<unknown> {
        return this.createCreditRequestApi.execute(payload);
    }

    getPendingInbox(filters: CreditInboxFilters): Observable<PaginatedResponse<CreditInboxItem>> {
        return this.getCreditInboxApi.execute(filters);
    }

    processCreditRequest(payload: ProcessCreditRequestPayload): Observable<void> {
        return this.processCreditRequestApi.execute(payload);
    }

    getCreditRequests(filters: CreditRequestFilters): Observable<PaginatedCreditRequestResponse> {
        return this.getCreditRequestsApi.execute(filters);
    }

    getCreditState(applicationId: number): Observable<CreditStateResponse> {
        return this.getCreditStateApi.execute(applicationId);
    }

    getPaymentHistory(applicationId: number): Observable<PaymentHistoryResponse> {
        return this.getPaymentHistoryApi.execute(applicationId);
    }

    registerPayment(payload: RegisterPaymentPayload): Observable<OperationResponse<null>> {
        return this.registerPaymentApi.execute(payload);
    }

    registerPaymentAgreement(payload: PaymentAgreementPayload): Observable<OperationResponse<PaymentAgreementResponseData>> {
        return this.registerPaymentAgreementApi.execute(payload);
    }

    registerAdjustmentNote(payload: AdjustmentNotePayload): Observable<OperationResponse<null>> {
        return this.registerAdjustmentNoteApi.execute(payload);
    }

    cancelPayment(payload: CancelPaymentPayload): Observable<OperationResponse<CancelPaymentResponseData>> {
        return this.cancelPaymentApi.execute(payload);
    }

    getCancellationReasons(type = 'Anulación'): Observable<CancellationReasonItem[]> {
        return this.getCancellationReasonsApi.execute(type);
    }

    getOverdueCredits(filters: OverdueCreditsFilters = {}): Observable<PaginatedResponse<OverdueCreditItem>> {
        return this.getOverdueCreditsApi.execute(filters);
    }

    getPaymentAgreements(applicationId: number): Observable<PaymentAgreementListItem[]> {
        return this.getPaymentAgreementsApi.execute(applicationId);
    }
    updateCreditRequest(payload: UpdateCreditRequestPayload): Observable<unknown> {
        return this.updateCreditRequestApi.execute(payload);
    }
}
