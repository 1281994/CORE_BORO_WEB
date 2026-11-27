import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { CreditEvaluationMacroCriterionItem } from '../Models/pending-requests.types';

@Injectable({
  providedIn: 'root',
})
export class GetQuantitativeVariablesApi {
  private readonly api = inject(ApiService);
  private readonly endpoint = 'CreditEvaluation/quantitative-variables';

  execute(): Observable<CreditEvaluationMacroCriterionItem[]> {
    return this.api.get<CreditEvaluationMacroCriterionItem[]>(this.api.buildApiUrl(this.endpoint));
  }
}
