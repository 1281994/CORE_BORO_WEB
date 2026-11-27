import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { CreditStateResponse } from '../models/credit-request.type';

@Injectable({
    providedIn: 'root',
})
export class GetCreditStateApi {
    private readonly api = inject(ApiService);

    execute(applicationId: number): Observable<CreditStateResponse> {
        return this.api.get<CreditStateResponse>(
            this.api.buildApiUrl(`DebtRecovery/credit-state/${applicationId}`)
        );
    }
}
