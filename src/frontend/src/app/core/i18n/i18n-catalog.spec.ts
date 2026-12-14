import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseApiError } from '../utils/api-error.util';

const FRONTEND_ROOT = resolve(__dirname, '../../../..');
const I18N_DIR = join(FRONTEND_ROOT, 'public', 'i18n');
const APP_DIR = join(FRONTEND_ROOT, 'src', 'app');

function flattenKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const full = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...flattenKeys(v as Record<string, unknown>, full));
    } else {
      keys.push(full);
    }
  }
  return keys.sort();
}

function collectScopeDirs(dir: string): string[] {
  const dirs = [dir];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      dirs.push(...collectScopeDirs(full));
    }
  }
  return dirs;
}

function collectTsFiles(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      files.push(...collectTsFiles(full));
    } else if (entry.endsWith('.ts') && !entry.endsWith('.spec.ts')) {
      files.push(full);
    }
  }
  return files;
}

describe('i18n catalog parity and formatting guardrails', () => {
  it('maintains 100% key parity between pt-BR and en across global and all feature scopes', () => {
    const scopeDirs = collectScopeDirs(I18N_DIR);
    expect(scopeDirs.length).toBeGreaterThanOrEqual(8);

    for (const dir of scopeDirs) {
      const pt = JSON.parse(readFileSync(join(dir, 'pt-BR.json'), 'utf-8')) as Record<string, unknown>;
      const en = JSON.parse(readFileSync(join(dir, 'en.json'), 'utf-8')) as Record<string, unknown>;
      const ptKeys = flattenKeys(pt);
      const enKeys = flattenKeys(en);
      expect(ptKeys, `Key mismatch in ${relative(I18N_DIR, dir) || 'global'}`).toEqual(enKeys);
    }
  });

  it('bans hardcoded en-US / pt-BR locale formatting calls in src/app components', () => {
    const allowedRelPaths = new Set([
      'core/i18n/language.service.ts',
      'shared/utils/masks.ts'
    ]);
    const forbidden = /(toLocaleString|Intl\.(NumberFormat|DateTimeFormat))\s*\(\s*['"](en-US|pt-BR)['"]/;
    const violations: string[] = [];

    for (const file of collectTsFiles(APP_DIR)) {
      const rel = relative(APP_DIR, file).replace(/\\/g, '/');
      if (allowedRelPaths.has(rel)) {
        continue;
      }
      const content = readFileSync(file, 'utf-8');
      if (forbidden.test(content)) {
        violations.push(rel);
      }
    }

    expect(violations).toEqual([]);
  });

  it('verifies every static transloco key referenced in src/app exists in both pt-BR and en catalogs', () => {
    const scopeAliases: Record<string, string> = {
      'design-system': 'designSystem'
    };

    const loadAllKeys = (lang: 'pt-BR' | 'en'): Set<string> => {
      const all = new Set<string>();
      for (const dir of collectScopeDirs(I18N_DIR)) {
        const rel = relative(I18N_DIR, dir).replace(/\\/g, '/');
        const prefix = rel ? (scopeAliases[rel] ?? rel) : '';
        const json = JSON.parse(readFileSync(join(dir, `${lang}.json`), 'utf-8')) as Record<string, unknown>;
        for (const k of flattenKeys(json, prefix)) {
          all.add(k);
        }
      }
      return all;
    };

    const ptAll = loadAllKeys('pt-BR');
    const enAll = loadAllKeys('en');

    const keyPatterns = [
      /'([a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)+)'\s*\|\s*transloco/g,
      /transloco\.translate\(\s*'([a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)+)'/g
    ];

    const missingPt: string[] = [];
    const missingEn: string[] = [];

    for (const file of collectTsFiles(APP_DIR)) {
      const rel = relative(APP_DIR, file).replace(/\\/g, '/');
      const content = readFileSync(file, 'utf-8');
      for (const pat of keyPatterns) {
        pat.lastIndex = 0;
        let m: RegExpExecArray | null;
        while ((m = pat.exec(content)) !== null) {
          const key = m[1];
          if (!ptAll.has(key)) missingPt.push(`${rel}: ${key}`);
          if (!enAll.has(key)) missingEn.push(`${rel}: ${key}`);
        }
      }
    }

    expect(missingPt, 'Keys missing in pt-BR catalogs').toEqual([]);
    expect(missingEn, 'Keys missing in en catalogs').toEqual([]);
  });

  it('translates backend domain code and additive errorCodes without leaking English detail', () => {
    const dict: Record<string, string> = {
      'errors.campaign.insufficient_quotas': 'Saldo de cotas insuficiente na campanha.',
      'errors.validation.treasury.total_quotas_invalid': 'O total de cotas deve ser maior que zero.',
      'errors.http.validation': 'Revise os erros de validação destacados.'
    };
    const translate = (k: string) => dict[k] ?? k;

    const domainErr = parseApiError(
      {
        status: 422,
        error: {
          code: 'campaign.insufficient_quotas',
          detail: 'Raw English backend detail that must not leak'
        }
      },
      translate
    );
    expect(domainErr.message).toBe('Saldo de cotas insuficiente na campanha.');

    const validationErr = parseApiError(
      {
        status: 400,
        error: {
          title: 'One or more validation errors occurred.',
          errors: { totalQuotas: ['Total quotas must be greater than zero.'] },
          errorCodes: { totalQuotas: ['treasury.total_quotas_invalid'] }
        }
      },
      translate
    );
    expect(validationErr.message).toBe('Revise os erros de validação destacados.');
    expect(validationErr.fieldErrors['totalQuotas']).toEqual(['O total de cotas deve ser maior que zero.']);
  });
});
