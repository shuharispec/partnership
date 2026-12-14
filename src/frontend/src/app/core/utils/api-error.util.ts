import { ParsedApiError, ProblemDetails } from '../models/partner.models';

export type ErrorTranslateFn = (key: string) => string;

function translateOrNull(translate: ErrorTranslateFn | undefined, key: string): string | null {
  if (!translate) {
    return null;
  }
  const translated = translate(key);
  return translated && translated !== key ? translated : null;
}

export function parseApiError(error: unknown, translate?: ErrorTranslateFn): ParsedApiError {
  if (typeof error === 'object' && error !== null && 'status' in error) {
    const httpError = error as { status?: number; error?: unknown; message?: string };
    const status = typeof httpError.status === 'number' ? httpError.status : 0;
    const body = httpError.error as ProblemDetails | undefined;

    if (body && typeof body === 'object') {
      const fieldErrorCodes: Record<string, string[]> = {};
      if (body.errorCodes && typeof body.errorCodes === 'object') {
        for (const [key, codes] of Object.entries(body.errorCodes)) {
          if (Array.isArray(codes) && codes.length > 0) {
            const camelKey = key.length > 0 ? key[0].toLowerCase() + key.slice(1) : key;
            fieldErrorCodes[camelKey] = codes.map(String);
          }
        }
      }

      const fieldErrors: Record<string, string[]> = {};
      if (translate && Object.keys(fieldErrorCodes).length > 0) {
        for (const [field, codes] of Object.entries(fieldErrorCodes)) {
          const translated = codes.map(
            (c) =>
              translateOrNull(translate, `errors.validation.${c}`) ??
              translateOrNull(translate, `errors.${c}`) ??
              translateOrNull(translate, 'errors.http.400') ??
              'Invalid value.'
          );
          fieldErrors[field] = translated;
        }
      } else if (body.errors && typeof body.errors === 'object') {
        for (const [key, messages] of Object.entries(body.errors)) {
          if (Array.isArray(messages) && messages.length > 0) {
            const camelKey = key.length > 0 ? key[0].toLowerCase() + key.slice(1) : key;
            fieldErrors[camelKey] = translate
              ? [translateOrNull(translate, 'errors.http.400') ?? 'Invalid value.']
              : messages.map(String);
          }
        }
      }

      const hasFieldErrors = Object.keys(fieldErrors).length > 0;
      let message: string;
      if (translate) {
        const byCode = body.code ? translateOrNull(translate, `errors.${body.code}`) : null;
        if (byCode) {
          message = byCode;
        } else if (hasFieldErrors) {
          message =
            translateOrNull(translate, 'errors.http.validation') ??
            translateOrNull(translate, 'errors.http.400') ??
            defaultStatusMessage(status);
        } else {
          message =
            translateOrNull(translate, `errors.http.${status}`) ??
            translateOrNull(translate, 'errors.http.default') ??
            defaultStatusMessage(status);
        }
      } else {
        message =
          body.detail ||
          body.title ||
          (hasFieldErrors
            ? 'Please review the highlighted validation errors.'
            : defaultStatusMessage(status));
      }

      return {
        status,
        message,
        code: body.code,
        fieldErrors,
        fieldErrorCodes
      };
    }

    return {
      status,
      message:
        translateOrNull(translate, `errors.http.${status}`) ??
        translateOrNull(translate, 'errors.http.default') ??
        defaultStatusMessage(status),
      fieldErrors: {},
      fieldErrorCodes: {}
    };
  }

  return {
    status: 0,
    message:
      translateOrNull(translate, 'errors.http.network') ??
      'An unexpected network error occurred.',
    fieldErrors: {},
    fieldErrorCodes: {}
  };
}

function defaultStatusMessage(status: number): string {
  switch (status) {
    case 400:
      return 'The request contains invalid data.';
    case 401:
      return 'Authentication is required to perform this action.';
    case 403:
      return 'You do not have permission to perform this action.';
    case 404:
      return 'The requested resource was not found.';
    case 409:
      return 'A partner with the same Tax ID or Email already exists.';
    case 422:
      return 'The requested change violates a domain business rule.';
    case 429:
      return 'Too many requests. Please wait a moment and try again.';
    default:
      return 'Unable to reach Partnership API. Check if the backend is running.';
  }
}
