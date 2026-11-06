import type { DailyJournal } from "./trading";
import { getLocalDateString, parseLocalDate } from "./trading";

export type MoodType = "Happy" | "Sad" | "Annoyed" | "Excited" | "Calm";

export interface AccountPlan {
  id: string;
  accountId: string;
  accountName: string;
  balance: number;
  tradesTarget: string; // e.g. "2–3"
  pipsTarget: string; // e.g. "50"
  riskPercent: number; // e.g. 1
  calculatedRisk: number; // e.g. (balance * riskPercent) / 100
}

export interface FocusTask {
  id: string;
  text: string;
  completed: boolean;
}

export interface ParsedJournal {
  id: string;
  userId: string;
  date: string;
  title: string;
  gratitude: string;
  mood: MoodType | null;
  affirmation: string;
  tags: string[];
  accountPlans: AccountPlan[];
  focusTasks: FocusTask[];
  additionalNotes: string;
  dailyPnl: number;
  confidenceLevel: number;
  createdAt: string;
  updatedAt: string;
}

export const PREDEFINED_TAGS = [
  "Trading",
  "Personal",
  "Reflection",
  "Wins",
  "Lessons",
  "Strategy",
] as const;

export const MOODS: { type: MoodType; label: string; emoji: string }[] = [
  { type: "Happy", label: "Happy", emoji: "😊" },
  { type: "Excited", label: "Excited", emoji: "🤩" },
  { type: "Calm", label: "Calm", emoji: "😌" },
  { type: "Annoyed", label: "Annoyed", emoji: "😤" },
  { type: "Sad", label: "Sad", emoji: "😔" },
];

/**
 * Parses raw DailyJournal record from database into rich typed model.
 * Handles both JSON-structured payloads and legacy plain-text entries.
 */
export function parseJournalEntry(j: DailyJournal): ParsedJournal {
  let structured: Record<string, unknown> | null = null;
  if (j.notes && typeof j.notes === "string" && j.notes.trim().startsWith("{")) {
    try {
      structured = JSON.parse(j.notes);
    } catch {
      structured = null;
    }
  }

  const title =
    (structured?.["title"] as string | undefined) ??
    (j.market_outlook && j.market_outlook.trim() !== "" ? j.market_outlook : "Daily Session");

  const gratitude = (structured?.["gratitude"] as string | undefined) ?? j.goals ?? "";

  const rawMood = (structured?.["mood"] as string | undefined) ?? j.emotional_state ?? "";
  const mood = (
    ["Happy", "Sad", "Annoyed", "Excited", "Calm"].includes(rawMood) ? rawMood : null
  ) as MoodType | null;

  const affirmation = (structured?.["affirmation"] as string | undefined) ?? j.lessons ?? "";

  let tags: string[] = [];
  const rawTags = structured?.["tags"];
  if (Array.isArray(rawTags)) {
    tags = rawTags.filter((t): t is string => typeof t === "string");
  } else if (j.market_conditions) {
    tags = j.market_conditions
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
  }

  const rawPlans = structured?.["accountPlans"];
  const accountPlans: AccountPlan[] = Array.isArray(rawPlans)
    ? (rawPlans as AccountPlan[])
    : [];

  const rawTasks = structured?.["focusTasks"];
  const focusTasks: FocusTask[] = Array.isArray(rawTasks)
    ? (rawTasks as FocusTask[])
    : [];

  const additionalNotes =
    (structured?.["additionalNotes"] as string | undefined) ?? (structured ? "" : (j.notes ?? ""));

  return {
    id: j.id,
    userId: j.user_id,
    date: j.journal_date,
    title,
    gratitude,
    mood,
    affirmation,
    tags,
    accountPlans,
    focusTasks,
    additionalNotes,
    dailyPnl: Number(j.daily_pnl ?? 0),
    confidenceLevel: Number(j.confidence_level ?? 5),
    createdAt: j.created_at,
    updatedAt: j.updated_at,
  };
}

/**
 * Serializes form data into payload compatible with Supabase daily_journals table.
 */
