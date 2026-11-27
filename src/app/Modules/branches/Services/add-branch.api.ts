import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import type { AddBranchPayload } from '../Models/branches.types';

@Injectable({
  providedIn: 'root',
})
export class AddBranchApi {
  private readonly endpoint = 'Branch/add';
  private readonly api = inject(ApiService);

  execute(payload: AddBranchPayload): Observable<unknown> {
    return this.api.post<unknown>(this.api.buildApiUrl(this.endpoint), payload);
  }
}
