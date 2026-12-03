import { describe, expect, it } from 'vitest';
import { parseApiError } from './api-error.util';

describe('parseApiError', () => {
  it('parses RFC 7807 ValidationProblemDetails with camelCase field keys', () => {
    const parsed = parseApiError({
      status: 400,
      error: {
        title: 'One or more validation errors occurred.',
        status: 400,
        errors: {
          Name: ['Name is required.'],
          TaxId: ['TaxId must contain alphanumeric characters.']
        }
      }
    });

    expect(parsed.status).toBe(400);
    expect(parsed.fieldErrors['name']).toEqual(['Name is required.']);
    expect(parsed.fieldErrors['taxId']).toEqual(['TaxId must contain alphanumeric characters.']);
  });

  it('parses 422 DomainException ProblemDetails with machine-readable code', () => {
    const parsed = parseApiError({
      status: 422,
      error: {
        title: 'Unprocessable Entity',
        status: 422,
        detail: "Cannot transition partner status from 'Active' back to 'Pending'.",
        code: 'partner.invalid_status_transition'
      }
    });

    expect(parsed.status).toBe(422);
    expect(parsed.code).toBe('partner.invalid_status_transition');
    expect(parsed.message).toContain('Active');
  });

  it('provides clean fallback message for 409 Conflict without body', () => {
    const parsed = parseApiError({ status: 409 });

    expect(parsed.status).toBe(409);
    expect(parsed.message).toContain('Tax ID or Email');
  });
});