export function serializeJournalEntry(entry: {
  date: string;
  title: string;
  gratitude: string;
  mood: MoodType | null;
  affirmation: string;
  tags: string[];
  accountPlans: AccountPlan[];
  focusTasks: FocusTask[];
  additionalNotes: string;
  dailyPnl?: number;
  confidenceLevel?: number;
}) {
  const payload = {
    v: 2,
    title: entry.title.trim() || "Daily Session",
    gratitude: entry.gratitude,
    mood: entry.mood,
    affirmation: entry.affirmation,
    tags: entry.tags,
    accountPlans: entry.accountPlans,
    focusTasks: entry.focusTasks,
    additionalNotes: entry.additionalNotes,
  };

  return {
    journal_date: entry.date,
    market_outlook: entry.title.trim() || null,
    goals: entry.gratitude.trim() || null,
    emotional_state: entry.mood || null,
    lessons: entry.affirmation.trim() || null,
    market_conditions: entry.tags.length ? entry.tags.join(", ") : null,
    notes: JSON.stringify(payload),
    daily_pnl: entry.dailyPnl ?? 0,
    confidence_level: entry.confidenceLevel ?? 5,
  };
}

/**
 * Calculates user's consecutive day journaling streak using actual dates.
 */
export function calcJournalStreak(entries: { date: string }[]): number {
  if (!entries.length) return 0;
  const dates = new Set(entries.map((e) => e.date));
  const today = getLocalDateString();

  let checkDate = new Date();
  if (!dates.has(today)) {
    // If today hasn't been logged yet, verify if yesterday was logged to preserve active streak
    checkDate.setDate(checkDate.getDate() - 1);
    const yesterdayStr = getLocalDateString(checkDate);
    if (!dates.has(yesterdayStr)) {
      return 0;
    }
  }

  let streak = 0;
  while (true) {
    const curStr = getLocalDateString(checkDate);
    if (dates.has(curStr)) {
      streak += 1;
      checkDate.setDate(checkDate.getDate() - 1);
    } else {
      break;
    }
  }

  return streak;
}

/**
 * Calculates entries created during the current calendar week.
 */
export function calcThisWeekEntries(entries: { date: string }[]): number {
  const now = new Date();
  const day = now.getDay(); // 0 is Sun
  const sunday = new Date(now);
  sunday.setDate(now.getDate() - day);
  const startStr = getLocalDateString(sunday);

  return entries.filter((e) => e.date >= startStr).length;
}

/**
 * Calculates mood distribution for a specific month.
 * Categories: Great (Happy, Excited), Good (Calm), Okay (Neutral), Bad (Sad, Annoyed)
 */
export function calcMoodDistribution(entries: ParsedJournal[], year: number, month: number) {
  const monthPrefix = `${year}-${String(month + 1).padStart(2, "0")}`;
  const monthEntries = entries.filter((e) => e.date.startsWith(monthPrefix));

  let great = 0;
  let good = 0;
  let okay = 0;
  let bad = 0;
  let totalWithMood = 0;

  for (const e of monthEntries) {
    if (!e.mood) continue;
    totalWithMood += 1;
    if (e.mood === "Happy" || e.mood === "Excited") {
      great += 1;
    } else if (e.mood === "Calm") {
      good += 1;
    } else if (e.mood === "Sad" || e.mood === "Annoyed") {
      bad += 1;
    } else {
      okay += 1;
    }
  }

  const percent = (count: number) =>
    totalWithMood > 0 ? Math.round((count / totalWithMood) * 100) : 0;

  return {
    totalEntries: monthEntries.length,
    totalWithMood,
    categories: [
      {
        name: "Great",
        count: great,
        pct: percent(great),
        color: "var(--win)",
        emoji: "😊",
      },
      {
        name: "Good",
        count: good,
        pct: percent(good),
        color: "var(--tech-2)",
        emoji: "😌",
      },
      {
        name: "Okay",
        count: okay,
        pct: percent(okay),
        color: "var(--flame-1)",
        emoji: "😐",
      },
      {
        name: "Bad",
        count: bad,
        pct: percent(bad),
        color: "var(--loss)",
        emoji: "😔",
      },
    ],
  };
}
