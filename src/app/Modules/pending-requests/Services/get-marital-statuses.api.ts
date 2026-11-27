import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';

/** GET api/Pic/Get-marital-statuses — catálogo de estado civil para PIC. */
@Injectable({
  providedIn: 'root',
})
export class GetMaritalStatusesApi {
  private readonly api = inject(ApiService);
  private readonly endpoint = 'Pic/Get-marital-statuses';

  execute(): Observable<unknown> {
    return this.api.get<unknown>(this.api.buildApiUrl(this.endpoint));
  }
}
