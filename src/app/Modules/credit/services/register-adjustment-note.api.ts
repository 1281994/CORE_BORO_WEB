import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { AdjustmentNotePayload, OperationResponse } from '../models/credit-request.type';

@Injectable({
    providedIn: 'root',
})
export class RegisterAdjustmentNoteApi {
    private readonly api = inject(ApiService);
    private readonly endpoint = 'DebtRecovery/adjustment-note';

    execute(payload: AdjustmentNotePayload): Observable<OperationResponse<null>> {
        return this.api.post<OperationResponse<null>>(this.api.buildApiUrl(this.endpoint), payload);
    }
}