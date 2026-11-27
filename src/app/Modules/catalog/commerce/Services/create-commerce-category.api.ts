import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../../core/services/api.service';
import type { CreateCommerceCategoryPayload } from '../Models/commerce.types';

@Injectable({
  providedIn: 'root',
})
export class CreateCommerceCategoryApi {
  private readonly api = inject(ApiService);
  private readonly endpoint = 'Commerce/create-commerce-categories';

  execute(payload: CreateCommerceCategoryPayload): Observable<unknown> {
    return this.api.post<unknown>(this.api.buildApiUrl(this.endpoint), payload);
  }
}
