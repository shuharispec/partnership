import { describe, expect, it } from 'vitest';
import { applyInputMask } from './masks';

describe('masks', () => {
  it('formats and normalizes CPF', () => {
    expect(applyInputMask('cpf', '12345678901')).toEqual({
      display: '123.456.789-01',
      rawValue: '12345678901'
    });
  });

  it('formats and normalizes CNPJ', () => {
    expect(applyInputMask('cnpj', '12345678000199')).toEqual({
      display: '12.345.678/0001-99',
      rawValue: '12345678000199'
    });
  });

  it('switches taxId between CPF, CNPJ, and alphanumeric IDs', () => {
    expect(applyInputMask('taxId', '12345678901').display).toBe('123.456.789-01');
    expect(applyInputMask('taxId', '12345678000199').display).toBe('12.345.678/0001-99');
    expect(applyInputMask('taxId', 'US-9988')).toEqual({
      display: 'US9988',
      rawValue: 'US9988'
    });
  });

  it('formats and normalizes phone and CEP', () => {
    expect(applyInputMask('phone', '31999887766')).toEqual({
      display: '(31) 99988-7766',
      rawValue: '31999887766'
    });
    expect(applyInputMask('cep', '30140071')).toEqual({
      display: '30140-071',
      rawValue: '30140071'
    });
  });

  it('formats currency and emits numeric rawValue', () => {
    const res = applyInputMask('currency', '123456');
    expect(res.rawValue).toBe(1234.56);
    expect(res.display).toContain('1.234,56');
  });
});
