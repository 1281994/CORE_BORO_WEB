import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ProcessCreditRequestPayload } from '../models/credit-request.type';
import { ApiService } from '../../../core/services/api.service';

@Injectable({
    providedIn: 'root',
})
export class ProcessCreditRequestApi {
    private readonly api = inject(ApiService);
    private readonly endpoint = 'Credit/process-credit-request';

    execute(payload: ProcessCreditRequestPayload): Observable<void> {
        return this.api.post<void>(this.api.buildApiUrl(this.endpoint), payload);
    }
}