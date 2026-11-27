import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { CreditMacroCriterionQuestionItem } from '../Models/pending-requests.types';

@Injectable({
  providedIn: 'root',
})
export class GetCreditQuestionsApi {
  private readonly api = inject(ApiService);
  private readonly endpoint = 'CreditEvaluation/questions';

  execute(params: {
    questionnaireId: number;
    macroCriterionId: number;
    referenceSourceId: number;
  }): Observable<CreditMacroCriterionQuestionItem[]> {
    return this.api.get<CreditMacroCriterionQuestionItem[]>(
      this.api.buildApiUrl(this.endpoint),
      params,
    );
  }
}

