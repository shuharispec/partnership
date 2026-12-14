import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { AdhesionQueueItem, AdhesionQueueSummary } from '../models/approval.models';

@Injectable({ providedIn: 'root' })
export class ApprovalApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/v1/adhesions';

  getQueue(status?: string, campaignId?: string, search?: string): Observable<AdhesionQueueSummary> {
    let params = new HttpParams();
    if (status && status !== 'All') {
      params = params.set('status', status);
    }
    if (campaignId && campaignId !== 'All') {
      params = params.set('campaignId', campaignId);
    }
    if (search?.trim()) {
      params = params.set('search', search.trim());
    }
    return this.http.get<AdhesionQueueSummary>(this.baseUrl, { params });
  }

  approve(id: string): Observable<AdhesionQueueItem> {
    return this.http.post<AdhesionQueueItem>(`${this.baseUrl}/${id}/approve`, {});
  }

  reject(id: string, reason: string): Observable<AdhesionQueueItem> {
    return this.http.post<AdhesionQueueItem>(`${this.baseUrl}/${id}/reject`, { reason });
  }
}
