import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../../core/services/api.service';
import { CreateCreditTypePayload } from '../models/credit-type.types';

@Injectable({
    providedIn: 'root',
})
export class UpdateCreditTypeApi {
    private readonly api = inject(ApiService);
    private readonly endpoint = 'Credit/credit-types';

    execute(id: number, payload: CreateCreditTypePayload): Observable<unknown> {
        return this.api.put<unknown>(
            this.api.buildApiUrl(`${this.endpoint}/${id}`),
            payload
        );
    }
}