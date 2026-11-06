import type { Tables } from "@/integrations/supabase/types";

export type Trade = Tables<"trades">;
export type Account = Tables<"accounts">;
export type DailyJournal = Tables<"daily_journals">;
export type Note = Tables<"notes">;

export type Outcome = "Win" | "Loss" | "Breakeven";

export function outcomeOf(pnl: number | null | undefined): Outcome {
  const v = Number(pnl ?? 0);
  if (v > 0) return "Win";
  if (v < 0) return "Loss";
  return "Breakeven";
}

export function calcRR(t: Partial<Trade>): number | null {
  const risk = Number(t.risk_amount ?? 0);
  const reward = Number(t.reward_amount ?? 0);
  if (risk > 0 && reward > 0) return reward / risk;
  const e = Number(t.entry_price),
    sl = Number(t.stop_loss),
    tp = Number(t.take_profit);
  if (e && sl && tp && Math.abs(e - sl) > 0) return Math.abs(tp - e) / Math.abs(e - sl);
  return null;
}

export function calcPnl(t: Partial<Trade>): number | null {
  const e = Number(t.entry_price),
    x = Number(t.exit_price),
    q = Number(t.quantity);
  if (!e || !x || !q) return null;
  const dir = t.direction === "Short" ? -1 : 1;
  return (x - e) * q * dir;
}

export function money(v: number, withSign = true) {
  const s = Math.abs(v).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (!withSign) return `$${s}`;
  return `${v < 0 ? "-" : "+"}$${s}`;
}

