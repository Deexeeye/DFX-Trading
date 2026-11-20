import { getLocalDateString } from "./trading";

export type TradeGrade = "A+" | "A" | "B" | "C" | "F";

export type PsychologyEmotion =
  | "FOMO"
  | "Calm"
  | "Fear"
  | "Greed"
  | "Overconfident"
  | "Hesitation"
  | "Revenge"
  | "Impatient"
  | "Focused"
  | "Uncertain";

export const PSYCHOLOGY_EMOTIONS: PsychologyEmotion[] = [
  "FOMO",
  "Calm",
  "Fear",
  "Greed",
  "Overconfident",
  "Hesitation",
  "Revenge",
  "Impatient",
  "Focused",
  "Uncertain",
];

export interface ChecklistItem {
  id: string;
  text: string;
  checked: boolean;
}

export interface CustomChecklist {
  id: string;
  name: string;
  items: string[]; // exactly 5 rules
  createdAt?: string | undefined;
  updatedAt?: string | undefined;
}

export const DEFAULT_CHECKLIST_ITEMS: string[] = [
  "Soo hel Trend-ka (H1/H4 for S1) (15M for S2/S3) (5M for S4)",
  "Soo hel Zone-ka maamulaya Order Flow-ga suuqa.",
  "Sug in Liquidity-ga lagu jebiyo Reversal Volume muuqda.",
  "Hubi in Volume-ka uu keeno Countertrend Break.",
  "Hubi in Momentum-ku la jaanqaadayo direction-ka.",
];

export const DEFAULT_CHECKLIST: CustomChecklist = {
  id: "default",
  name: "Default Checklist",
  items: DEFAULT_CHECKLIST_ITEMS,
};

/**
 * Calculates trade grade based on checklist rules confirmation.
 * 100% -> A+ (5/5)
 * 80% - 99% -> A (4/5)
 * 60% - 79% -> B (3/5)
 * 40% - 59% -> C (2/5)
 * < 40% -> F (0-1/5)
 */
export function calcTradeGrade(checkedCount: number, totalCount: number): TradeGrade {
  if (totalCount <= 0) return "F";
  const pct = (checkedCount / totalCount) * 100;
  if (pct >= 99.9) return "A+";
  if (pct >= 80) return "A";
  if (pct >= 60) return "B";
  if (pct >= 40) return "C";
  return "F";
}

export type OutcomeDetail =
  | "TP Hit"
  | "SL Hit"
  | "Break Even"
  | "Closed Manually"
  | "Cancelled"
  | "Open";

export interface TradeChecklistSnapshot {
  v: 2;
  tradeNo: string;
  grade: TradeGrade;
  checklistId: string;
  checklistName: string;
  checklistItems: { text: string; checked: boolean }[];
  checkedCount: number;
  totalRules: number;
  missingRules: number;
  psychology: PsychologyEmotion[];
  mindset?: "Focused" | "Uncertain" | undefined;
  riskPercent?: number | undefined;
  slPips?: number | undefined;
  tpPips?: number | undefined;
  session?: string | undefined;
  notes?: string | undefined;
  /** Primary Storage path or public URL of the Before Trade screenshot (backward compat) */
  screenshotBefore?: string | undefined;
  /** Primary Storage path or public URL of the After Trade screenshot (backward compat) */
  screenshotAfter?: string | undefined;
  /** Multiple before-trade screenshots */
  screenshotsBefore?: string[] | undefined;
  /** Multiple after-trade screenshots */
  screenshotsAfter?: string[] | undefined;
  /** Detailed outcome status */
  outcomeDetailed?: OutcomeDetail | undefined;
  /** Date and time when the trade was closed */
  closedAt?: string | undefined;
  /** Actual R:R realized */
  actualRR?: number | undefined;
  /** Post-trade execution review notes */
  reviewNotes?: string | undefined;
}

/**
 * Parses checklist and psychological metadata stored in trade.notes.
 */
export function parseTradeSnapshot(
  notes: string | null | undefined,
): TradeChecklistSnapshot | null {
  if (!notes || !notes.trim().startsWith("{")) return null;
  try {
    const data = JSON.parse(notes);
    if (data && data.v === 2) {
      return data as TradeChecklistSnapshot;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Serializes trade checklist and metadata into a robust JSON snapshot.
 */
export function serializeTradeSnapshot(snapshot: TradeChecklistSnapshot): string {
  return JSON.stringify(snapshot);
}

/**
 * Parses custom checklist items stored in Supabase notes table where category = "Checklist".
 */
export function parseChecklistFromNote(note: {
  id: string;
  title: string;
  content: string | null;
  created_at?: string;
  updated_at?: string;
}): CustomChecklist {
  let items = [...DEFAULT_CHECKLIST_ITEMS];
  if (note.content && note.content.trim().startsWith("[")) {
    try {
      const parsed = JSON.parse(note.content);
      if (Array.isArray(parsed) && parsed.length > 0) {
        items = parsed.map(String).slice(0, 5);
      }
    } catch {
      // keep fallback
    }
  } else if (note.content) {
    const lines = note.content
      .split("\n")
      .map((l) => l.trim().replace(/^[-*•\d.]+\s*/, ""))
      .filter(Boolean);
    if (lines.length > 0) {
      items = lines.slice(0, 5);
    }
  }

  // Ensure 5 items
  while (items.length < 5) {
    items.push(`Rule ${items.length + 1} for execution confirmation.`);
  }

  return {
    id: note.id,
    name: note.title || "Custom Checklist",
    items: items.slice(0, 5),
    createdAt: note.created_at,
    updatedAt: note.updated_at,
  };
}

/**
 * Generates an automatic unique trade identifier based on count or date.
 */
export function generateTradeNo(totalTrades: number): string {
  const num = totalTrades + 1;
  return `TR-${String(num).padStart(3, "0")}`;
}
