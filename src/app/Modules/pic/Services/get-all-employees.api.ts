import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { Employee } from '../Models/employee.type';

@Injectable({
    providedIn: 'root',
})
export class GetAllEmployeesApi {
    private readonly http = inject(HttpClient);
    private readonly api = inject(ApiService);
    private readonly endpoint = 'Employee/Get-Employees';

    execute(): Observable<Employee[]> {
        return this.http.get<Employee[]>(
            this.api.buildApiUrl(this.endpoint)
        );
    }
}