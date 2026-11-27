import type { DrawingObject } from "@/components/dfx/backtest-live/types";

/**
 * Automatic Yearly Rolling Window Policy (Section 4):
 * - Base start year: 2000 when current year <= 2026 (2000 -> 2026 = 27-year window).
 * - When 2027 begins (and each subsequent new year), window advances by 1 year:
 *   e.g. 2001 -> 2027, 2002 -> 2028, preserving a rolling 27-year span while never deleting
 *   cached data needed by the active chart or an ongoing replay session.
 */
export const BASE_HISTORICAL_START_YEAR = 2000;
export const BASE_WINDOW_END_YEAR = 2026;
export const ROLLING_YEAR_SPAN = BASE_WINDOW_END_YEAR - BASE_HISTORICAL_START_YEAR + 1; // 27 years

export interface RollingWindowInfo {
  currentYear: number;
  startYear: number;
  endYear: number;
  startDateIso: string;
  removedYears: number[];
}

export function getActiveRollingWindow(referenceDate: Date = new Date()): RollingWindowInfo {
  const currentYear = referenceDate.getUTCFullYear();
  const startYear =
    currentYear <= BASE_WINDOW_END_YEAR
      ? BASE_HISTORICAL_START_YEAR
      : currentYear - (ROLLING_YEAR_SPAN - 1);

  const removedYears: number[] = [];
  for (let y = BASE_HISTORICAL_START_YEAR; y < startYear; y++) {
    removedYears.push(y);
  }

  return {
    currentYear,
    startYear,
    endYear: currentYear,
    startDateIso: `${startYear}-01-01`,
    removedYears,
  };
}

/**
 * Drawing Retention Policy (Section 4):
 * - Keep drawings created during the current year (Y) and previous year (Y - 1).
 * - Automatically prune drawings older than (Y - 1) on yearly rollover.
 * - Never remove current-year drawings.
 */
export function filterDrawingsByYearlyRetention(
  drawings: DrawingObject[],
  referenceDate: Date = new Date(),
): { kept: DrawingObject[]; prunedCount: number; minKeptYear: number } {
  const currentYear = referenceDate.getUTCFullYear();
  const minKeptYear = currentYear - 1;

  const kept: DrawingObject[] = [];
  let prunedCount = 0;

  for (const d of drawings) {
    const drawingYear =
      typeof d.year === "number" && Number.isFinite(d.year)
        ? d.year
        : new Date(d.createdAt || Date.now()).getUTCFullYear();

    // Never prune current year or previous year drawings
    if (drawingYear >= currentYear || drawingYear >= minKeptYear) {
      kept.push(d);
    } else {
      prunedCount++;
    }
  }

  return { kept, prunedCount, minKeptYear };
}
