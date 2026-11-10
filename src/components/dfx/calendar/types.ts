export type CurrencyCode = "ALL" | "CHF" | "EUR" | "GBP" | "USD" | "JPY" | "AUD" | "NZD" | "CAD";

export type ImpactLevel = "All" | "High" | "Medium" | "Low";

export type DateHorizon = "today" | "tomorrow" | "this_week" | "previous" | "all";

export type EventStatus = "upcoming" | "live" | "completed" | "recent";

export interface CommunitySentiment {
  pair: string;
  longPct: number;
  shortPct: number;
  totalPositions: string;
}

export interface EconomicEvent {
  id: string;
  title: string;
  country: string;
  currency: CurrencyCode;
  flag: string;
  dateStr: string; // YYYY-MM-DD
  timeUtc: string; // HH:mm
  datetimeUtc: string; // Full ISO string for timer calculations (e.g. 2026-11-10T13:30:00Z)
  impact: "High" | "Medium" | "Low";
  previous: string;
  forecast: string;
  actual: string | null;
  surprise: "positive" | "negative" | "neutral" | null;
  unit?: string | undefined;
  description: string;
  whyItMatters: string;
  sentiment?: CommunitySentiment | undefined;
}

export interface CalendarTimezone {
  id: string;
  label: string;
  tzName?: string | undefined;
  city?: string | undefined;
  offsetHours?: number | undefined;
}
