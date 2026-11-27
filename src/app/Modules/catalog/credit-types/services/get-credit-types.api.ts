import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../../core/services/api.service';
import { CreditTypeItem } from '../models/credit-type.types';

@Injectable({
    providedIn: 'root',
})
export class GetCreditTypesApi {
    private readonly api = inject(ApiService);
    private readonly endpoint = 'Credit/credit-types';

    execute(includeInactive: boolean = false, searchTerm?: string): Observable<CreditTypeItem[]> {
        let url = this.api.buildApiUrl(this.endpoint);
        const params = new URLSearchParams();

        params.append('includeInactive', String(includeInactive));
        if (searchTerm) {
            params.append('searchTerm', searchTerm);
        }

        const queryString = params.toString();
        if (queryString) {
            url += `?${queryString}`;
        }

        return this.api.get<CreditTypeItem[]>(url);
    }
}