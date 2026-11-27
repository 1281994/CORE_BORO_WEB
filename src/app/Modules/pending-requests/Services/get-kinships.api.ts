import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';

/** GET api/Kinship/Get-Kinships — catálogo de parentesco para PIC (beneficiario + referencias). */
@Injectable({
  providedIn: 'root',
})
export class GetKinshipsApi {
  private readonly api = inject(ApiService);
  private readonly endpoint = 'Kinship/Get-Kinships';

  execute(): Observable<unknown> {
    return this.api.get<unknown>(this.api.buildApiUrl(this.endpoint));
  }
}
