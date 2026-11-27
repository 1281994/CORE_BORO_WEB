import { inject, Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiService } from '../../../../core/services/api.service';
import {
  CreditParameters,
  CreditType,
  OperatingExpense
} from '../models/credit-parameters.types';

@Injectable({
  providedIn: 'root',
})
export class GetCreditParametersApi {
  private readonly apiService = inject(ApiService);

  execute(): Observable<CreditParameters> {
    const url = this.apiService.buildApiUrl('Credit/credit-parameters');

    return this.apiService.get<any>(url).pipe(
      map((data) => ({
        creditTypes: (data?.creditTypes || []).map(
          (item: any): CreditType => ({
            creditTypeId: item.creditTypeId,
            typeName: item.typeName,
            description: item.description,
            interestRate: item.interestRate,
            preferentialInterestRate: item.preferentialInterestRate,
            maxAmount: item.maxAmount,
            status: item.status ?? true,
          })
        ),

        operatingExpenses: (data?.operatingExpenses || []).map(
          (item: any): OperatingExpense => ({
            operatingExpenseId: item.operatingExpenseId,
            name: item.name,
            description: item.description,
            amount: item.amount,
          })
        )
      }))
    );
  }
}