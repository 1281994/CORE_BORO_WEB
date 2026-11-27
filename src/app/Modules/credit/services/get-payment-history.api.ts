import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { PaymentHistoryResponse } from '../models/credit-request.type';

@Injectable({
    providedIn: 'root',
})
export class GetPaymentHistoryApi {
    private readonly api = inject(ApiService);

    execute(applicationId: number): Observable<PaymentHistoryResponse> {
        return this.api.get<PaymentHistoryResponse>(
            this.api.buildApiUrl(`DebtRecovery/payment-history/${applicationId}`)
        );
    }
}
