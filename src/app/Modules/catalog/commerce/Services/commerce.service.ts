import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import type { CommerceCategoryItem, CreateCommerceCategoryPayload } from '../Models/commerce.types';
import { CreateCommerceCategoryApi } from './create-commerce-category.api';
import { GetCommerceCategoriesApi } from './get-commerce-categories.api';
import { UpdateCommerceCategoryApi } from './update-commerce-category.api';
import { DeleteCommerceCategoryApi } from './delete-commerce-category.api';

@Injectable({
  providedIn: 'root',
})
export class CommerceService {
  private readonly createCommerceCategoryApi = inject(CreateCommerceCategoryApi);
  private readonly getCommerceCategoriesApi = inject(GetCommerceCategoriesApi);
  private readonly updateCommerceCategoryApi = inject<UpdateCommerceCategoryApi>(UpdateCommerceCategoryApi);
  private readonly deleteCommerceCategoryApi = inject<DeleteCommerceCategoryApi>(DeleteCommerceCategoryApi);

  getCommerceCategories(): Observable<CommerceCategoryItem[]> {
    return this.getCommerceCategoriesApi.execute();
  }

  createCommerceCategory(payload: CreateCommerceCategoryPayload): Observable<unknown> {
    return this.createCommerceCategoryApi.execute(payload);
  }

  updateCommerceCategory(id: number, payload: CreateCommerceCategoryPayload): Observable<string> {
    return this.updateCommerceCategoryApi.execute(id, payload);
  }

  deleteCommerceCategory(id: number): Observable<string> {
    return this.deleteCommerceCategoryApi.execute(id);
  }
}
