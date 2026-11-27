import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { PicCustomersResponse, PicUpdateCustomerRequest } from '../Models/pic.types';
import { GetAllCustomersApi } from './get-all-customers.api';
import { UpdateCustomerApi } from './update-customer.api';
@Injectable({
  providedIn: 'root',
})
export class PicService {
  private readonly getAllCustomersApi = inject(GetAllCustomersApi);
  private readonly updateCustomerApi = inject(UpdateCustomerApi);

  getAllCustomers(pageNumber: number, pageSize: number, branchName?: string | null): Observable<PicCustomersResponse> {
    return this.getAllCustomersApi.execute(pageNumber, pageSize, branchName);
  }

  updateCustomer(customerId: number, payload: PicUpdateCustomerRequest): Observable<string> {
    return this.updateCustomerApi.execute(customerId, payload);
  }
}
