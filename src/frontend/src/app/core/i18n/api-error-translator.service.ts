import { inject, Injectable } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';
import { ParsedApiError } from '../models/partner.models';
import { parseApiError } from '../utils/api-error.util';

@Injectable({ providedIn: 'root' })
export class ApiErrorTranslatorService {
  private readonly transloco = inject(TranslocoService);

  parse(error: unknown): ParsedApiError {
    return parseApiError(error, (key) => this.transloco.translate(key));
  }
}
