import type { AnalysisError } from "../types/filings";
import type {
  AnalysisResult,
  DataAnomaly,
  DirectorRecord,
  FilingCategory,
  FinancialYearPoint,
  LoanSummary,
  ProcessedFiling,
  RawCompanyDataset,
  RawFiling,
  StoryBullet,
  TimelineItem,
} from '../types/filings';
import { formatDateShort, formatInrSmart, formatLakhsAsUnit } from './formatters';

interface ParsedDate {
  iso: string | null;
  timestamp: number | null;
  wasNonIso: boolean;
  isValid: boolean;
}

export function parseFlexibleDate(raw: unknown): ParsedDate {
  if (typeof raw !== 'string' || !raw.trim()) {
    return { iso: null, timestamp: null, wasNonIso: false, isValid: false };
  }
  const s = raw.trim();

  // YYYY-MM-DD (canonical ISO)
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]);
    const d = Number(isoMatch[3]);
    return validateDateParts(y, m, d, false);
  }

  // DD/MM/YYYY or DD-MM-YYYY
  const dmyMatch = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(s);
  if (dmyMatch) {
    const d = Number(dmyMatch[1]);
    const m = Number(dmyMatch[2]);
    const y = Number(dmyMatch[3]);
    return validateDateParts(y, m, d, true);
  }

  // YYYY/MM/DD
  const ymdSlash = /^(\d{4})\/(\d{1,2})\/(\d{1,2})$/.exec(s);
  if (ymdSlash) {
    const y = Number(ymdSlash[1]);
    const m = Number(ymdSlash[2]);
    const d = Number(ymdSlash[3]);
    return validateDateParts(y, m, d, true);
  }

  return { iso: null, timestamp: null, wasNonIso: true, isValid: false };
}

