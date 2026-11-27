import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { HttpClient } from '@angular/common/http';
import { ApiService } from '../../../core/services/api.service';

@Injectable({
  providedIn: 'root',
})
export class PendingRequestsCreateCustomerApi {
  private readonly api = inject(ApiService);
  private readonly http = inject(HttpClient);
  private readonly endpoint = 'Pic/create-customer';

  execute(payload: FormData): Observable<string> {
    return this.http.post(this.api.buildApiUrl(this.endpoint), payload, {
      responseType: 'text',
    });
  }
}
