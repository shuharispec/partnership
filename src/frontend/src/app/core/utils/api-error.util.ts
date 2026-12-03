import { ParsedApiError, ProblemDetails } from '../models/partner.models';

export function parseApiError(error: unknown): ParsedApiError {
  if (typeof error === 'object' && error !== null && 'status' in error) {
    const httpError = error as { status?: number; error?: unknown; message?: string };
    const status = typeof httpError.status === 'number' ? httpError.status : 0;
    const body = httpError.error as ProblemDetails | undefined;

    if (body && typeof body === 'object') {
      const fieldErrors: Record<string, string[]> = {};
      if (body.errors && typeof body.errors === 'object') {
        for (const [key, messages] of Object.entries(body.errors)) {
          if (Array.isArray(messages) && messages.length > 0) {
            const camelKey = key.length > 0 ? key[0].toLowerCase() + key.slice(1) : key;
            fieldErrors[camelKey] = messages.map(String);
          }
        }
      }

      const message =
        body.detail ||
        body.title ||
        (Object.keys(fieldErrors).length > 0
          ? 'Please review the highlighted validation errors.'
          : defaultStatusMessage(status));

      return {
        status,
        message,
        code: body.code,
        fieldErrors
      };
    }

    return {
      status,
      message: defaultStatusMessage(status),
      fieldErrors: {}
    };
  }

  return {
    status: 0,
    message: 'An unexpected network error occurred.',
    fieldErrors: {}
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
      return 'The requested partner was not found.';
    case 409:
      return 'A partner with the same Tax ID or Email already exists.';
    case 422:
      return 'The requested change violates a domain business rule.';
    default:
      return 'Unable to reach Partnership API. Check if the backend is running.';
  }
}
