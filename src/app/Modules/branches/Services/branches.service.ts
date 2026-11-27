import { Injectable, inject } from "@angular/core";
import { Observable } from "rxjs";
import type { AddBranchPayload, AllBranchesResponse } from "../Models/branches.types";
import { GetAllBranchesApi } from "./get-all-branches.api";
import { AddBranchApi } from './add-branch.api';

@Injectable({
    providedIn: 'root',
})
export class BranchesService {
   private readonly getAllBranchesApi = inject(GetAllBranchesApi);
    private readonly addBranchApi = inject(AddBranchApi);

   getAllBranches(): Observable<AllBranchesResponse> {
        return this.getAllBranchesApi.execute();
   }

   createBranch(payload: AddBranchPayload): Observable<unknown> {
       return this.addBranchApi.execute(payload);
   }
}