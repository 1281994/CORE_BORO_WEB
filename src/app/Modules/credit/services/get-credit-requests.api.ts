import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { CreditRequestFilters, PaginatedCreditRequestResponse } from '../models/credit-request.type';

@Injectable({
    providedIn: 'root',
})
export class GetCreditRequestsApi {
    private readonly api = inject(ApiService);
    private readonly endpoint = 'Credit/credit-requests';

    execute(filters: CreditRequestFilters): Observable<PaginatedCreditRequestResponse> {
        const query: Record<string, any> = {};

        Object.entries(filters).forEach(([key, value]) => {
            if (value !== null && value !== undefined) {
                query[key] = value;
            }
        });

        return this.api.get<PaginatedCreditRequestResponse>(
            this.api.buildApiUrl(this.endpoint),
            query
        );
    }
}