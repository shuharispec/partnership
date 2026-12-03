import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  CreatePartnerRequest,
  PagedResponse,
  Partner,
  PartnerListParams,
  UpdatePartnerRequest
} from '../models/partner.models';
import { buildPartnerQueryRecord } from '../utils/partner-query.util';

@Injectable({ providedIn: 'root' })
export class PartnerApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/v1/partners';

  list(params: PartnerListParams = {}): Observable<PagedResponse<Partner>> {
    const httpParams = new HttpParams({ fromObject: buildPartnerQueryRecord(params) });
    return this.http.get<PagedResponse<Partner>>(this.baseUrl, { params: httpParams });
  }

  getById(id: string): Observable<Partner> {
    return this.http.get<Partner>(`${this.baseUrl}/${id}`);
  }

  create(request: CreatePartnerRequest): Observable<Partner> {
    return this.http.post<Partner>(this.baseUrl, request);
  }

  update(id: string, request: UpdatePartnerRequest): Observable<Partner> {
    return this.http.put<Partner>(`${this.baseUrl}/${id}`, request);
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }
}
