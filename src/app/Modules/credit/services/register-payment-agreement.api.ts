import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { OperationResponse, PaymentAgreementPayload, PaymentAgreementResponseData } from '../models/credit-request.type';

@Injectable({
    providedIn: 'root',
})
export class RegisterPaymentAgreementApi {
    private readonly api = inject(ApiService);
    private readonly endpoint = 'DebtRecovery/payment-agreement';

    execute(payload: PaymentAgreementPayload): Observable<OperationResponse<PaymentAgreementResponseData>> {
        return this.api.post<OperationResponse<PaymentAgreementResponseData>>(this.api.buildApiUrl(this.endpoint), payload);
    }
}