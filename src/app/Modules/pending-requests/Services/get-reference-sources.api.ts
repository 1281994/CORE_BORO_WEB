import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { ReferenceSourceOptionItem } from '../Models/pending-requests.types';

@Injectable({
  providedIn: 'root',
})
export class GetReferenceSourcesApi {
  private readonly api = inject(ApiService);
  private readonly endpoint = 'CreditEvaluation/reference-sources';

  execute(): Observable<ReferenceSourceOptionItem[]> {
    return this.api.get<ReferenceSourceOptionItem[]>(this.api.buildApiUrl(this.endpoint));
  }
}
