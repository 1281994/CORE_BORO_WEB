import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { AllBranchesResponse } from '../Models/branches.types';

@Injectable({
  providedIn: 'root',
})
export class GetAllBranchesApi {
  private readonly endpoint = 'Branch/getAll';
  private readonly api = inject(ApiService);

  execute(): Observable<AllBranchesResponse> {
    return this.api.get<AllBranchesResponse>(this.api.buildApiUrl(this.endpoint));
  }
}
