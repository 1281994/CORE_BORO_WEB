import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { QuestionItem } from '../Models/pending-requests.types';

@Injectable({
  providedIn: 'root',
})
export class GetQuestionBankApi {
  private readonly http = inject(HttpClient);
  private readonly api = inject(ApiService);
  private readonly endpoint = 'EvaluationQuestion/GetQuestions';

  execute(): Observable<QuestionItem[]> {
    return this.http.get<QuestionItem[]>(this.api.buildApiUrl(this.endpoint));
  }
}

