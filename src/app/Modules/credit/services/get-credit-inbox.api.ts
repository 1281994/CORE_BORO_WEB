import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { CreditInboxFilters, PaginatedResponse, CreditInboxItem } from '../models/credit-request.type';

@Injectable({
    providedIn: 'root',
})
export class GetCreditInboxApi {
    private readonly api = inject(ApiService);
    private readonly endpoint = 'Credit/inbox/pending';

    execute(filters: CreditInboxFilters): Observable<PaginatedResponse<CreditInboxItem>> {
        const query: Record<string, any> = {};

        Object.entries(filters).forEach(([key, value]) => {
            if (value !== null && value !== undefined) {
                query[key] = value;
            }
        });

        return this.api.get<PaginatedResponse<CreditInboxItem>>(
            this.api.buildApiUrl(this.endpoint),
            query
        );
    }
}