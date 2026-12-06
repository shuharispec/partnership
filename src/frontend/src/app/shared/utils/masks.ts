export type UiInputMask = 'cpf' | 'cnpj' | 'taxId' | 'phone' | 'cep' | 'currency';

function digitsOnly(value: string): string {
  return value.replace(/\D/g, '');
}

export function formatCpf(raw: string): string {
  const d = digitsOnly(raw).slice(0, 11);
  if (d.length <= 3) return d;
  if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`;
  if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`;
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
}

export function formatCnpj(raw: string): string {
  const d = digitsOnly(raw).slice(0, 14);
  if (d.length <= 2) return d;
  if (d.length <= 5) return `${d.slice(0, 2)}.${d.slice(2)}`;
  if (d.length <= 8) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5)}`;
  if (d.length <= 12) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8)}`;
  return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`;
}

export function formatTaxId(raw: string): string {
  const clean = raw.replace(/[^a-zA-Z0-9]/g, '');
  if (/^\d+$/.test(clean)) {
    return clean.length <= 11 ? formatCpf(clean) : formatCnpj(clean);
  }
  return clean.slice(0, 20);
}

export function formatPhone(raw: string): string {
  const d = digitsOnly(raw).slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : '';
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

export function formatCep(raw: string): string {
  const d = digitsOnly(raw).slice(0, 8);
  if (d.length <= 5) return d;
  return `${d.slice(0, 5)}-${d.slice(5)}`;
}

export function formatCurrencyBr(raw: string | number): string {
  const cents =
    typeof raw === 'number'
      ? Math.round(raw * 100)
      : Number(digitsOnly(raw) || '0');
  const value = cents / 100;
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  }).format(value);
}

export function applyInputMask(
  mask: UiInputMask,
  raw: string | number | null | undefined
): { display: string; rawValue: string | number } {
  if (raw === null || raw === undefined || raw === '') {
    return { display: '', rawValue: mask === 'currency' ? 0 : '' };
  }

  const str = String(raw);
  switch (mask) {
    case 'cpf': {
      const normalized = digitsOnly(str).slice(0, 11);
      return { display: formatCpf(normalized), rawValue: normalized };
    }
    case 'cnpj': {
      const normalized = digitsOnly(str).slice(0, 14);
      return { display: formatCnpj(normalized), rawValue: normalized };
    }
    case 'taxId': {
      const clean = str.replace(/[^a-zA-Z0-9]/g, '').slice(0, 20);
      return { display: formatTaxId(clean), rawValue: clean };
    }
    case 'phone': {
      const normalized = digitsOnly(str).slice(0, 11);
      return { display: formatPhone(normalized), rawValue: normalized };
    }
    case 'cep': {
      const normalized = digitsOnly(str).slice(0, 8);
      return { display: formatCep(normalized), rawValue: normalized };
    }
    case 'currency': {
      const cents =
        typeof raw === 'number'
          ? Math.round(raw * 100)
          : Number(digitsOnly(str) || '0');
      const numeric = Number((cents / 100).toFixed(2));
      return { display: formatCurrencyBr(numeric), rawValue: numeric };
    }
  }
}
