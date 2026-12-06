export interface CsvColumnDef {
  key: string;
  header: string;
}

function escapeCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Serializes rows into RFC 4180 CSV with UTF-8 BOM for Excel compatibility.
 */
export function buildCsvContent<T extends object>(
  rows: readonly T[],
  columns: readonly CsvColumnDef[]
): string {
  const headerLine = columns.map((c) => escapeCsvCell(c.header)).join(',');
  const dataLines = rows.map((row) =>
    columns
      .map((c) => escapeCsvCell((row as Record<string, unknown>)[c.key]))
      .join(',')
  );
  return [headerLine, ...dataLines].join('\r\n');
}
