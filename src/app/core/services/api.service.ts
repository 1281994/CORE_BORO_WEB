import { HttpClient, HttpParams, HttpResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

type QueryValue = string | number | boolean;
const envBaseApiUrl = import.meta.env.NG_APP_BASE_API_URL?.trim() ?? '';

@Injectable({
  providedIn: 'root',
})
export class ApiService {
  private readonly http = inject(HttpClient);
  readonly baseApiUrl = envBaseApiUrl || 'http://localhost:5162/api';

  buildApiUrl(path: string): string {
    const normalizedPath = path.startsWith('/') ? path.slice(1) : path;
    return `${this.baseApiUrl}/${normalizedPath}`;
  }

  get<TResponse>(url: string, query?: Record<string, QueryValue>): Observable<TResponse> {
    return this.http.get<TResponse>(url, {
      params: this.buildParams(query),
    });
  }

  post<TResponse, TBody = unknown>(
    url: string,
    body: TBody,
    options?: {
      query?: Record<string, QueryValue>;
      responseType?: 'json' | 'text' | 'blob' | 'arraybuffer';
    }
  ): Observable<TResponse> {
    return this.http.post(url, body, {
      params: this.buildParams(options?.query),
      responseType: (options?.responseType as any) || 'json',
    }) as Observable<TResponse>;
  }

  postWithResponse<TResponse>(
    url: string,
    body: unknown,
    query?: Record<string, QueryValue>
  ): Observable<HttpResponse<TResponse>> {
    return this.http.post<TResponse>(url, body, {
      params: this.buildParams(query),
      observe: 'response',
    });
  }

  put<TResponse, TBody = unknown>(
    url: string,
    body: TBody,
    options?: {
      query?: Record<string, QueryValue>;
      responseType?: 'json' | 'text' | 'blob' | 'arraybuffer';
    }
  ): Observable<TResponse> {
    return this.http.put(url, body, {
      params: this.buildParams(options?.query),
      responseType: (options?.responseType as any) || 'json',
    }) as Observable<TResponse>;
  }

  delete<TResponse>(
    url: string,
    options?: {
      query?: Record<string, QueryValue>;
      responseType?: 'json' | 'text' | 'blob' | 'arraybuffer';
    }
  ): Observable<TResponse> {
    return this.http.delete(url, {
      params: this.buildParams(options?.query),
      responseType: (options?.responseType as any) || 'json',
    }) as Observable<TResponse>;
  }

  private buildParams(query?: Record<string, QueryValue>): HttpParams {
    let params = new HttpParams();

    if (!query) {
      return params;
    }

    for (const [key, value] of Object.entries(query)) {
      params = params.set(key, String(value));
    }

    return params;
  }
}