export function getLocalDateString(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function parseLocalDate(str: string): Date {
  const [yStr, mStr, dStr] = str.split("-");
  const y = Number(yStr ?? 1970);
  const m = Number(mStr ?? 1);
  const d = Number(dStr ?? 1);
  return new Date(y, m - 1, d);
}

export function filterByRange(trades: Trade[], range: "30" | "60" | "90" | "all" | "today") {
  if (range === "all") return trades;
  const today = getLocalDateString();
  if (range === "today") return trades.filter((t) => t.trade_date === today);
  const d = new Date();
  d.setDate(d.getDate() - Number(range));
  const cutoff = getLocalDateString(d);
  return trades.filter((t) => t.trade_date >= cutoff);
}

export function computeStats(trades: Trade[]) {
  const total = trades.length;
  const wins = trades.filter((t) => Number(t.pnl) > 0).length;
  const losses = trades.filter((t) => Number(t.pnl) < 0).length;
  const decided = wins + losses;
  const winRate = decided ? (wins / decided) * 100 : 0;
  const rrs = trades
    .map((t) => (t.risk_reward_ratio != null ? Number(t.risk_reward_ratio) : calcRR(t)))
    .filter((v): v is number => v != null && isFinite(v));
  const avgRR = rrs.length ? rrs.reduce((a, b) => a + b, 0) / rrs.length : 0;
  const totalPnl = trades.reduce((a, t) => a + Number(t.pnl ?? 0), 0);
  const grossWin = trades.filter((t) => Number(t.pnl) > 0).reduce((a, t) => a + Number(t.pnl), 0);
  const grossLoss = Math.abs(
    trades.filter((t) => Number(t.pnl) < 0).reduce((a, t) => a + Number(t.pnl), 0),
  );
  const profitFactor = grossLoss ? grossWin / grossLoss : grossWin ? Infinity : 0;
  return { total, wins, losses, winRate, avgRR, totalPnl, grossWin, grossLoss, profitFactor };
}

export function computeExtendedStats(trades: Trade[]) {
  const base = computeStats(trades);
  const winningTrades = trades.filter((t) => Number(t.pnl) > 0);
  const losingTrades = trades.filter((t) => Number(t.pnl) < 0);

  const avgWin = winningTrades.length
    ? winningTrades.reduce((a, t) => a + Number(t.pnl), 0) / winningTrades.length
    : 0;

  const avgLoss = losingTrades.length
    ? Math.abs(losingTrades.reduce((a, t) => a + Number(t.pnl), 0)) / losingTrades.length
    : 0;

  // Group by day for best/worst day
  const dayMap = new Map<string, number>();
  for (const t of trades) {
    if (!t.trade_date) continue;
    dayMap.set(t.trade_date, (dayMap.get(t.trade_date) ?? 0) + Number(t.pnl ?? 0));
  }

  let bestDay: { date: string; pnl: number } | null = null;
  let worstDay: { date: string; pnl: number } | null = null;

  for (const [date, pnl] of dayMap.entries()) {
    if (!bestDay || pnl > bestDay.pnl) {
      bestDay = { date, pnl };
    }
    if (!worstDay || pnl < worstDay.pnl) {
      worstDay = { date, pnl };
    }
  }

  // Calculate Max Drawdown
  const sorted = [...trades].sort((a, b) =>
    (a.trade_date + (a.entry_time ?? "")).localeCompare(b.trade_date + (b.entry_time ?? "")),
  );
  let peak = 0;
  let running = 0;
  let maxDrawdown = 0;
  for (const t of sorted) {
    running += Number(t.pnl ?? 0);
    if (running > peak) peak = running;
    const dd = peak - running;
    if (dd > maxDrawdown) maxDrawdown = dd;
  }

  return {
    ...base,
    avgWin,
    avgLoss,
    bestDay,
    worstDay,
    maxDrawdown,
  };
}

export function equityCurve(trades: Trade[], start = 0) {
  const sorted = [...trades].sort((a, b) =>
    (a.trade_date + (a.entry_time ?? "")).localeCompare(b.trade_date + (b.entry_time ?? "")),
  );
  let eq = start;
  return sorted.map((t, i) => {
    eq += Number(t.pnl ?? 0);
    return { i: i + 1, date: t.trade_date, equity: Number(eq.toFixed(2)) };
  });
}

export function groupPnl(trades: Trade[], key: (t: Trade) => string | null | undefined) {
  const m = new Map<string, { name: string; pnl: number; trades: number; wins: number }>();
  for (const t of trades) {
    const k = key(t) || "—";
    const g = m.get(k) ?? { name: k, pnl: 0, trades: 0, wins: 0 };
    g.pnl += Number(t.pnl ?? 0);
    g.trades += 1;
    if (Number(t.pnl) > 0) g.wins += 1;
    m.set(k, g);
  }
  return [...m.values()].map((g) => ({
    ...g,
    pnl: Number(g.pnl.toFixed(2)),
    winRate: g.trades ? Math.round((g.wins / g.trades) * 100) : 0,
  }));
}

export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const SUNDAY_TO_SATURDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

export function weekdayOf(date: string) {
  const d = parseLocalDate(date);
  return WEEKDAYS[(d.getDay() + 6) % 7] ?? "Mon";
}

export function byWeekday(trades: Trade[]) {
  const g = groupPnl(trades, (t) => weekdayOf(t.trade_date));
  return WEEKDAYS.map(
    (d) => g.find((x) => x.name === d) ?? { name: d, pnl: 0, trades: 0, wins: 0, winRate: 0 },
  );
}

export function byWeekdayWinsLosses(trades: Trade[]) {
  const counts = SUNDAY_TO_SATURDAY.map((day) => ({
    day,
    wins: 0,
    losses: 0,
    breakeven: 0,
    total: 0,
    pnl: 0,
  }));
  for (const t of trades) {
    if (!t.trade_date) continue;
    const d = parseLocalDate(t.trade_date);
    const dayIdx = d.getDay(); // 0 is Sun, 6 is Sat
    const target = counts[dayIdx];
    if (target) {
      const pnl = Number(t.pnl ?? 0);
      target.total += 1;
      target.pnl += pnl;
      if (pnl > 0) target.wins += 1;
      else if (pnl < 0) target.losses += 1;
      else target.breakeven += 1;
    }
  }
  return counts.map((c) => ({
    ...c,
    pnl: Number(c.pnl.toFixed(2)),
  }));
}

export function weeklyPnl(trades: Trade[]) {
  const now = new Date();
  const monday = new Date(now);
  monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  const start = getLocalDateString(monday);
  return byWeekday(trades.filter((t) => t.trade_date >= start));
}

/**
 * Calculates pip distance based on symbol and prices.
 * - JPY pairs (USDJPY, EURJPY, etc.): 0.01 = 1 pip
 * - Gold (XAUUSD): 0.1 = 1 pip
 * - Crypto & Indices (BTC, US30, NAS100, etc.): 1.0 = 1 pip
 * - Standard Forex pairs (EURUSD, GBPUSD, etc.): 0.0001 = 1 pip
 */
export function calcPipDistance(
  symbol: string | null | undefined,
  entry: number | null | undefined,
  target: number | null | undefined,
): number | null {
  if (entry == null || target == null || isNaN(entry) || isNaN(target)) return null;
  const sym = (symbol || "").toUpperCase();
  let mult = 10000;
  if (sym.includes("JPY")) {
    mult = 100;
  } else if (sym.includes("XAU") || sym.includes("GOLD")) {
    mult = 10;
  } else if (
    sym.includes("BTC") ||
    sym.includes("US30") ||
    sym.includes("NAS100") ||
    sym.includes("DXY") ||
    sym.includes("SPX") ||
    sym.includes("ETH")
  ) {
    mult = 1;
  }

  const diff = Math.abs(Number(target) - Number(entry)) * mult;
  return Number(diff.toFixed(1));
}

/**
 * Extracts or calculates SL Pips and TP Pips for a trade.
 * Inspects snapshot in trade.notes first, then falls back to calculating from entry/stop_loss/take_profit.
 */
export function getTradePips(trade: Trade): { slPips: number | null; tpPips: number | null } {
  let slPips: number | null = null;
  let tpPips: number | null = null;

  if (trade.notes && trade.notes.trim().startsWith("{")) {
    try {
      const snap = JSON.parse(trade.notes);
      if (snap?.slPips != null && !isNaN(Number(snap.slPips))) {
        slPips = Number(snap.slPips);
      }
      if (snap?.tpPips != null && !isNaN(Number(snap.tpPips))) {
        tpPips = Number(snap.tpPips);
      }
    } catch {
      // ignore
    }
  }

  if (slPips == null && trade.entry_price != null && trade.stop_loss != null) {
    slPips = calcPipDistance(trade.symbol, trade.entry_price, trade.stop_loss);
  }

  if (tpPips == null && trade.entry_price != null && trade.take_profit != null) {
    tpPips = calcPipDistance(trade.symbol, trade.entry_price, trade.take_profit);
  }

  return { slPips, tpPips };
}
