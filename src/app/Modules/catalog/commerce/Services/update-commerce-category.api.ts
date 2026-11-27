import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../../core/services/api.service';
import type { CreateCommerceCategoryPayload } from '../Models/commerce.types';

@Injectable({
  providedIn: 'root',
})
export class UpdateCommerceCategoryApi {
  private readonly apiService = inject(ApiService);

  execute(id: number, payload: CreateCommerceCategoryPayload): Observable<string> {
    const url = this.apiService.buildApiUrl(`Commerce/update-commerce-categories/${id}`);
    return this.apiService.put<string>(url, payload, { responseType: 'text' });
  }
}
