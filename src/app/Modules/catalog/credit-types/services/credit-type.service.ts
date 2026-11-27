import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { CreateCreditTypeApi } from './create-credit-type.api';
import { GetCreditTypesApi } from './get-credit-types.api';
import { UpdateCreditTypeApi } from './update-credit-type.api';
import { CreateCreditTypePayload, CreditTypeItem } from '../models/credit-type.types';

@Injectable({
    providedIn: 'root',
})
export class CreditTypeService {
    private readonly createCreditTypeApi = inject(CreateCreditTypeApi);
    private readonly getCreditTypesApi = inject(GetCreditTypesApi);
    private readonly updateCreditTypeApi = inject(UpdateCreditTypeApi);

    getCreditTypes(includeInactive: boolean = false, searchTerm?: string): Observable<CreditTypeItem[]> {
        return this.getCreditTypesApi.execute(includeInactive, searchTerm);
    }

    createCreditType(payload: CreateCreditTypePayload): Observable<unknown> {
        return this.createCreditTypeApi.execute(payload);
    }

    updateCreditType(id: number, payload: CreateCreditTypePayload): Observable<unknown> {
        return this.updateCreditTypeApi.execute(id, payload);
    }
}