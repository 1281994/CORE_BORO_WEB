import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { CancellationReasonItem } from '../models/credit-request.type';

@Injectable({
    providedIn: 'root',
})
export class GetCancellationReasonsApi {
    private readonly api = inject(ApiService);
    private readonly endpoint = 'DebtRecovery/reasons';

    execute(type = 'Anulación'): Observable<CancellationReasonItem[]> {
        return this.api.get<CancellationReasonItem[]>(this.api.buildApiUrl(this.endpoint), {
            type,
        });
    }
}