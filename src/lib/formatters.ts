import type { DisplayUnit } from '../types/filings';

export function formatLakhsAsUnit(
  valueLakhs: number | null | undefined,
  unit: DisplayUnit,
  options?: { signed?: boolean; compact?: boolean }
): string {
  if (valueLakhs === null || valueLakhs === undefined || Number.isNaN(valueLakhs)) {
    return '—';
  }
  const signed = options?.signed ?? false;
  const compact = options?.compact ?? false;
  const sign = valueLakhs < 0 ? '-' : signed && valueLakhs > 0 ? '+' : '';
  const absLakhs = Math.abs(valueLakhs);

  if (unit === 'crores') {
    const cr = absLakhs / 100;
    const digits = cr >= 100 ? 1 : cr >= 10 ? 2 : 2;
    const formatted = cr.toLocaleString('en-IN', {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
    return `${sign}₹${formatted}${compact ? ' Cr' : ' Cr'}`;
  }

  const digits = absLakhs >= 1000 ? 1 : absLakhs >= 100 ? 1 : 2;
  const formatted = absLakhs.toLocaleString('en-IN', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  return `${sign}₹${formatted}${compact ? 'L' : ' L'}`;
}

export function formatInrSmart(amountInr: number | null | undefined): string {
  if (amountInr === null || amountInr === undefined || Number.isNaN(amountInr)) {
    return '—';
  }
  const sign = amountInr < 0 ? '-' : '';
  const abs = Math.abs(amountInr);
  if (abs >= 10_000_000) {
    const cr = abs / 10_000_000;
    return `${sign}₹${cr.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Cr`;
  }
  if (abs >= 100_000) {
    const lakhs = abs / 100_000;
    return `${sign}₹${lakhs.toLocaleString('en-IN', { minimumFractionDigits: lakhs >= 10 ? 1 : 2, maximumFractionDigits: 2 })} L`;
  }
  return `${sign}₹${abs.toLocaleString('en-IN')}`;
}

export function formatOriginalAmount(value: number | undefined, unit: string | undefined): string {
  if (value === undefined || Number.isNaN(value)) return '—';
  const u = (unit ?? '').toLowerCase().trim();
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(value);
  if (u === 'rupees' || u === 'inr' || u === 'rs') {
    return `${sign}₹${abs.toLocaleString('en-IN')}`;
  }
  if (u === 'crores' || u === 'crore') {
    return `${sign}₹${abs.toLocaleString('en-IN', { maximumFractionDigits: 2 })} Cr`;
  }
  if (u === 'lakhs' || u === 'lakh') {
    return `${sign}₹${abs.toLocaleString('en-IN', { maximumFractionDigits: 2 })} L`;
  }
  return `${sign}${abs.toLocaleString('en-IN')} ${unit ?? ''}`.trim();
}

export function formatDateShort(isoDate: string | null | undefined): string {
  if (!isoDate) return 'Unknown date';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  if (!year || !month || !day) return isoDate;
  const d = new Date(Date.UTC(year, month - 1, day));
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatPercent(value: number | null | undefined, signed = false): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  const sign = signed && value > 0 ? '+' : '';
  return `${sign}${value.toFixed(1)}%`;
}