function validateDateParts(y: number, m: number, d: number, wasNonIso: boolean): ParsedDate {
  if (m < 1 || m > 12 || d < 1 || d > 31 || y < 1900 || y > 2100) {
    return { iso: null, timestamp: null, wasNonIso, isValid: false };
  }
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) {
    return { iso: null, timestamp: null, wasNonIso, isValid: false };
  }
  const iso = `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  return { iso, timestamp: dt.getTime(), wasNonIso, isValid: true };
}

export function normalizeToLakhs(value: unknown, unit: unknown): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined;
  const u = typeof unit === 'string' ? unit.toLowerCase().trim() : '';
  if (u === 'rupees' || u === 'inr' || u === 'rs' || u === 'rs.') return value / 100_000;
  if (u === 'thousands' || u === 'thousand') return value / 100;
  if (u === 'crores' || u === 'crore' || u === 'cr') return value * 100;
  return ['lakhs','lakh','lac','lacs'].includes(u) ? value : undefined;
}

export function parseFinancialYearStart(fy: string | null | undefined): number | null {
  if (!fy || typeof fy !== 'string') return null;
  const m = /^(\d{4})-(\d{2,4})$/.exec(fy.trim());
  if (!m) return null;
  const start = Number(m[1]);
  return (m[2] === String(start+1) || m[2] === String(start+1).slice(-2)) ? start : null;
}

export function formatFyFromStartYear(startYear: number): string {
  const nextTwo = String((startYear + 1) % 100).padStart(2, '0');
  return `${startYear}-${nextTwo}`;
}

function classifyForm(form: string): FilingCategory {
  const f = form.toLowerCase();
  if (f.includes('incorporation')) return 'incorporation';
  if (f.includes('account')) return 'financial';
  if (f.includes('annual return') || f.includes('director')) return 'governance';
  if (f.includes('share') || f.includes('loan') || f.includes('charge') || f.includes('allotment')) {
    return 'capital_debt';
  }
  return 'other';
}

function buildFilingCopy(raw: RawFiling, revenueLakhs?: number, profitLakhs?: number): { headline: string; detailLine: string } {
  const form = (raw.form ?? 'Filing').trim();
  const fl = form.toLowerCase();

  if (fl.includes('incorporation')) {
    const dirs = Array.isArray(raw.directors) ? raw.directors.join(' & ') : 'Founders';
    const cap = typeof raw.capital_inr === 'number' ? formatInrSmart(raw.capital_inr) : 'undisclosed capital';
    return {
      headline: `Company incorporated with ${cap} initial capital`,
      detailLine: `Founding directors: ${dirs}`,
    };
  }

  if (fl.includes('account')) {
    const fy = raw.financial_year ? `FY ${raw.financial_year}` : 'Financial statement';
    const revStr = revenueLakhs !== undefined ? formatLakhsAsUnit(revenueLakhs, 'lakhs') : 'N/A';
    const profStr = profitLakhs !== undefined ? formatLakhsAsUnit(profitLakhs, 'lakhs', { signed: true }) : 'N/A';
    const revisedPrefix = raw.note ? `(${raw.note}) ` : '';
    return {
      headline: `${revisedPrefix}${fy} Accounts — Revenue ${revStr}, Profit ${profStr}`,
      detailLine: `Reported in ${raw.unit ?? 'default unit'} · ${profitLakhs !== undefined && profitLakhs < 0 ? 'Net loss year' : 'Profitable year'}`,
    };
  }

  if (fl.includes('annual return')) {
    const fy = raw.financial_year ? `FY ${raw.financial_year}` : 'Annual';
    const sh = typeof raw.shareholders === 'number' ? `${raw.shareholders} shareholder${raw.shareholders === 1 ? '' : 's'}` : 'shareholding updated';
    return {
      headline: `${fy} Annual Return filed (${sh})`,
      detailLine: 'Statutory governance and shareholding confirmation',
    };
  }

  if (fl.includes('share allotment')) {
    const raised = typeof raw.raised_inr === 'number' ? formatInrSmart(raw.raised_inr) : 'equity capital';
    const shares = typeof raw.shares === 'number' ? raw.shares.toLocaleString('en-IN') : '?';
    const pps =
      typeof raw.raised_inr === 'number' && typeof raw.shares === 'number' && raw.shares > 0
        ? ` at ₹${Math.round(raw.raised_inr / raw.shares).toLocaleString('en-IN')}/share`
        : '';
    return {
      headline: `Raised ${raised} via share allotment`,
      detailLine: `${shares} shares allotted${pps}`,
    };
  }

  if (fl.includes('loan registered')) {
    const amt = typeof raw.amount_inr === 'number' ? formatInrSmart(raw.amount_inr) : 'debt facility';
    const lender = raw.lender ?? 'Lender';
    return {
      headline: `Registered ${amt} loan from ${lender}`,
      detailLine: 'Charge created on company records',
    };
  }

  if (fl.includes('loan repaid')) {
    const amt = typeof raw.amount_inr === 'number' ? formatInrSmart(raw.amount_inr) : 'debt facility';
    const lender = raw.lender ?? 'Lender';
    return {
      headline: `Repaid ${amt} loan to ${lender}`,
      detailLine: 'Satisfaction of charge filed',
    };
  }

  if (fl.includes('director left')) {
    return {
      headline: `${raw.name ?? 'Director'} stepped down from the board`,
      detailLine: 'Cessation of directorship filed',
    };
  }

  if (fl.includes('director joined')) {
    return {
      headline: `${raw.name ?? 'Director'} joined the board`,
      detailLine: 'Appointment of new director filed',
    };
  }

  return {
    headline: form,
    detailLine: raw.note ?? 'Corporate regulatory filing',
  };
}

export function parseAndAnalyzeJson(rawText: string): AnalysisResult {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return {
      ok: false,
      errorType: 'SYNTAX_ERROR',
      title: 'Empty JSON input',
      message: 'Nothing was provided to analyze. Paste a valid company filings JSON object or choose a sample dataset.',
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to parse JSON';
    return {
      ok: false,
      errorType: 'SYNTAX_ERROR',
      title: 'Invalid JSON syntax',
      message: 'The input could not be parsed as valid JSON. Check for trailing commas, missing quotes, or truncated brackets.',
      details: msg,
    };
  }

  return analyzeCompanyDataset(parsed);
}

export function analyzeCompanyDataset(input: unknown): AnalysisResult {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return {
      ok: false,
      errorType: 'SCHEMA_ERROR',
      title: 'Unexpected JSON structure',
      message: 'Expected a top-level JSON object with a "company" name and a "filings" array.',
      details: `Received ${Array.isArray(input) ? 'an array' : typeof input} instead of an object.`,
    };
  }

  const obj = input as Record<string, unknown>;
  if (!Array.isArray(obj.filings)) {
    return {
      ok: false,
      errorType: 'SCHEMA_ERROR',
      title: 'Missing "filings" array',
      message: 'The JSON object must include a "filings" field containing an array of filing records.',
      details: obj.filings === undefined ? 'Field "filings" is undefined.' : `Field "filings" has type ${typeof obj.filings}.`,
    };
  }

  const dataset: RawCompanyDataset = {
    company: typeof obj.company === 'string' && obj.company.trim() ? obj.company.trim() : 'Unnamed Entity',
    note: typeof obj.note === 'string' ? obj.note.trim() : undefined,
    filings: obj.filings as RawFiling[],
  };

  if (dataset.filings.length === 0) {
    return {
      ok: true,
      isEmpty: true,
      companyName: dataset.company ?? 'Unnamed Entity',
      datasetNote: dataset.note,
      rawFilingCount: 0,
      cleanFilingCount: 0,
      incorporationDate: null,
      initialCapitalInr: null,
      totalEquityRaisedInr: 0,
      equityRoundsCount: 0,
      latestShareholders: null,
      initialShareholders: null,
      directors: [],
      loans: [],
      filings: [],
      timeline: [],
      financialSeries: [],
      missingFinancialYears: [],
      anomalies: [],
      hasSuspectedUnitError: false,
      latestFinancial: null,
      earliestFinancial: null,
      profitableYearsCount: 0,
      lossYearsCount: 0,
      revenueCagrPct: null,
      storyHeadline: 'No filings available for this company yet.',
      storyBullets: [],
    };
  }

  for (const [index, row] of dataset.filings.entries()) {
    const invalid = (message: string): AnalysisError => ({
      ok:false, errorType:'SCHEMA_ERROR', title:'Check filing '+(index+1), message,
      details:'Row '+(index+1)+' of '+dataset.filings.length+'. Edit the source and try again.'
    });
    if (!row || typeof row !== 'object' || typeof row.form !== 'string' || !row.form.trim() ||
        typeof row.id !== 'string' || !row.id.trim()) return invalid('Each record needs a filing ID and form name.');
    for (const key of ['name','lender','note','filed','financial_year','unit']) {
      if (row[key]!=null && typeof row[key] !== 'string') return invalid(key+' must be text.');
    }
    if (row.directors != null && (!Array.isArray(row.directors) || row.directors.some(d=>typeof d!=='string'))) return invalid('Directors must be a list of names.');
    for (const key of ['capital_inr','raised_inr','amount_inr','shareholders','shares','revenue','profit']) {
      if (row[key]!=null && !Number.isFinite(row[key])) return invalid(key+' must be a finite number.');
    }
    if (/account/i.test(row.form)) {
      if (parseFinancialYearStart(row.financial_year)==null) return invalid('Expected consecutive years such as 2023-24.');
      if (normalizeToLakhs(1,row.unit)===undefined) return invalid('Specify rupees, thousands, lakhs or crores for accounts.');
    }
  }

  const anomalies: DataAnomaly[] = [];
  let anomalySeq = 1;
  const pushAnomaly = (a: Omit<DataAnomaly, 'id'>): string => {
    const id = `A${anomalySeq++}`;
    anomalies.push({ id, ...a });
    return id;
  };

  // Step 1: Parse raw records & catch malformed records / date format issues
  const parsedList: ProcessedFiling[] = [];
  const nonIsoEntries: Array<{ id: string; raw: string; iso: string }> = [];
  const invalidDateIds: string[] = [];
  let malformedCount = 0;

  dataset.filings.forEach((raw, idx) => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      malformedCount += 1;
      return;
    }

    const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : `ROW-${idx + 1}`;
    const form = typeof raw.form === 'string' && raw.form.trim() ? raw.form.trim() : 'Unknown Filing';
    const rawFiled = typeof raw.filed === 'string' ? raw.filed.trim() : '';
    const parsedDate = parseFlexibleDate(rawFiled);

    if (parsedDate.isValid && parsedDate.wasNonIso && parsedDate.iso) {
      nonIsoEntries.push({ id, raw: rawFiled, iso: parsedDate.iso });
    } else if (!parsedDate.isValid) {
      invalidDateIds.push(id);
    }

    const isAccounts = form.toLowerCase().includes('account');
    const revenueLakhs = isAccounts ? normalizeToLakhs(raw.revenue, raw.unit) : undefined;
    const profitLakhs = isAccounts ? normalizeToLakhs(raw.profit, raw.unit) : undefined;
    const copy = buildFilingCopy(raw, revenueLakhs, profitLakhs);

    parsedList.push({
      uid: `${id}-${idx}`,
      id,
      form,
      category: classifyForm(form),
      rawFiled,
      isoDate: parsedDate.iso,
      timestamp: parsedDate.timestamp,
      dateWasNonIso: parsedDate.wasNonIso,
      financialYear: raw.financial_year && parseFinancialYearStart(raw.financial_year) !== null ? formatFyFromStartYear(parseFinancialYearStart(raw.financial_year)!) : typeof raw.financial_year === 'string' && raw.financial_year.trim() ? raw.financial_year.trim() : null,
      originalIndex: idx,
      raw,
      mergedRawEntries: [raw],
      isDuplicateMerged: false,
      isSuperseded: false,
      isRevised: typeof raw.note === 'string' && /revis|restat|amend/i.test(raw.note),
      originalUnit: typeof raw.unit === 'string' ? raw.unit.trim() : undefined,
      revenueLakhs,
      profitLakhs,
      anomalyIds: [],
      headline: copy.headline,
      detailLine: copy.detailLine,
    });
  });

  if (malformedCount > 0) {
    pushAnomaly({
      category: 'MALFORMED_RECORD',
      severity: 'warning',
      title: `Skipped ${malformedCount} malformed record${malformedCount > 1 ? 's' : ''}`,
      whatWeFound: `${malformedCount} item${malformedCount > 1 ? 's' : ''} inside the filings array were not valid objects.`,
      howWeHandled: 'Safely ignored non-object entries so the remaining filings could still be audited and rendered.',
      affectedFilingIds: [],
    });
  }

  if (invalidDateIds.length > 0) {
    pushAnomaly({
      category: 'INVALID_DATE',
      severity: 'warning',
      title: `Unparseable filing date on ${invalidDateIds.length} record${invalidDateIds.length > 1 ? 's' : ''}`,
      whatWeFound: `Filing${invalidDateIds.length > 1 ? 's' : ''} ${invalidDateIds.join(', ')} had missing or invalid dates.`,
      howWeHandled: 'Preserved the records in the audit view and grouped them separately at the end of the timeline.',
      affectedFilingIds: invalidDateIds,
    });
  }

  // Step 2: Deduplicate identical filings (e.g., S1081 appearing twice with DD/MM/YYYY vs YYYY-MM-DD)
  const deduped: ProcessedFiling[] = [];
  const byId = new Map<string, ProcessedFiling[]>();

  for (const item of parsedList) {
    const existing = byId.get(item.id);
    if (!existing) {
      byId.set(item.id, [item]);
      deduped.push(item);
      continue;
    }

    const match = existing.find(
      (e) =>
        e.form.toLowerCase() === item.form.toLowerCase() &&
        e.financialYear === item.financialYear &&
        e.isoDate === item.isoDate &&
        e.revenueLakhs === item.revenueLakhs &&
        e.profitLakhs === item.profitLakhs
    );

    if (match) {
      match.mergedRawEntries.push(item.raw);
      match.isDuplicateMerged = true;
      // Prefer canonical ISO raw record as primary if the first was non-ISO
      if (match.dateWasNonIso && !item.dateWasNonIso) {
        match.rawFiled = `${item.rawFiled} (dup: ${match.rawFiled})`;
      }
      const dateDiffText =
        match.mergedRawEntries.some((r) => r.filed !== item.raw.filed)
          ? ` with different date formats (${match.mergedRawEntries.map((r) => `"${r.filed}"`).join(' vs ')})`
          : '';
      const aid = pushAnomaly({
        category: 'DUPLICATE_FILING',
        severity: 'cleaned',
        title: `Duplicate filing ${item.id} merged${dateDiffText ? ' & date format normalized' : ''}`,
        whatWeFound: `Filing ${item.id} (${item.form}${item.financialYear ? ` for FY ${item.financialYear}` : ''}) appeared ${match.mergedRawEntries.length} times with identical figures${dateDiffText}.`,
        howWeHandled: 'Parsed both date formats into canonical YYYY-MM-DD and merged the duplicate into a single record so metrics are not double-counted.',
        affectedFilingIds: [item.id],
        financialYear: item.financialYear ?? undefined,
      });
      match.anomalyIds.push(aid);
    } else {
      existing.push(item);
      deduped.push(item);
    }
  }

  // Log any remaining non-ISO dates that were NOT already covered by duplicate merge
  const dupMergedIds = new Set(deduped.filter((d) => d.isDuplicateMerged).map((d) => d.id));
  const standaloneNonIso = nonIsoEntries.filter((e) => !dupMergedIds.has(e.id));
  if (standaloneNonIso.length > 0) {
    const aid = pushAnomaly({
      category: 'NON_ISO_DATE',
      severity: 'cleaned',
      title: `Normalized ${standaloneNonIso.length} non-standard date format${standaloneNonIso.length > 1 ? 's' : ''}`,
      whatWeFound: `Found non-ISO dates: ${standaloneNonIso.map((e) => `${e.id} ("${e.raw}" → ${e.iso})`).join(', ')}.`,
      howWeHandled: 'Converted all filing dates to ISO YYYY-MM-DD for accurate chronological sorting.',
      affectedFilingIds: standaloneNonIso.map((e) => e.id),
    });
    for (const entry of standaloneNonIso) {
      const target = deduped.find((d) => d.id === entry.id);
      if (target) target.anomalyIds.push(aid);
    }
  }

  // Step 3: Detect mixed monetary units across Accounts filings
  const accountsFilings = deduped.filter((f) => f.category === 'financial' && f.financialYear);
  const unitBuckets = new Map<string, string[]>();
  for (const acc of accountsFilings) {
    const u = (acc.originalUnit ?? 'unspecified').toLowerCase();
    const list = unitBuckets.get(u) ?? [];
    list.push(acc.id);
    unitBuckets.set(u, list);
  }
  if (unitBuckets.size > 1) {
    const summaryParts = Array.from(unitBuckets.entries()).map(
      ([u, ids]) => `${u} (${ids.slice(0, 4).join(', ')}${ids.length > 4 ? ` +${ids.length - 4} more` : ''})`
    );
    pushAnomaly({
      category: 'MIXED_UNITS',
      severity: 'cleaned',
      title: `Mixed currency units normalized (${Array.from(unitBuckets.keys()).join(', ')})`,
      whatWeFound: `Accounts filings switch units across years: ${summaryParts.join('; ')}.`,
      howWeHandled: 'Converted every financial figure to a single comparable scale (toggle between ₹ Lakhs and ₹ Crores) while preserving the exact original unit in the audit table and filing inspector.',
      affectedFilingIds: accountsFilings.map((a) => a.id),
    });
  }

  // Step 4: Detect revised / superseded accounts for the same financial year
  const accountsByFy = new Map<string, ProcessedFiling[]>();
  for (const acc of accountsFilings) {
    if (!acc.financialYear) continue;
    const arr = accountsByFy.get(acc.financialYear) ?? [];
    arr.push(acc);
    accountsByFy.set(acc.financialYear, arr);
  }

  const activeAccountByFy = new Map<string, ProcessedFiling>();
  const supersededNoteByFy = new Map<string, { supersededId: string; deltaNote: string }>();

  for (const [fy, list] of accountsByFy.entries()) {
    if (list.length === 1) {
      activeAccountByFy.set(fy, list[0]);
      continue;
    }
    // Sort so the winning (active) filing is last: revised note wins, then latest filed date, then originalIndex
    const sorted = [...list].sort((a, b) => {
      if (a.isRevised !== b.isRevised) return a.isRevised ? 1 : -1;
      const ta = a.timestamp ?? 0;
      const tb = b.timestamp ?? 0;
      if (ta !== tb) return ta - tb;
      return a.originalIndex - b.originalIndex;
    });
    const winner = sorted[sorted.length - 1];
    winner.isRevised = true;
    activeAccountByFy.set(fy, winner);

    const superseded = sorted.slice(0, -1);
    for (const old of superseded) {
      old.isSuperseded = true;
      old.supersededById = winner.id;
      const revDelta =
        winner.revenueLakhs !== undefined && old.revenueLakhs !== undefined
          ? winner.revenueLakhs - old.revenueLakhs
          : null;
      const profDelta =
        winner.profitLakhs !== undefined && old.profitLakhs !== undefined
          ? winner.profitLakhs - old.profitLakhs
          : null;
      const deltaStr =
        revDelta !== null && profDelta !== null
          ? `Revenue ${formatLakhsAsUnit(revDelta, 'lakhs', { signed: true })}, Profit ${formatLakhsAsUnit(profDelta, 'lakhs', { signed: true })}`
          : 'Figures updated';
      supersededNoteByFy.set(fy, { supersededId: old.id, deltaNote: deltaStr });

      const aid = pushAnomaly({
        category: 'REVISED_FILING',
        severity: 'warning',
        title: `FY ${fy} accounts revised (${old.id} superseded by ${winner.id})`,
        whatWeFound: `Two Accounts filings exist for FY ${fy}: ${old.id} (filed ${formatDateShort(old.isoDate)}) and revised ${winner.id} (filed ${formatDateShort(winner.isoDate)}). Difference: ${deltaStr}.`,
        howWeHandled: `Used revised filing ${winner.id} in all charts, totals, and ratios. Kept ${old.id} visible in the timeline marked as "Superseded" for full audit traceability.`,
        affectedFilingIds: [old.id, winner.id],
        financialYear: fy,
      });
      old.anomalyIds.push(aid);
      winner.anomalyIds.push(aid);
    }
  }

  // Step 5: Build contiguous Financial Year series & detect missing FYs
  const fyYears = Array.from(activeAccountByFy.keys())
    .map((fy) => ({ fy, start: parseFinancialYearStart(fy) }))
    .filter((x): x is { fy: string; start: number } => x.start !== null)
    .sort((a, b) => a.start - b.start);

  const missingFinancialYears: string[] = [];
  const financialSeries: FinancialYearPoint[] = [];

  // Map annual return shareholder counts by FY
  const shareholdersByFy = new Map<string, number>();
  for (const f of deduped) {
    if (f.form.toLowerCase().includes('annual return') && f.financialYear && typeof f.raw.shareholders === 'number') {
      shareholdersByFy.set(f.financialYear, f.raw.shareholders);
    }
  }

  if (fyYears.length > 0) {
    const minStart = fyYears[0].start;
    const maxStart = fyYears[fyYears.length - 1].start;

    for (let y = minStart; y <= maxStart; y++) {
      const fy = formatFyFromStartYear(y);
      const acc = activeAccountByFy.get(fy);
      if (!acc) {
        missingFinancialYears.push(fy);
        financialSeries.push({
          fy,
          startYear: y,
          isMissing: true,
          revenueLakhs: null,
          profitLakhs: null,
          correctedRevenueLakhs: null,
          correctedProfitLakhs: null,
          hasSuspectedUnitError: false,
          isRevised: false,
          marginPct: null,
          correctedMarginPct: null,
          yoyRevenuePct: null,
          correctedYoyRevenuePct: null,
          shareholders: shareholdersByFy.get(fy),
        });
      } else {
        const rev = acc.revenueLakhs ?? null;
        const prof = acc.profitLakhs ?? null;
        const margin = rev !== null && rev !== 0 && prof !== null ? (prof / rev) * 100 : null;
        const supInfo = supersededNoteByFy.get(fy);

        financialSeries.push({
          fy,
          startYear: y,
          isMissing: false,
          filingId: acc.id,
          filedDate: acc.isoDate,
          originalUnit: acc.originalUnit,
          originalRevenue: typeof acc.raw.revenue === 'number' ? acc.raw.revenue : undefined,
          originalProfit: typeof acc.raw.profit === 'number' ? acc.raw.profit : undefined,
          revenueLakhs: rev,
          profitLakhs: prof,
          correctedRevenueLakhs: rev,
          correctedProfitLakhs: prof,
          hasSuspectedUnitError: false,
          isRevised: acc.isRevised,
          supersededFilingId: supInfo?.supersededId,
          supersededDeltaNote: supInfo?.deltaNote,
          marginPct: margin,
          correctedMarginPct: margin,
          yoyRevenuePct: null,
          correctedYoyRevenuePct: null,
          shareholders: shareholdersByFy.get(fy),
        });
      }
    }
  }

  if (missingFinancialYears.length > 0) {
    pushAnomaly({
      category: 'MISSING_FY',
      severity: 'critical',
      title: `Missing financial accounts for FY ${missingFinancialYears.join(', FY ')}`,
      whatWeFound: `No Accounts filing exists for ${missingFinancialYears.map((fy) => `FY ${fy}`).join(', ')} despite active filings before and after.`,
      howWeHandled: 'Rendered an explicit gap on the revenue chart and inserted a "Missing Filing" marker in the timeline instead of silently bridging across the missing year.',
      affectedFilingIds: [],
      financialYear: missingFinancialYears[0],
    });
  }

  // Step 6: Detect suspected 100x unit mislabeling (e.g., S1239 marked "lakhs" when clearly "crores")
  let hasSuspectedUnitError = false;
  for (let i = 0; i < financialSeries.length; i++) {
    const curr = financialSeries[i];
    if (curr.isMissing || curr.revenueLakhs === null || curr.revenueLakhs <= 0) continue;

    // Find nearest non-missing prior and next years
    let prev: FinancialYearPoint | null = null;
    for (let p = i - 1; p >= 0; p--) {
      if (!financialSeries[p].isMissing && financialSeries[p].revenueLakhs !== null) {
        prev = financialSeries[p];
        break;
      }
    }
    let next: FinancialYearPoint | null = null;
    for (let n = i + 1; n < financialSeries.length; n++) {
      if (!financialSeries[n].isMissing && financialSeries[n].revenueLakhs !== null) {
        next = financialSeries[n];
        break;
      }
    }

    const unitLower = (curr.originalUnit ?? '').toLowerCase();
    if (prev && next && prev.revenueLakhs && next.revenueLakhs && prev.revenueLakhs > 0 && next.revenueLakhs > 0) {
      // Case A: Marked "lakhs" but 100x too small -> likely "crores"
      if (
        (unitLower === 'lakhs' || unitLower === 'lakh') &&
        curr.revenueLakhs < prev.revenueLakhs * 0.05 &&
        curr.revenueLakhs < next.revenueLakhs * 0.05
      ) {
        const scaledRev = curr.revenueLakhs * 100;
        const scaledProf = (curr.profitLakhs ?? 0) * 100;
        if (scaledRev >= prev.revenueLakhs * 0.35 && scaledRev <= next.revenueLakhs * 2.5) {
          hasSuspectedUnitError = true;
          curr.hasSuspectedUnitError = true;
          curr.correctedRevenueLakhs = scaledRev;
          curr.correctedProfitLakhs = curr.profitLakhs !== null ? scaledProf : null;
          curr.correctedMarginPct =
            curr.correctedProfitLakhs !== null && scaledRev !== 0
              ? (curr.correctedProfitLakhs / scaledRev) * 100
              : null;

          const rationale = `Reported as ₹${curr.originalRevenue} lakhs (a sharp drop from FY ${prev.fy}'s ${formatLakhsAsUnit(prev.revenueLakhs, 'lakhs')}, followed by a sharp rebound to FY ${next.fy}'s ${formatLakhsAsUnit(next.revenueLakhs, 'lakhs')}). If the unit was meant to be crores (${formatLakhsAsUnit(scaledRev, 'crores')} / ${formatLakhsAsUnit(scaledRev, 'lakhs')}), revenue sits smoothly along the company's growth curve.`;
          curr.suspectedUnitRationale = rationale;

          const targetFiling = activeAccountByFy.get(curr.fy);
          const aid = pushAnomaly({
            category: 'SUSPECTED_UNIT_ERROR',
            severity: 'critical',
            title: `Suspected unit error on FY ${curr.fy} (${curr.filingId ?? 'Accounts'}): "lakhs" vs "crores"`,
            whatWeFound: rationale,
            howWeHandled: 'We never silently overwrite raw filings. By default, FY ' + curr.fy + ' is flagged clearly with its reported figure, and you can toggle "Preview suspected ₹' + curr.originalRevenue + ' Cr" on the chart and table to inspect the likely trajectory.',
            affectedFilingIds: curr.filingId ? [curr.filingId] : [],
            financialYear: curr.fy,
          });
          if (targetFiling) {
            targetFiling.anomalyIds.push(aid);
            targetFiling.suspectedUnitError = {
              reportedUnit: curr.originalUnit ?? 'lakhs',
              suspectedUnit: 'crores',
              correctedRevenueLakhs: scaledRev,
              correctedProfitLakhs: scaledProf,
              rationale,
            };
          }
        }
      }
    }
  }

  // Compute YoY revenue growth (both raw and corrected) ONLY for consecutive non-missing FYs
  for (let i = 1; i < financialSeries.length; i++) {
    const prev = financialSeries[i - 1];
    const curr = financialSeries[i];
    if (!prev.isMissing && !curr.isMissing) {
      if (prev.revenueLakhs && prev.revenueLakhs > 0 && curr.revenueLakhs !== null) {
        curr.yoyRevenuePct = ((curr.revenueLakhs - prev.revenueLakhs) / prev.revenueLakhs) * 100;
      }
      if (prev.correctedRevenueLakhs && prev.correctedRevenueLakhs > 0 && curr.correctedRevenueLakhs !== null) {
        curr.correctedYoyRevenuePct =
          ((curr.correctedRevenueLakhs - prev.correctedRevenueLakhs) / prev.correctedRevenueLakhs) * 100;
      }
    }
  }

  // Step 7: Check Loan Registration vs Repayment chronology (e.g., S1190 repaid BEFORE S1102 registered!)
  const loans: LoanSummary[] = [];
  const loanRegList = deduped.filter((f) => f.form.toLowerCase().includes('loan registered'));
  const loanRepayList = deduped.filter((f) => f.form.toLowerCase().includes('loan repaid'));
  const matchedRepays = new Set<string>();

  for (const reg of loanRegList) {
    const lender = typeof reg.raw.lender === 'string' ? reg.raw.lender : 'Unnamed Lender';
    const amount = typeof reg.raw.amount_inr === 'number' ? reg.raw.amount_inr : 0;
    const repay = loanRepayList.find(
      (r) =>
        !matchedRepays.has(r.uid) &&
        (r.raw.lender ?? '') === reg.raw.lender &&
        (r.raw.amount_inr ?? 0) === amount
    );

    let hasDateAnomaly = false;
    let anomalyDescription: string | undefined;

    if (repay) {
      matchedRepays.add(repay.uid);
      if (reg.timestamp !== null && repay.timestamp !== null && repay.timestamp < reg.timestamp) {
        hasDateAnomaly = true;
        const diffDays = Math.round((reg.timestamp - repay.timestamp) / (1000 * 60 * 60 * 24));
        anomalyDescription = `Repayment filing ${repay.id} is dated ${formatDateShort(repay.isoDate)} — ${diffDays} days before the ${formatInrSmart(amount)} loan was registered on ${formatDateShort(reg.isoDate)} (${reg.id}).`;

        const aid = pushAnomaly({
          category: 'LOAN_DATE_ANOMALY',
          severity: 'critical',
          title: `Impossible loan repayment date (${repay.id} precedes ${reg.id})`,
          whatWeFound: anomalyDescription,
          howWeHandled: 'Preserved the original date from the filing without fabricating a replacement date, flagged the charge prominently in the summary and timeline, and recommended manual verification against MCA Form CHG-4.',
          affectedFilingIds: [reg.id, repay.id],
        });
        reg.anomalyIds.push(aid);
        repay.anomalyIds.push(aid);
      }
    }

    loans.push({
      lender,
      amountInr: amount,
      registeredDate: reg.isoDate,
      registeredFilingId: reg.id,
      repaidDate: repay?.isoDate ?? null,
      repaidFilingId: repay?.id,
      hasDateAnomaly,
      anomalyDescription,
    });
  }

  // Unmatched repayments
  for (const repay of loanRepayList) {
    if (matchedRepays.has(repay.uid)) continue;
    loans.push({
      lender: typeof repay.raw.lender === 'string' ? repay.raw.lender : 'Unnamed Lender',
      amountInr: typeof repay.raw.amount_inr === 'number' ? repay.raw.amount_inr : 0,
      registeredDate: null,
      repaidDate: repay.isoDate,
      repaidFilingId: repay.id,
      hasDateAnomaly: true,
      anomalyDescription: `Repayment filing ${repay.id} has no matching loan registration record in this dataset.`,
    });
  }

  // Step 8: Detect out-of-order source records in raw JSON
  const outOfOrderIds: string[] = [];
  let maxSeenTs = -Infinity;
  for (const f of deduped) {
    if (f.timestamp === null) continue;
    if (f.timestamp < maxSeenTs) {
      outOfOrderIds.push(f.id);
    } else {
      maxSeenTs = f.timestamp;
    }
  }
  if (outOfOrderIds.length > 0) {
    const aid = pushAnomaly({
      category: 'OUT_OF_ORDER',
      severity: 'cleaned',
      title: `Chronologically sorted ${outOfOrderIds.length} out-of-order filing${outOfOrderIds.length > 1 ? 's' : ''}`,
      whatWeFound: `In the raw JSON array, filing${outOfOrderIds.length > 1 ? 's' : ''} ${outOfOrderIds.slice(0, 6).join(', ')}${outOfOrderIds.length > 6 ? ` (+${outOfOrderIds.length - 6} more)` : ''} appeared after later-dated entries.`,
      howWeHandled: 'Sorted the timeline strictly by normalized filing date rather than trusting raw array order.',
      affectedFilingIds: outOfOrderIds.slice(0, 10),
    });
    for (const id of outOfOrderIds) {
      const target = deduped.find((d) => d.id === id);
      if (target && !target.anomalyIds.includes(aid)) target.anomalyIds.push(aid);
    }
  }

  // Step 9: Detect missing Annual Returns across active financial years
  if (financialSeries.length >= 3) {
    const arFys = new Set(Array.from(shareholdersByFy.keys()));
    const missingArFys = financialSeries.map((p) => p.fy).filter((fy) => !arFys.has(fy));
    if (arFys.size > 0 && missingArFys.length > 0) {
      pushAnomaly({
        category: 'MISSING_ANNUAL_RETURNS',
        severity: 'warning',
        title: `Annual returns absent for ${missingArFys.length} of ${financialSeries.length} financial years`,
        whatWeFound: `Annual return filings (shareholder disclosures) are present only for FY ${Array.from(arFys).sort().join(', FY ')}, leaving gaps for FY ${missingArFys.slice(0, 5).join(', FY ')}${missingArFys.length > 5 ? ` +${missingArFys.length - 5} more` : ''}.`,
        howWeHandled: 'Displayed the latest verified shareholder count clearly alongside the FY it was last reported.',
        affectedFilingIds: [],
      });
    }
  }

  // Step 10: Track directors chronologically
  const sortedFilings = [...deduped].sort((a, b) => {
    const ta = a.timestamp ?? Number.MAX_SAFE_INTEGER;
    const tb = b.timestamp ?? Number.MAX_SAFE_INTEGER;
    if (ta !== tb) return ta - tb;
    return a.originalIndex - b.originalIndex;
  });

  const directorMap = new Map<string, DirectorRecord>();
  let incorporationDate: string | null = null;
  let initialCapitalInr: number | null = null;
  let totalEquityRaisedInr = 0;
  let equityRoundsCount = 0;
  let initialShareholders: number | null = null;
  let latestShareholders: number | null = null;

  for (const f of sortedFilings) {
    const fl = f.form.toLowerCase();
    if (fl.includes('incorporation')) {
      incorporationDate = f.isoDate;
      if (typeof f.raw.capital_inr === 'number') initialCapitalInr = f.raw.capital_inr;
      if (Array.isArray(f.raw.directors)) {
        for (const name of f.raw.directors) {
          if (typeof name === 'string' && name.trim()) {
            directorMap.set(name.trim(), {
              name: name.trim(),
              status: 'active',
              joinedDate: f.isoDate,
              leftDate: null,
              joinedFilingId: f.id,
            });
          }
        }
      }
    } else if (fl.includes('director joined') && typeof f.raw.name === 'string') {
      const name = f.raw.name.trim();
      directorMap.set(name, {
        name,
        status: 'active',
        joinedDate: f.isoDate,
        leftDate: null,
        joinedFilingId: f.id,
      });
    } else if (fl.includes('director left') && typeof f.raw.name === 'string') {
      const name = f.raw.name.trim();
      const existing = directorMap.get(name);
      if (existing) {
        existing.status = 'former';
        existing.leftDate = f.isoDate;
        existing.leftFilingId = f.id;
      } else {
        directorMap.set(name, {
          name,
          status: 'former',
          joinedDate: null,
          leftDate: f.isoDate,
          joinedFilingId: f.id,
          leftFilingId: f.id,
        });
      }
    } else if (fl.includes('share allotment') && typeof f.raw.raised_inr === 'number') {
      totalEquityRaisedInr += f.raw.raised_inr;
      equityRoundsCount += 1;
    } else if (fl.includes('annual return') && typeof f.raw.shareholders === 'number') {
      if (initialShareholders === null) initialShareholders = f.raw.shareholders;
      latestShareholders = f.raw.shareholders;
    }
  }

  const directors = Array.from(directorMap.values()).sort((a, b) => {
    if (a.status !== b.status) return a.status === 'active' ? -1 : 1;
    return a.name.localeCompare(b.name);
  });

  // Step 11: Build chronological timeline including explicit Missing FY slots
  const timeline: TimelineItem[] = sortedFilings.map((f) => ({
    key: f.uid,
    type: 'filing',
    sortDate: f.timestamp ?? Number.MAX_SAFE_INTEGER,
    yearGroup: f.isoDate ? f.isoDate.slice(0, 4) : 'Undated',
    filing: f,
  }));

  for (const mfy of missingFinancialYears) {
    const startYear = parseFinancialYearStart(mfy);
    // Accounts for FY YYYY-(YY+1) are typically filed around Oct of YYYY+1
    const approxYear = startYear !== null ? startYear + 1 : 2099;
    const approxTs = Date.UTC(approxYear, 9, 31);
    timeline.push({
      key: `missing-fy-${mfy}`,
      type: 'missing_fy',
      sortDate: approxTs,
      yearGroup: String(approxYear),
      missingFy: mfy,
    });
  }

  timeline.sort((a, b) => a.sortDate - b.sortDate);

  // Step 12: Summary financial stats & Executive Story synthesis
  const validFinancials = financialSeries.filter((p) => !p.isMissing && p.revenueLakhs !== null);
  const earliestFinancial = validFinancials[0] ?? null;
  const latestFinancial = validFinancials[validFinancials.length - 1] ?? null;
  const profitableYearsCount = validFinancials.filter((p) => (p.profitLakhs ?? 0) > 0).length;
  const lossYearsCount = validFinancials.filter((p) => (p.profitLakhs ?? 0) < 0).length;

  let revenueCagrPct: number | null = null;
  if (
    earliestFinancial &&
    latestFinancial &&
    earliestFinancial.startYear < latestFinancial.startYear &&
    earliestFinancial.revenueLakhs &&
    earliestFinancial.revenueLakhs > 0 &&
    latestFinancial.revenueLakhs &&
    latestFinancial.revenueLakhs > 0
  ) {
    const yearsSpan = latestFinancial.startYear - earliestFinancial.startYear;
    revenueCagrPct = (Math.pow(latestFinancial.revenueLakhs / earliestFinancial.revenueLakhs, 1 / yearsSpan) - 1) * 100;
  }

  // Sort anomalies: critical first, then warning, then cleaned
  const severityRank = { critical: 0, warning: 1, cleaned: 2 };
  anomalies.sort((a, b) => severityRank[a.severity] - severityRank[b.severity]);

  const { storyHeadline, storyBullets } = synthesizeStory({
    companyName: dataset.company ?? 'Unnamed Entity',
    incorporationDate,
    initialCapitalInr,
    totalEquityRaisedInr,
    equityRoundsCount,
    directors,
    loans,
    earliestFinancial,
    latestFinancial,
    validFinancials,
    missingFinancialYears,
    anomalies,
    revenueCagrPct,
    initialShareholders,
    latestShareholders,
  });

  return {
    ok: true,
    isEmpty: false,
    companyName: dataset.company ?? 'Unnamed Entity',
    datasetNote: dataset.note,
    rawFilingCount: dataset.filings.length,
    cleanFilingCount: deduped.length,
    incorporationDate,
    initialCapitalInr,
    totalEquityRaisedInr,
    equityRoundsCount,
    latestShareholders,
    initialShareholders,
    directors,
    loans,
    filings: sortedFilings,
    timeline,
    financialSeries,
    missingFinancialYears,
    anomalies,
    hasSuspectedUnitError,
    latestFinancial,
    earliestFinancial,
    profitableYearsCount,
    lossYearsCount,
    revenueCagrPct,
    storyHeadline,
    storyBullets,
  };
}

