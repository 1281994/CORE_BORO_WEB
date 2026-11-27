import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../../core/services/api.service';

@Injectable({
  providedIn: 'root',
})
export class DeleteCommerceCategoryApi {
  private readonly apiService = inject(ApiService);

  execute(id: number): Observable<string> {
    const url = this.apiService.buildApiUrl(`Commerce/delete-commerce-categories/${id}`);
    return this.apiService.delete<string>(url, { responseType: 'text' });
  }
}
