import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../../core/services/api.service';
import type { CommerceCategoryItem } from '../Models/commerce.types';

@Injectable({
  providedIn: 'root',
})
export class GetCommerceCategoriesApi {
  private readonly api = inject(ApiService);
  private readonly endpoint = 'commerce/get-commerce-categories';

  execute(): Observable<CommerceCategoryItem[]> {
    return this.api.get<CommerceCategoryItem[]>(this.api.buildApiUrl(this.endpoint));
  }
}