function synthesizeStory(ctx: {
  companyName: string;
  incorporationDate: string | null;
  initialCapitalInr: number | null;
  totalEquityRaisedInr: number;
  equityRoundsCount: number;
  directors: DirectorRecord[];
  loans: LoanSummary[];
  earliestFinancial: FinancialYearPoint | null;
  latestFinancial: FinancialYearPoint | null;
  validFinancials: FinancialYearPoint[];
  missingFinancialYears: string[];
  anomalies: DataAnomaly[];
  revenueCagrPct: number | null;
  initialShareholders: number | null;
  latestShareholders: number | null;
}): { storyHeadline: string; storyBullets: StoryBullet[] } {
  const {
    companyName,
    incorporationDate,
    initialCapitalInr,
    totalEquityRaisedInr,
    directors,
    loans,
    earliestFinancial,
    latestFinancial,
    validFinancials,
    missingFinancialYears,
    anomalies,
    revenueCagrPct,
    initialShareholders,
    latestShareholders,
  } = ctx;

  let storyHeadline = `${companyName} corporate filing summary.`;
  if (earliestFinancial && latestFinancial && earliestFinancial.revenueLakhs && latestFinancial.revenueLakhs) {
    const multiple = latestFinancial.revenueLakhs / earliestFinancial.revenueLakhs;
    const profText =
      (latestFinancial.profitLakhs ?? 0) >= 0
        ? `profitable at ${formatLakhsAsUnit(latestFinancial.profitLakhs, 'crores')} net profit`
        : `reporting a net loss of ${formatLakhsAsUnit(latestFinancial.profitLakhs, 'crores')}`;
    storyHeadline = `Scaled ${multiple >= 2 ? `${multiple.toFixed(0)}×` : 'steadily'} from ${formatLakhsAsUnit(earliestFinancial.revenueLakhs, 'lakhs')} (FY ${earliestFinancial.fy}) to ${formatLakhsAsUnit(latestFinancial.revenueLakhs, 'crores')} (FY ${latestFinancial.fy}), ${profText}.`;
  }

  const bullets: StoryBullet[] = [];

  // 1. Founding & Governance
  const activeDirs = directors.filter((d) => d.status === 'active').map((d) => d.name);
  const formerDirs = directors.filter((d) => d.status === 'former');
  const incText = incorporationDate
    ? `Incorporated on ${formatDateShort(incorporationDate)}${initialCapitalInr ? ` with ${formatInrSmart(initialCapitalInr)} initial capital` : ''}.`
    : 'Incorporation filing not present in this dataset.';
  const dirText =
    activeDirs.length > 0
      ? ` Currently led by ${activeDirs.join(' and ')}${formerDirs.length > 0 ? ` (${formerDirs.map((d) => `${d.name} exited ${formatDateShort(d.leftDate)}`).join('; ')})` : ''}.`
      : '';
  const shText =
    initialShareholders !== null && latestShareholders !== null && latestShareholders !== initialShareholders
      ? ` Shareholder base expanded from ${initialShareholders} to ${latestShareholders}.`
      : '';
  bullets.push({
    label: 'Origin & Board',
    text: `${incText}${dirText}${shText}`,
    tone: 'neutral',
  });

  // 2. Growth & Profitability Arc
  if (earliestFinancial && latestFinancial) {
    const lossYears = validFinancials.filter((f) => (f.profitLakhs ?? 0) < 0).map((f) => `FY ${f.fy}`);
    const cagrNote = revenueCagrPct !== null ? ` (~${revenueCagrPct.toFixed(0)}% revenue CAGR)` : '';
    const lossNote =
      lossYears.length > 0
        ? ` Recorded net losses in ${lossYears.join(' and ')}, before rebounding to a ${latestFinancial.marginPct?.toFixed(1) ?? '—'}% net margin in FY ${latestFinancial.fy}.`
        : ` Profitable in every reported financial year.`;
    bullets.push({
      label: 'Financial Trajectory',
      text: `Revenue grew from ${formatLakhsAsUnit(earliestFinancial.revenueLakhs, 'lakhs')} in FY ${earliestFinancial.fy} to ${formatLakhsAsUnit(latestFinancial.revenueLakhs, 'crores')} in FY ${latestFinancial.fy}${cagrNote}.${lossNote}`,
      tone: (latestFinancial.profitLakhs ?? 0) > 0 ? 'positive' : 'warning',
    });
  }

  // 3. Capital & Debt
  if (totalEquityRaisedInr > 0 || loans.length > 0) {
    const parts: string[] = [];
    if (totalEquityRaisedInr > 0) {
      parts.push(`Raised ${formatInrSmart(totalEquityRaisedInr)} in equity capital`);
    }
    if (loans.length > 0) {
      const totalLoan = loans.reduce((acc, l) => acc + l.amountInr, 0);
      const flaggedLoan = loans.find((l) => l.hasDateAnomaly);
      if (flaggedLoan) {
        parts.push(
          `registered ${formatInrSmart(totalLoan)} in bank debt (${flaggedLoan.lender}), though the repayment filing (${flaggedLoan.repaidFilingId}) carries an impossible date preceding loan registration`
        );
      } else {
        parts.push(`registered ${formatInrSmart(totalLoan)} in debt across ${loans.length} facility${loans.length > 1 ? 'ies' : ''}`);
      }
    }
    bullets.push({
      label: 'Capital & Debt',
      text: `${parts.join(' and ')}.`,
      tone: loans.some((l) => l.hasDateAnomaly) ? 'warning' : 'neutral',
    });
  }

  // 4. Due Diligence / Audit Verdict
  const criticalCount = anomalies.filter((a) => a.severity === 'critical').length;
  const cleanedCount = anomalies.filter((a) => a.severity === 'cleaned').length;
  if (anomalies.length > 0) {
    const gapText =
      missingFinancialYears.length > 0
        ? `Missing accounts for FY ${missingFinancialYears.join(', FY ')}`
        : 'No missing financial years';
    bullets.push({
      label: 'Audit Watchlist',
      text: `Flagged ${criticalCount} critical item${criticalCount === 1 ? '' : 's'} requiring manual MCA verification (${gapText}${anomalies.some((a) => a.category === 'SUSPECTED_UNIT_ERROR') ? ', suspected unit error' : ''}${anomalies.some((a) => a.category === 'LOAN_DATE_ANOMALY') ? ', loan repayment date conflict' : ''}) and auto-cleaned ${cleanedCount} formatting/duplication issue${cleanedCount === 1 ? '' : 's'}.`,
      tone: criticalCount > 0 ? 'warning' : 'positive',
    });
  }

  return { storyHeadline, storyBullets: bullets };
}
