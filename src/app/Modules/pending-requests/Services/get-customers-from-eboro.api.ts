import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { PendingRequestCustomersResponse } from '../Models/pending-requests.types';

@Injectable({
  providedIn: 'root',
})
export class PendingRequestsGetCustomersFromEboroApi {
  private readonly api = inject(ApiService);
  private readonly endpoint = 'Pic/customers_from_Eboro';

  execute(pageNumber: number, pageSize: number): Observable<PendingRequestCustomersResponse> {
    return this.api.get<PendingRequestCustomersResponse>(this.api.buildApiUrl(this.endpoint), {
      pageNumber,
      pageSize,
    });
  }
}
