import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { CreateCreditRequestPayload } from '../models/credit-request.type';

@Injectable({
    providedIn: 'root',
})
export class CreateCreditRequestApi {
    private readonly api = inject(ApiService);
    private readonly endpoint = 'Credit/create-credit-request';

    execute(payload: CreateCreditRequestPayload): Observable<unknown> {
        const formData = new FormData();

        formData.append('EmployeeId', payload.employeeId.toString());
        formData.append('CustomerId', payload.customerId.toString());
        formData.append('QualitativeEvaluationId', payload.qualitativeEvaluationId.toString());
        formData.append('CreditTypeId', payload.creditTypeId.toString());
        formData.append('AmountRequested', payload.amountRequested.toString());
        formData.append('CreditPurpose', payload.creditPurpose);
        formData.append('Observations', payload.observations);
        formData.append('MaxFeePayment', payload.maxFeePayment.toString());
        formData.append('DeadLine', payload.deadLine.toString());
        formData.append('PaymentFrequency', payload.paymentFrequency);
        formData.append('QuotaNumber', payload.quotaNumber.toString());
        formData.append('HasPreferentialRate', String(payload.hasPreferentialRate));

        if (payload.operatingExpenseIds && payload.operatingExpenseIds.length > 0) {
            payload.operatingExpenseIds.forEach((expenseId, index) => {
                formData.append(`OperatingExpenseIds[${index}]`, expenseId.toString());
            });
        }

        payload.assetDetails.forEach((item, index) => {
            formData.append(`AssetDetails[${index}].AssetId`, item.assetId.toString());
            formData.append(`AssetDetails[${index}].WarrantyType`, item.warrantyType);
            formData.append(`AssetDetails[${index}].DetailType`, item.detailType);
            formData.append(`AssetDetails[${index}].Description`, item.description);

            if (item.referenceDocument) {
                formData.append(
                    `AssetDetails[${index}].ReferenceDocument`,
                    item.referenceDocument,
                    item.referenceDocument.name
                );
            }
        });

        return this.api.post<unknown>(
            this.api.buildApiUrl(this.endpoint),
            formData
        );
    }
}