import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { OverdueCreditItem, PaginatedResponse } from '../models/credit-request.type';

export interface OverdueCreditsFilters {
  pageNumber?: number;
  pageSize?: number;
  branchName?: string;
  caseCodeNumber?: number;
  identificationNumber?: string;
}

@Injectable({
  providedIn: 'root',
})
export class GetOverdueCreditsApi {
  private readonly api = inject(ApiService);
  private readonly endpoint = 'DebtRecovery/overdue';

  execute(filters: OverdueCreditsFilters = {}): Observable<PaginatedResponse<OverdueCreditItem>> {
    const query: Record<string, string | number> = {};

    if (filters.pageNumber !== undefined) {
      query['pageNumber'] = filters.pageNumber;
    }

    if (filters.pageSize !== undefined) {
      query['pageSize'] = filters.pageSize;
    }

    if (filters.branchName && filters.branchName.trim().length > 0) {
      query['branchName'] = filters.branchName.trim();
    }

    if (filters.caseCodeNumber !== undefined) {
      query['caseCodeNumber'] = filters.caseCodeNumber;
    }

    if (filters.identificationNumber && filters.identificationNumber.trim().length > 0) {
      query['identificationNumber'] = filters.identificationNumber.trim();
    }

    return this.api.get<PaginatedResponse<OverdueCreditItem>>(this.api.buildApiUrl(this.endpoint), query);
  }
}
