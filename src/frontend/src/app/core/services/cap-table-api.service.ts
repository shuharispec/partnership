import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { CapTableSummary } from '../models/cap-table.models';

@Injectable({ providedIn: 'root' })
export class CapTableApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/v1/cap-table';

  getSummary(): Observable<CapTableSummary> {
    return this.http.get<CapTableSummary>(this.baseUrl);
  }
}
