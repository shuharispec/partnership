import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  AdhesionRequest,
  Campaign,
  CampaignDetail,
  CampaignsSummary,
  SubmitAdhesionRequest,
  UpsertCampaignRequest
} from '../models/campaign.models';

@Injectable({ providedIn: 'root' })
export class CampaignApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/v1/campaigns';

  getCampaigns(search?: string, status?: string): Observable<CampaignsSummary> {
    let params = new HttpParams();
    if (search?.trim()) {
      params = params.set('search', search.trim());
    }
    if (status && status !== 'All') {
      params = params.set('status', status);
    }
    return this.http.get<CampaignsSummary>(this.baseUrl, { params });
  }

  create(payload: UpsertCampaignRequest): Observable<Campaign> {
    return this.http.post<Campaign>(this.baseUrl, payload);
  }

  update(id: string, payload: UpsertCampaignRequest): Observable<Campaign> {
    return this.http.put<Campaign>(`${this.baseUrl}/${id}`, payload);
  }

  publish(id: string): Observable<Campaign> {
    return this.http.post<Campaign>(`${this.baseUrl}/${id}/publish`, {});
  }

  close(id: string): Observable<Campaign> {
    return this.http.post<Campaign>(`${this.baseUrl}/${id}/close`, {});
  }

  getDetail(id: string): Observable<CampaignDetail> {
    return this.http.get<CampaignDetail>(`${this.baseUrl}/${id}`);
  }

  submitAdhesion(id: string, payload: SubmitAdhesionRequest): Observable<AdhesionRequest> {
    return this.http.post<AdhesionRequest>(`${this.baseUrl}/${id}/adhesions`, payload);
  }
}
