import { HttpResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { ApiResponse } from '../Models/auth.types';

@Injectable({
  providedIn: 'root',
})
export class FindUserApi {
  private readonly api = inject(ApiService);
  private readonly endpoint = 'Auth/FindUser';

  execute(userName: string): Observable<HttpResponse<ApiResponse<unknown>>> {
    return this.api.postWithResponse<ApiResponse<unknown>>(this.api.buildApiUrl(this.endpoint), null, { userName });
  }
}
