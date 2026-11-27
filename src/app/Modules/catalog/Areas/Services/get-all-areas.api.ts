import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../../core/services/api.service';
import { AreaResponse } from '../Models/areas.types';

@Injectable({
  providedIn: 'root',
})
export class GetAreasApi {
  private readonly api = inject(ApiService);
  private readonly endpoint = 'Area/get-all';

  execute(): Observable<AreaResponse[]> {
    return this.api.get<AreaResponse[]>(this.api.buildApiUrl(this.endpoint));
  }
}
