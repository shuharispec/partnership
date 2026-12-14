import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  LotTransferRequest,
  LotTransferResultDto,
  QuotaLotDto,
  QuotaLotOwnerType,
  QuotaLotStatus,
  TreasuryIntakeRequest,
  TreasuryLotsResponseDto,
  TreasuryWriteOffRequest
} from '../models/treasury.models';

@Injectable({ providedIn: 'root' })
export class TreasuryService {
  private readonly http = inject(HttpClient);

  getLots(
    ownerType?: QuotaLotOwnerType,
    status?: QuotaLotStatus
  ): Observable<TreasuryLotsResponseDto> {
    let params = new HttpParams();
    if (ownerType) {
      params = params.set('ownerType', ownerType);
    }
    if (status) {
      params = params.set('status', status);
    }
    return this.http.get<TreasuryLotsResponseDto>('/api/v1/treasury/lots', { params });
  }

  getLotById(lotId: string): Observable<QuotaLotDto> {
    return this.http.get<QuotaLotDto>(`/api/v1/treasury/lots/${lotId}`);
  }

  registerIntake(payload: TreasuryIntakeRequest): Observable<QuotaLotDto> {
    return this.http.post<QuotaLotDto>('/api/v1/treasury/lots/intake', payload);
  }

  writeOff(lotId: string, payload: TreasuryWriteOffRequest): Observable<QuotaLotDto> {
    return this.http.post<QuotaLotDto>(`/api/v1/treasury/lots/${lotId}/write-off`, payload);
  }

  transfer(lotId: string, payload: LotTransferRequest): Observable<LotTransferResultDto> {
    return this.http.post<LotTransferResultDto>(`/api/v1/treasury/lots/${lotId}/transfer`, payload);
  }
}
