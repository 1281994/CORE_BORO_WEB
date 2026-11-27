import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { ApiResponse, LoginSuccessData } from '../Models/auth.types';

@Injectable({
    providedIn: 'root',
})
export class RefreshTokenApi {
    private readonly api = inject(ApiService);
    private readonly endpoint = 'Auth/Refresh';

    execute(userName: string, refreshToken: string): Observable<ApiResponse<LoginSuccessData>> {
        return this.api.post<ApiResponse<LoginSuccessData>>(this.api.buildApiUrl(this.endpoint), {
            userName,
            refreshToken,
        });
    }
}