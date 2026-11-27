import { inject, Injectable } from "@angular/core";
import { Observable } from "rxjs";
import type { AreaResponse, CreateAreaPayload } from "../Models/areas.types";
import { GetAreasApi } from "./get-all-areas.api";
import { CreateAreaApi } from './create-area.api';
@Injectable({
  providedIn: 'root',
})
export class AreasService {
  private readonly getAreasApi = inject(GetAreasApi);
  private readonly createAreaApi = inject(CreateAreaApi);

  getAreas(): Observable<AreaResponse[]> {
    return this.getAreasApi.execute();
  }

  createArea(payload: CreateAreaPayload): Observable<unknown> {
    return this.createAreaApi.execute(payload);
  }
}