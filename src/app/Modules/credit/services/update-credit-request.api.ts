import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { UpdateCreditRequestPayload } from '../models/credit-request.type';

@Injectable({
    providedIn: 'root',
})
export class UpdateCreditRequestApi {
    private readonly api = inject(ApiService);
    private readonly endpoint = 'Credit/update-credit-request';

    execute(payload: UpdateCreditRequestPayload): Observable<unknown> {
        const formData = new FormData();

        // Datos básicos de la solicitud
        formData.append('ApplicationId', payload.applicationId.toString());
        formData.append('EmployeeId', payload.employeeId.toString());
        formData.append('CreditTypeId', payload.creditTypeId.toString());
        formData.append('AmountRequested', payload.amountRequested.toString());
        formData.append('CreditPurpose', payload.creditPurpose);
        formData.append('Observations', payload.observations || '');
        formData.append('MaxFeePayment', payload.maxFeePayment.toString());
        formData.append('DeadLine', payload.deadLine.toString());
        formData.append('PaymentFrequency', payload.paymentFrequency);
        formData.append('QuotaNumber', payload.quotaNumber.toString());
        formData.append('HasPreferentialRate', String(payload.hasPreferentialRate));

        // Gastos operativos
        if (payload.operatingExpenseIds && payload.operatingExpenseIds.length > 0) {
            payload.operatingExpenseIds.forEach((expenseId, index) => {
                formData.append(`OperatingExpenseIds[${index}]`, expenseId.toString());
            });
        }

        // IDs de garantías a remover
        if (payload.removeWarrantyIds && payload.removeWarrantyIds.length > 0) {
            payload.removeWarrantyIds.forEach((warrantyId, index) => {
                formData.append(`RemoveWarrantyIds[${index}]`, warrantyId.toString());
            });
        }

        // Nuevos detalles de garantías
        if (payload.newAssetDetails && payload.newAssetDetails.length > 0) {
            payload.newAssetDetails.forEach((item, index) => {
                formData.append(`NewAssetDetails[${index}].AssetId`, item.assetId.toString());
                formData.append(`NewAssetDetails[${index}].WarrantyType`, item.warrantyType);
                formData.append(`NewAssetDetails[${index}].DetailType`, item.detailType);
                formData.append(`NewAssetDetails[${index}].Description`, item.description);

                if (item.referenceDocument) {
                    formData.append(
                        `NewAssetDetails[${index}].ReferenceDocument`,
                        item.referenceDocument,
                        item.referenceDocument.name
                    );
                }
            });
        }

        return this.api.put<unknown>(
            this.api.buildApiUrl(this.endpoint),
            formData
        );
    }
}