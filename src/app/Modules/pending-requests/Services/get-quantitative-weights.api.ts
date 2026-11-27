import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { CreditEvaluationQuantitativeWeightItem } from '../Models/pending-requests.types';

@Injectable({
  providedIn: 'root',
})
export class GetQuantitativeWeightsApi {
  private readonly api = inject(ApiService);
  private readonly endpoint = 'CreditEvaluation/quantitative-weights';

  execute(amount: number): Observable<CreditEvaluationQuantitativeWeightItem[]> {
    return this.api.get<CreditEvaluationQuantitativeWeightItem[]>(
      this.api.buildApiUrl(this.endpoint),
      { amount },
    );
  }
}

