import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';

@Injectable({
  providedIn: 'root',
})
export class GetCommercialRelationshipsApi {
  private readonly api = inject(ApiService);
  private readonly endpoint = 'Commerce/get-commercial-relationships';

  execute(): Observable<unknown> {
    return this.api.get<unknown>(this.api.buildApiUrl(this.endpoint));
  }
}