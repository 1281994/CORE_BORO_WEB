import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { PaymentAgreementListItem } from '../models/credit-request.type';

@Injectable({
  providedIn: 'root',
})
export class GetPaymentAgreementsApi {
  private readonly api = inject(ApiService);
  private readonly endpoint = 'DebtRecovery/payment-agreements';

  execute(applicationId: number): Observable<PaymentAgreementListItem[]> {
    return this.api.get<PaymentAgreementListItem[]>(this.api.buildApiUrl(`${this.endpoint}/${applicationId}`));
  }
}