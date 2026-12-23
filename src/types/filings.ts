export type DisplayUnit = 'lakhs' | 'crores';

export type AnomalySeverity = 'critical' | 'warning' | 'cleaned';

export type AnomalyCategory =
  | 'MIXED_UNITS'
  | 'NON_ISO_DATE'
  | 'INVALID_DATE'
  | 'DUPLICATE_FILING'
  | 'REVISED_FILING'
  | 'MISSING_FY'
  | 'LOAN_DATE_ANOMALY'
  | 'SUSPECTED_UNIT_ERROR'
  | 'OUT_OF_ORDER'
  | 'MISSING_ANNUAL_RETURNS'
  | 'MALFORMED_RECORD';

export interface RawFiling {
  id?: string;
  form?: string;
  filed?: string;
  financial_year?: string | null;
  unit?: string;
  revenue?: number;
  profit?: number;
  directors?: string[];
  capital_inr?: number;
  shareholders?: number;
  shares?: number;
  raised_inr?: number;
  lender?: string;
  amount_inr?: number;
  name?: string;
  note?: string;
  [key: string]: unknown;
}

export interface RawCompanyDataset {
  note?: string;
  company?: string;
  filings: RawFiling[];
}

export interface DataAnomaly {
  id: string;
  category: AnomalyCategory;
  severity: AnomalySeverity;
  title: string;
  whatWeFound: string;
  howWeHandled: string;
  affectedFilingIds: string[];
  financialYear?: string;
}

export type FilingCategory = 'financial' | 'governance' | 'capital_debt' | 'incorporation' | 'other';

export interface ProcessedFiling {
  uid: string;
  id: string;
  form: string;
  category: FilingCategory;
  rawFiled: string;
  isoDate: string | null;
  timestamp: number | null;
  dateWasNonIso: boolean;
  financialYear: string | null;
  originalIndex: number;
  raw: RawFiling;
  mergedRawEntries: RawFiling[];
  isDuplicateMerged: boolean;
  isSuperseded: boolean;
  supersededById?: string;
  isRevised: boolean;
  // Normalized monetary values (in Lakhs for accounts, INR for capital/loan/allotment)
  originalUnit?: string;
  revenueLakhs?: number;
  profitLakhs?: number;
  suspectedUnitError?: {
    reportedUnit: string;
    suspectedUnit: 'crores' | 'lakhs';
    correctedRevenueLakhs: number;
    correctedProfitLakhs: number;
    rationale: string;
  };
  // Flags linked to this filing
  anomalyIds: string[];
  headline: string;
  detailLine: string;
}

export interface FinancialYearPoint {
  fy: string;
  startYear: number;
  isMissing: boolean;
  filingId?: string;
  filedDate?: string | null;
  originalUnit?: string;
  originalRevenue?: number;
  originalProfit?: number;
  revenueLakhs: number | null;
  profitLakhs: number | null;
  correctedRevenueLakhs: number | null;
  correctedProfitLakhs: number | null;
  hasSuspectedUnitError: boolean;
  suspectedUnitRationale?: string;
  isRevised: boolean;
  supersededFilingId?: string;
  supersededDeltaNote?: string;
  marginPct: number | null;
  correctedMarginPct: number | null;
  yoyRevenuePct: number | null;
  correctedYoyRevenuePct: number | null;
  shareholders?: number;
}

export interface DirectorRecord {
  name: string;
  status: 'active' | 'former';
  joinedDate: string | null;
  leftDate: string | null;
  joinedFilingId: string;
  leftFilingId?: string;
}

export interface LoanSummary {
  lender: string;
  amountInr: number;
  registeredDate: string | null;
  registeredFilingId?: string;
  repaidDate: string | null;
  repaidFilingId?: string;
  hasDateAnomaly: boolean;
  anomalyDescription?: string;
}

export interface TimelineItem {
  key: string;
  type: 'filing' | 'missing_fy';
  sortDate: number;
  yearGroup: string;
  filing?: ProcessedFiling;
  missingFy?: string;
}

export interface StoryBullet {
  label: string;
  text: string;
  tone: 'neutral' | 'positive' | 'warning';
  filingIds?: string[];
}

export interface CompanyAnalysis {
  ok: true;
  isEmpty: boolean;
  companyName: string;
  datasetNote?: string;
  rawFilingCount: number;
  cleanFilingCount: number;
  incorporationDate: string | null;
  initialCapitalInr: number | null;
  totalEquityRaisedInr: number;
  equityRoundsCount: number;
  latestShareholders: number | null;
  initialShareholders: number | null;
  directors: DirectorRecord[];
  loans: LoanSummary[];
  filings: ProcessedFiling[];
  timeline: TimelineItem[];
  financialSeries: FinancialYearPoint[];
  missingFinancialYears: string[];
  anomalies: DataAnomaly[];
  hasSuspectedUnitError: boolean;
  latestFinancial: FinancialYearPoint | null;
  earliestFinancial: FinancialYearPoint | null;
  profitableYearsCount: number;
  lossYearsCount: number;
  revenueCagrPct: number | null;
  storyHeadline: string;
  storyBullets: StoryBullet[];
}

export interface AnalysisError {
  ok: false;
  errorType: 'SYNTAX_ERROR' | 'SCHEMA_ERROR';
  title: string;
  message: string;
  details?: string;
}

export type AnalysisResult = CompanyAnalysis | AnalysisError;
