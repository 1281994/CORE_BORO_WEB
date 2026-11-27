import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { CreditMacroCriterionAnswerItem } from '../Models/pending-requests.types';

@Injectable({
  providedIn: 'root',
})
export class GetCreditAnswersApi {
  private readonly api = inject(ApiService);
  private readonly endpoint = 'CreditEvaluation/answers';

  /** Backend espera el id de la pregunta como `questionId` (macroCriterionQuestionId de la fila). */
  execute(questionId: number): Observable<CreditMacroCriterionAnswerItem[]> {
    return this.api.get<CreditMacroCriterionAnswerItem[]>(
      this.api.buildApiUrl(this.endpoint),
      { questionId },
    );
  }
}

