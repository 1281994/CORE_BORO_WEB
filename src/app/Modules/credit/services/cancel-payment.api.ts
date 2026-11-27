import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { CancelPaymentPayload, CancelPaymentResponseData, OperationResponse } from '../models/credit-request.type';

@Injectable({
    providedIn: 'root',
})
export class CancelPaymentApi {
    private readonly api = inject(ApiService);
    private readonly endpoint = 'DebtRecovery/cancel-payment';

    execute(payload: CancelPaymentPayload): Observable<OperationResponse<CancelPaymentResponseData>> {
        return this.api.post<OperationResponse<CancelPaymentResponseData>>(this.api.buildApiUrl(this.endpoint), payload);
    }
}