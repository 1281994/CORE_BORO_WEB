import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';

@Injectable({
  providedIn: 'root',
})
export class GetAllBrandsApi {
  private readonly api = inject(ApiService);
  private readonly endpoint = 'Brand/get-all';

  execute(): Observable<unknown> {
    return this.api.get<unknown>(this.api.buildApiUrl(this.endpoint));
  }
}
