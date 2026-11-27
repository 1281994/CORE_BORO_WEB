import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { EvaluationQuestionResponseItem } from '../Models/pending-requests.types';
import { EvaluationQuestionsByVariableResponse } from '../Models/pending-requests.types';

@Injectable({
  providedIn: 'root',
})
export class GetEvaluationQuestionsApi {
  private readonly api = inject(ApiService);
  private readonly endpoint = 'CreditEvaluation/questions-by-variable';

  execute(
    macroCriterionId: number,
    level: number,
  ): Observable<EvaluationQuestionResponseItem[] | EvaluationQuestionsByVariableResponse> {
    return this.api.get<EvaluationQuestionResponseItem[] | EvaluationQuestionsByVariableResponse>(
      this.api.buildApiUrl(this.endpoint),
      {
      macroCriterionId,
      level,
      },
    );
  }
}
