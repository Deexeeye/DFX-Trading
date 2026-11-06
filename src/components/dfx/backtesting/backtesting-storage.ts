import { supabase } from "@/integrations/supabase/client";
import type { BacktestTrade, CustomChecklist } from "./types";

export const DEFAULT_CHECKLISTS: CustomChecklist[] = [
  {
    id: "default-somali",
    name: "DFX Somali Execution Checklist",
    items: [
      "Soo hel Trend-ka (H4/H1 for S1) (M15 for S2) (M5 for S4)",
      "Soo hel Zone-ka muhiimka ah Order Flow-ga suuqa",
      "Sugin Liquidity-ga laga jabiyo Reversal Volume muuqda",
      "Hubin Volume-ga kuma koobna Countertrend Break",
      "Hubin Momentum-ka iyo jaanqaadka direction-ka",
    ],
  },
  {
    id: "ict-smc",
    name: "ICT / Smart Money Concepts Checklist",
    items: [
      "Higher Timeframe Bias Confirmation (H4 / H1)",
      "Key Liquidity Pool Cleared / Swept",
      "Market Structure Shift (MSS) with Displacement",
      "Fair Value Gap (FVG) / Order Block Entry Zone",
      "Risk-to-Reward Ratio Validated (Min 1:2)",
    ],
  },
];

export const DEFAULT_SYMBOLS = [
  "EURUSD",
  "GBPUSD",
  "USDJPY",
  "XAUUSD",
  "NAS100",
  "US30",
  "AUDUSD",
  "NZDUSD",
  "USDCAD",
  "USDCHF",
  "GBPJPY",
  "EURJPY",
];

export const DEFAULT_SCENARIOS = [
  "S1",
  "S2",
  "S3",
  "S4",
  "Break & Retest",
  "Liquidity Sweep",
  "FVG Entry",
  "Order Block",
];

function getStorageKey(userId?: string) {
  return `dfx_backtested_trades_${userId || "guest"}`;
}

function getChecklistKey(userId?: string) {
  return `dfx_custom_checklists_${userId || "guest"}`;
}

export function loadStoredBacktests(userId?: string): BacktestTrade[] {
  try {
    const raw = localStorage.getItem(getStorageKey(userId));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (err) {
    console.warn("Failed to load backtests from storage", err);
  }
  return [];
}

export function persistBacktests(trades: BacktestTrade[], userId?: string) {
  try {
    localStorage.setItem(getStorageKey(userId), JSON.stringify(trades));
    window.dispatchEvent(new CustomEvent("dfx-backtest-updated"));
  } catch (err) {
    console.warn("Failed to persist backtests to storage", err);
  }
}

export function loadStoredChecklists(userId?: string): CustomChecklist[] {
  try {
    const raw = localStorage.getItem(getChecklistKey(userId));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (err) {
    console.warn("Failed to load custom checklists", err);
  }
  return DEFAULT_CHECKLISTS;
}

export function persistChecklists(checklists: CustomChecklist[], userId?: string) {
  try {
    localStorage.setItem(getChecklistKey(userId), JSON.stringify(checklists));
  } catch (err) {
    console.warn("Failed to persist custom checklists", err);
  }
}

export function getNextTradeNumber(existing: BacktestTrade[]): number {
  if (!existing || existing.length === 0) return 1;
  const max = Math.max(...existing.map((t) => Number(t.trade_number) || 0));
  return max + 1;
}

/**
 * Saves a backtest both locally (for full offline/instant responsiveness)
 * and syncs to Supabase trades table so it is safely backed up with RLS.
 */
export async function saveBacktestTrade(
  trade: BacktestTrade,
  userId?: string,
): Promise<BacktestTrade> {
  const all = loadStoredBacktests(userId);
  const existingIdx = all.findIndex((t) => t.id === trade.id);

  if (existingIdx >= 0) {
    all[existingIdx] = { ...trade, updated_at: new Date().toISOString() };
  } else {
    all.unshift({
      ...trade,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
  }

  persistBacktests(all, userId);

  // Sync to Supabase in background
  try {
    const { data: authData } = await supabase.auth.getUser();
    const effectiveUserId = userId || authData.user?.id;

    if (effectiveUserId) {
      const payload = {
        id: trade.id,
        user_id: effectiveUserId,
        symbol: trade.symbol.toUpperCase(),
        direction: trade.direction === "Buy" ? "Long" : "Short",
        outcome: trade.result === "WIN" ? "Win" : "Loss",
        setup: trade.scenario,
        trade_date: trade.trade_date,
        tags: ["backtest", `trade_no:#${trade.trade_number}`, `scenario:${trade.scenario}`],
        notes: trade.notes,
        screenshot_url: trade.chart_5min_url || trade.chart_15min_url || null,
        lessons: trade.chart_15min_url || null,
        pnl: trade.result === "WIN" ? (trade.tp_pips || 10) : -(trade.sl_pips || 10),
        mistakes: JSON.stringify({
          checklist_id: trade.checklist_id,
          checklist_name: trade.checklist_name,
          checklist_items: trade.checklist_items,
          sl_pips: trade.sl_pips,
          tp_pips: trade.tp_pips,
          chart_5min_url: trade.chart_5min_url,
          chart_15min_url: trade.chart_15min_url,
          trade_number: trade.trade_number,
        }),
      };

      await supabase.from("trades").upsert(payload as never);
    }
  } catch (err) {
    console.warn("Background sync to Supabase skipped or failed:", err);
  }

  return trade;
}

export async function deleteBacktestTrade(id: string, userId?: string): Promise<void> {
  const all = loadStoredBacktests(userId).filter((t) => t.id !== id);
  persistBacktests(all, userId);

  try {
    await supabase.from("trades").delete().eq("id", id);
  } catch (err) {
    console.warn("Background delete from Supabase skipped:", err);
  }
}

