import { HttpResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { ApiResponse, LoginSuccessData } from '../Models/auth.types';

@Injectable({
  providedIn: 'root',
})
export class AuthenticateApi {
  private readonly api = inject(ApiService);
  private readonly endpoint = 'Auth/Login';

  execute(userName: string, password: string, ipAddress: string): Observable<HttpResponse<ApiResponse<LoginSuccessData>>> {
    return this.api.postWithResponse<ApiResponse<LoginSuccessData>>(this.api.buildApiUrl(this.endpoint), {
      userName,
      password,
      ipAddress,
    });
  }
}
