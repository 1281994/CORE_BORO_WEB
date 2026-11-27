import { HttpResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { ApiResponse } from '../Models/auth.types';

@Injectable({
  providedIn: 'root',
})
export class DeauthenticateApi {
  private readonly api = inject(ApiService);
  private readonly endpoint = 'Auth/Logout';

  execute(userName: string): Observable<HttpResponse<ApiResponse<unknown>>> {
    return this.api.postWithResponse<ApiResponse<unknown>>(
      this.api.buildApiUrl(this.endpoint),
      { userName },
    );
  }
}
