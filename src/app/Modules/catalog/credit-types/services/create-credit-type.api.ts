import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../../core/services/api.service';
import { CreateCreditTypePayload } from '../models/credit-type.types';

@Injectable({
    providedIn: 'root',
})
export class CreateCreditTypeApi {
    private readonly api = inject(ApiService);
    private readonly endpoint = 'Credit/credit-types';

    execute(payload: CreateCreditTypePayload): Observable<unknown> {
        return this.api.post<unknown>(
            this.api.buildApiUrl(this.endpoint),
            payload
        );
    }
}