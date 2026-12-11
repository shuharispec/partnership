import { HttpClient, HttpParams, HttpResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  CapTableEvolutionRange,
  CapTableEvolutionResponse,
  CapTableLedgerFilter,
  CapTableSummary,
  PagedCapTableLedgerResponse
} from '../models/cap-table.models';

@Injectable({ providedIn: 'root' })
export class CapTableApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/v1/cap-table';

  getSummary(): Observable<CapTableSummary> {
    return this.http.get<CapTableSummary>(this.baseUrl);
  }

  getEvolution(
    range: CapTableEvolutionRange = '90d',
    from?: string | null,
    to?: string | null
  ): Observable<CapTableEvolutionResponse> {
    let params = new HttpParams().set('range', range);
    if (from) params = params.set('from', from);
    if (to) params = params.set('to', to);

    return this.http.get<CapTableEvolutionResponse>(`${this.baseUrl}/evolution`, { params });
  }

  getLedger(
    filter: CapTableLedgerFilter,
    page = 1,
    pageSize = 20
  ): Observable<PagedCapTableLedgerResponse> {
    let params = this.buildLedgerFilterParams(filter)
      .set('page', String(page))
      .set('pageSize', String(pageSize));

    return this.http.get<PagedCapTableLedgerResponse>(`${this.baseUrl}/ledger`, { params });
  }

  exportLedgerCsv(filter: CapTableLedgerFilter): Observable<HttpResponse<Blob>> {
    const params = this.buildLedgerFilterParams(filter);
    return this.http.get(`${this.baseUrl}/ledger/export`, {
      params,
      responseType: 'blob',
      observe: 'response'
    });
  }

  private buildLedgerFilterParams(filter: CapTableLedgerFilter): HttpParams {
    let params = new HttpParams();
    if (filter.eventType && filter.eventType !== 'All') {
      params = params.set('eventType', filter.eventType);
    }
    if (filter.partnerId) {
      params = params.set('partnerId', filter.partnerId);
    }
    if (filter.from) {
      params = params.set('from', filter.from);
    }
    if (filter.to) {
      params = params.set('to', filter.to);
    }
    const trimmedSearch = filter.search.trim();
    if (trimmedSearch) {
      params = params.set('search', trimmedSearch);
    }
    return params;
  }
}
