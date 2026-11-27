import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { PicUpdateCustomerRequest } from '../Models/pic.types';

@Injectable({
  providedIn: 'root',
})
export class UpdateCustomerApi {
  private readonly http = inject(HttpClient);
  private readonly api = inject(ApiService);
  private readonly endpoint = 'Pic/update-customer';

  execute(customerId: number, body: PicUpdateCustomerRequest): Observable<string> {
    return this.http.put(this.api.buildApiUrl(this.endpoint), body, {
      params: { customerId: String(customerId) },
      responseType: 'text',
    });
  }
}


