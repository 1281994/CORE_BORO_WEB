import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { OperationResponse, RegisterPaymentPayload } from '../models/credit-request.type';

@Injectable({
    providedIn: 'root',
})
export class RegisterPaymentApi {
    private readonly api = inject(ApiService);
    private readonly endpoint = 'DebtRecovery/register-payment';

    execute(payload: RegisterPaymentPayload): Observable<OperationResponse<null>> {
        return this.api.post<OperationResponse<null>>(this.api.buildApiUrl(this.endpoint), payload);
    }
}
