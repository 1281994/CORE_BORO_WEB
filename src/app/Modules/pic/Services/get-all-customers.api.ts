import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { map, Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { PicCustomersResponse } from '../Models/pic.types';

@Injectable({
  providedIn: 'root',
})
export class GetAllCustomersApi {
  private readonly http = inject(HttpClient);
  private readonly api = inject(ApiService);
  private readonly endpoint = 'Pic/Get-all-customers';

  execute(pageNumber: number, pageSize: number, branchName?: string | null): Observable<PicCustomersResponse> {
    return this.http
      .get(this.api.buildApiUrl(this.endpoint), {
        params: {
          pageNumber: String(pageNumber),
          pageSize: String(pageSize),
          ...(branchName && branchName.trim().length > 0 ? { branchName: branchName.trim() } : {}),
        },
        responseType: 'text',
      })
      .pipe(map((responseText) => this.toPicCustomersResponse(responseText, pageNumber)));
  }

  private toPicCustomersResponse(responseText: string, pageNumber: number): PicCustomersResponse {
    const normalizedResponse = responseText.trim();

    if (!normalizedResponse || normalizedResponse === 'No customers found.') {
      return {
        items: [],
        totalItems: 0,
        totalPages: 1,
        currentPage: pageNumber,
      };
    }

    try {
      return JSON.parse(normalizedResponse) as PicCustomersResponse;
    } catch {
      return {
        items: [],
        totalItems: 0,
        totalPages: 1,
        currentPage: pageNumber,
      };
    }
  }
}
