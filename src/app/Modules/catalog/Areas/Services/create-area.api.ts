import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../../core/services/api.service';
import type { CreateAreaPayload } from '../Models/areas.types';

@Injectable({
  providedIn: 'root',
})
export class CreateAreaApi {
  private readonly api = inject(ApiService);
  private readonly endpoint = 'Area/create';

  execute(payload: CreateAreaPayload): Observable<unknown> {
    return this.api.post<unknown>(this.api.buildApiUrl(this.endpoint), payload);
  }
}
