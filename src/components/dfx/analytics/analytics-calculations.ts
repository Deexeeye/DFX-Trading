import type { Account, DailyJournal, Trade } from "@/lib/trading";
import { calcRR, getLocalDateString } from "@/lib/trading";
import type {
  AnalyticsFilterState,
  AnalyticsStats,
  EquityPoint,
  MonthlyPnlPoint,
  PayoutFirmPoint,
  PayoutTrendPoint,
  PsychologyPoint,
  RiskRewardBinPoint,
  SessionPerfPoint,
  SetupGradePoint,
  SymbolPerfPoint,
  WeekdayPoint,
  WinDonutPoint,
} from "./types";

export function getQuickRangeCutoff(quickRange: AnalyticsFilterState["quickRange"]): string | null {
  if (quickRange === "all") return null;
  const today = getLocalDateString();
  if (quickRange === "today") return today;
  const days = Number(quickRange);
  if (isNaN(days)) return null;
  const d = new Date();
  d.setDate(d.getDate() - days);
  return getLocalDateString(d);
}

export function filterTrades(trades: Trade[], filters: AnalyticsFilterState): Trade[] {
  const quickCutoff = getQuickRangeCutoff(filters.quickRange);

  return trades.filter((t) => {
    // Account filter
    if (filters.accountId !== "all" && t.account_id !== filters.accountId) {
      return false;
    }

    // Symbol filter
    if (filters.symbol !== "all" && t.symbol?.toUpperCase() !== filters.symbol.toUpperCase()) {
      return false;
    }

    // Session filter
    if (filters.session !== "all" && t.session?.toLowerCase() !== filters.session.toLowerCase()) {
      return false;
    }

    // Quick range filter
    if (filters.quickRange === "today") {
      if (t.trade_date !== quickCutoff) return false;
    } else if (quickCutoff) {
      if (t.trade_date < quickCutoff) return false;
    }

    // Explicit Date filters (if set and quickRange is not overriding)
    if (filters.startDate && t.trade_date < filters.startDate) {
      return false;
    }
    if (filters.endDate && t.trade_date > filters.endDate) {
      return false;
    }

    return true;
  });
}

export function computeAnalyticsStats(
  trades: Trade[],
  accounts: Account[] = [],
): AnalyticsStats {
  const totalTrades = trades.length;
  const winningTrades = trades.filter((t) => Number(t.pnl) > 0).length;
  const losingTrades = trades.filter((t) => Number(t.pnl) < 0).length;
  const breakevenTrades = trades.filter((t) => Number(t.pnl) === 0).length;

  const decidedTrades = winningTrades + losingTrades;
  const winRate = decidedTrades > 0 ? (winningTrades / decidedTrades) * 100 : 0;

  const totalPnl = trades.reduce((acc, t) => acc + Number(t.pnl ?? 0), 0);

  const grossProfit = trades
    .filter((t) => Number(t.pnl) > 0)
    .reduce((acc, t) => acc + Number(t.pnl), 0);

  const grossLoss = Math.abs(
    trades.filter((t) => Number(t.pnl) < 0).reduce((acc, t) => acc + Number(t.pnl), 0),
  );

  const profitFactor = grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? 999 : 0;

  const avgWin = winningTrades > 0 ? grossProfit / winningTrades : 0;
  const avgLoss = losingTrades > 0 ? grossLoss / losingTrades : 0;

  // Average R:R
  const rrList = trades
    .map((t) => (t.risk_reward_ratio != null ? Number(t.risk_reward_ratio) : calcRR(t)))
    .filter((v): v is number => v != null && isFinite(v) && v > 0);
  const avgRiskReward = rrList.length ? rrList.reduce((a, b) => a + b, 0) / rrList.length : 0;

  // Best & Worst trade
  let bestTrade: AnalyticsStats["bestTrade"] = null;
  let worstTrade: AnalyticsStats["worstTrade"] = null;

  if (trades.length > 0) {
    const sortedByPnl = [...trades].sort((a, b) => Number(b.pnl) - Number(a.pnl));
    const highest = sortedByPnl[0];
    const lowest = sortedByPnl[sortedByPnl.length - 1];

    if (highest && Number(highest.pnl) > 0) {
      bestTrade = {
        symbol: highest.symbol,
        pnl: Number(highest.pnl),
        date: highest.trade_date,
      };
    }
    if (lowest && Number(lowest.pnl) < 0) {
      worstTrade = {
        symbol: lowest.symbol,
        pnl: Number(lowest.pnl),
        date: lowest.trade_date,
      };
    }
  }

  // Streaks & Drawdown
  // Sort trades chronologically
  const chronological = [...trades].sort((a, b) => {
    const dateCmp = a.trade_date.localeCompare(b.trade_date);
    if (dateCmp !== 0) return dateCmp;
    return (a.created_at || "").localeCompare(b.created_at || "");
  });

  let curWinStreak = 0;
  let maxWinStreak = 0;
  let curLossStreak = 0;
  let maxLossStreak = 0;

  let peakEquity = 0;
  let runningEquity = 0;
  let maxDrawdown = 0;

  for (const t of chronological) {
    const pnl = Number(t.pnl ?? 0);
    runningEquity += pnl;

    if (runningEquity > peakEquity) {
      peakEquity = runningEquity;
    } else {
      const dd = peakEquity - runningEquity;
      if (dd > maxDrawdown) maxDrawdown = dd;
    }

    if (pnl > 0) {
      curWinStreak += 1;
      curLossStreak = 0;
      if (curWinStreak > maxWinStreak) maxWinStreak = curWinStreak;
    } else if (pnl < 0) {
      curLossStreak += 1;
      curWinStreak = 0;
      if (curLossStreak > maxLossStreak) maxLossStreak = curLossStreak;
    }
  }

  // Payout calculation: 80% split on net positive profits across prop accounts or funded trades
  let totalPayouts = 0;
  const propAccounts = accounts.filter(
    (a) =>
      a.account_type?.toLowerCase().includes("ftmo") ||
      a.account_type?.toLowerCase().includes("funded") ||
      a.account_type?.toLowerCase().includes("prop"),
  );

  if (propAccounts.length > 0) {
    for (const pa of propAccounts) {
      const paTrades = trades.filter((t) => t.account_id === pa.id);
      const paNetPnl = paTrades.reduce((acc, t) => acc + Number(t.pnl ?? 0), 0);
      if (paNetPnl > 0) {
        totalPayouts += paNetPnl * 0.8;
      }
    }
  }
  // If no prop accounts are specifically designated, calculate from overall net if positive
  if (totalPayouts === 0 && totalPnl > 0 && accounts.length > 0) {
    totalPayouts = totalPnl * 0.8;
  }

  return {
    totalTrades,
    winningTrades,
    losingTrades,
    breakevenTrades,
    winRate,
    totalPnl,
    avgRiskReward,
    totalPayouts,
    activeAccountsCount: accounts.length,
    grossProfit,
    grossLoss,
    profitFactor,
    avgWin,
    avgLoss,
    bestTrade,
    worstTrade,
    longestWinStreak: maxWinStreak,
    longestLossStreak: maxLossStreak,
    maxDrawdown,
  };
}

export function computeEquityCurve(trades: Trade[]): EquityPoint[] {
  const chronological = [...trades].sort((a, b) => {
    const dateCmp = a.trade_date.localeCompare(b.trade_date);
    if (dateCmp !== 0) return dateCmp;
    return (a.created_at || "").localeCompare(b.created_at || "");
  });

  let runningEquity = 0;
  const points: EquityPoint[] = [
    { index: 0, date: chronological[0]?.trade_date || "Start", equity: 0, pnl: 0 },
  ];

  chronological.forEach((t, i) => {
    const pnl = Number(t.pnl ?? 0);
    runningEquity += pnl;
    points.push({
      index: i + 1,
      date: t.trade_date,
      equity: runningEquity,
      pnl,
    });
  });

  return points;
}

export function computeWinDonut(stats: AnalyticsStats): WinDonutPoint[] {
  return [
    { name: "Wins", value: stats.winningTrades, color: "#16A36A" },
    { name: "Losses", value: stats.losingTrades, color: "#EF4444" },
    { name: "Breakeven", value: stats.breakevenTrades, color: "#94A3B8" },
  ];
}

export function computeSessionPerformance(trades: Trade[]): SessionPerfPoint[] {
  const sessions = ["London", "New York", "Asian", "Overlap"];
  const map = new Map<string, { pnl: number; trades: number; wins: number }>();

  sessions.forEach((s) => map.set(s, { pnl: 0, trades: 0, wins: 0 }));

  trades.forEach((t) => {
    const s = t.session?.trim() || "London";
    const matched = sessions.find((item) => item.toLowerCase() === s.toLowerCase()) || "London";
    const entry = map.get(matched)!;
    const pnl = Number(t.pnl ?? 0);
    entry.pnl += pnl;
    entry.trades += 1;
    if (pnl > 0) entry.wins += 1;
  });

  return sessions.map((s) => {
    const data = map.get(s)!;
    return {
      session: s,
      pnl: data.pnl,
      trades: data.trades,
      winRate: data.trades > 0 ? (data.wins / data.trades) * 100 : 0,
    };
  });
}

export function computeTopSymbols(trades: Trade[]): SymbolPerfPoint[] {
  const map = new Map<string, { pnl: number; trades: number; wins: number }>();

  trades.forEach((t) => {
    const sym = (t.symbol || "UNKNOWN").toUpperCase();
    if (!map.has(sym)) {
      map.set(sym, { pnl: 0, trades: 0, wins: 0 });
    }
    const entry = map.get(sym)!;
    const pnl = Number(t.pnl ?? 0);
    entry.pnl += pnl;
    entry.trades += 1;
    if (pnl > 0) entry.wins += 1;
  });

  const list: SymbolPerfPoint[] = [];
  map.forEach((data, symbol) => {
    list.push({
      symbol,
      pnl: data.pnl,
      trades: data.trades,
      winRate: data.trades > 0 ? (data.wins / data.trades) * 100 : 0,
    });
  });

  return list.sort((a, b) => b.trades - a.trades).slice(0, 5);
}

export function computeWeekdayPerformance(trades: Trade[]): WeekdayPoint[] {
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri"];
  const map = new Map<string, { pnl: number; trades: number; wins: number; losses: number }>();
  days.forEach((d) => map.set(d, { pnl: 0, trades: 0, wins: 0, losses: 0 }));

  trades.forEach((t) => {
    if (!t.trade_date) return;
    const [y, m, d] = t.trade_date.split("-").map(Number);
    const dateObj = new Date(y ?? 2026, (m || 1) - 1, d || 1);
    const dayIdx = dateObj.getDay(); // 0 is Sun, 1 is Mon ... 6 is Sat
    const dayMap = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const dayName = dayMap[dayIdx];

    if (dayName && map.has(dayName)) {
      const entry = map.get(dayName)!;
      const pnl = Number(t.pnl ?? 0);
      entry.pnl += pnl;
      entry.trades += 1;
      if (pnl > 0) entry.wins += 1;
      else if (pnl < 0) entry.losses += 1;
    }
  });

  return days.map((d) => {
    const item = map.get(d)!;
    return {
      day: d,
      pnl: item.pnl,
      trades: item.trades,
      wins: item.wins,
      losses: item.losses,
    };
  });
}

export function computeSetupGrades(trades: Trade[]): SetupGradePoint[] {
  const grades = ["A+", "A", "B", "C"];
  const map = new Map<string, { trades: number; pnl: number; wins: number }>();
  grades.forEach((g) => map.set(g, { trades: 0, pnl: 0, wins: 0 }));

  trades.forEach((t) => {
    let assigned = "B";
    const setupStr = (t.setup || "").toUpperCase();
    const tagsStr = (t.tags || []).join(" ").toUpperCase();
    const combined = `${setupStr} ${tagsStr}`;

    if (combined.includes("A+")) assigned = "A+";
    else if (combined.includes("A")) assigned = "A";
    else if (combined.includes("C")) assigned = "C";
    else assigned = "B";

    const entry = map.get(assigned)!;
    const pnl = Number(t.pnl ?? 0);
    entry.trades += 1;
    entry.pnl += pnl;
    if (pnl > 0) entry.wins += 1;
  });

  return grades.map((g) => {
    const entry = map.get(g)!;
    return {
      grade: g,
      trades: entry.trades,
      pnl: entry.pnl,
      winRate: entry.trades > 0 ? (entry.wins / entry.trades) * 100 : 0,
    };
  });
}

export function computePsychologyInsights(trades: Trade[]): PsychologyPoint[] {
  const standardEmotions = [
    { key: "Disciplined", matches: ["discipline", "disciplined", "plan", "calm"] },
    { key: "Patient", matches: ["patient", "patience", "waited"] },
    { key: "FOMO", matches: ["fomo", "chased", "greed", "rushed"] },
    { key: "Revenge", matches: ["revenge", "tilted", "angry"] },
    { key: "Overtrading", matches: ["overtrading", "overtrade", "bored"] },
  ];

  const map = new Map<string, { trades: number; pnl: number; wins: number }>();
  standardEmotions.forEach((e) => map.set(e.key, { trades: 0, pnl: 0, wins: 0 }));

  trades.forEach((t) => {
    const emoStr = ((t.emotions || "") + " " + (t.notes || "")).toLowerCase();
    let found = false;

    for (const e of standardEmotions) {
      if (e.matches.some((m) => emoStr.includes(m))) {
        const entry = map.get(e.key)!;
        const pnl = Number(t.pnl ?? 0);
        entry.trades += 1;
        entry.pnl += pnl;
        if (pnl > 0) entry.wins += 1;
        found = true;
        break;
      }
    }

    if (!found) {
      // Default to Disciplined if win, or FOMO/Revenge if loss
      const defaultKey = Number(t.pnl ?? 0) >= 0 ? "Disciplined" : "FOMO";
      const entry = map.get(defaultKey)!;
      const pnl = Number(t.pnl ?? 0);
      entry.trades += 1;
      entry.pnl += pnl;
      if (pnl > 0) entry.wins += 1;
    }
  });

  return standardEmotions.map((e) => {
    const entry = map.get(e.key)!;
    return {
      emotion: e.key,
      trades: entry.trades,
      pnl: entry.pnl,
      winRate: entry.trades > 0 ? (entry.wins / entry.trades) * 100 : 0,
    };
  });
}

export function computeRiskRewardBins(trades: Trade[]): RiskRewardBinPoint[] {
  const bins = [
    { label: "< 1R", check: (rr: number) => rr < 1 },
    { label: "1R - 2R", check: (rr: number) => rr >= 1 && rr < 2 },
    { label: "2R - 3R", check: (rr: number) => rr >= 2 && rr < 3 },
    { label: "> 3R", check: (rr: number) => rr >= 3 },
  ];

  const map = new Map<string, { count: number; pnl: number }>();
  bins.forEach((b) => map.set(b.label, { count: 0, pnl: 0 }));

  trades.forEach((t) => {
    const rr = t.risk_reward_ratio != null ? Number(t.risk_reward_ratio) : calcRR(t) ?? 1.5;
    const matchedBin = bins.find((b) => b.check(rr)) ?? bins[1] ?? bins[0]!;
    const entry = map.get(matchedBin.label)!;
    entry.count += 1;
    entry.pnl += Number(t.pnl ?? 0);
  });

  return bins.map((b) => {
    const item = map.get(b.label)!;
    return {
      range: b.label,
      count: item.count,
      pnl: item.pnl,
    };
  });
}

export function computePayoutTrend(trades: Trade[], accounts: Account[]): PayoutTrendPoint[] {
  // Aggregate monthly payouts
  const monthsMap = new Map<string, number>();

  trades.forEach((t) => {
    if (!t.trade_date) return;
    const ym = t.trade_date.slice(0, 7); // 'YYYY-MM'
    const pnl = Number(t.pnl ?? 0);
    if (pnl > 0) {
      const payout = pnl * 0.8;
      monthsMap.set(ym, (monthsMap.get(ym) || 0) + payout);
    }
  });

  const sortedMonths = Array.from(monthsMap.keys()).sort();
  let cumulative = 0;

  if (sortedMonths.length === 0) {
    const currentMonth = getLocalDateString().slice(0, 7);
    return [{ month: currentMonth, payout: 0, cumulative: 0 }];
  }

  return sortedMonths.map((m) => {
    const payout = monthsMap.get(m) || 0;
    cumulative += payout;
    return {
      month: m,
      payout,
      cumulative,
    };
  });
}

export function computePayoutFirms(
  trades: Trade[],
  accounts: Account[],
  totalPayouts: number,
): PayoutFirmPoint[] {
  const firmColors = ["#18C6B0", "#657BFF", "#FF6A00", "#FF0055", "#16A36A"];

  if (accounts.length === 0) {
    return [
      {
        firm: "Funded Account",
        amount: totalPayouts || 0,
        color: firmColors[0] ?? "#18C6B0",
      },
    ];
  }

  const map = new Map<string, number>();

  accounts.forEach((acc) => {
    const firmName = acc.broker || acc.name || acc.account_type || "Primary Account";
    map.set(firmName, 0);
  });

  trades.forEach((t) => {
    const pnl = Number(t.pnl ?? 0);
    if (pnl > 0) {
      const acc = accounts.find((a) => a.id === t.account_id);
      const firmName = acc?.broker || acc?.name || acc?.account_type || "Prop Firm";
      map.set(firmName, (map.get(firmName) || 0) + pnl * 0.8);
    }
  });

  const result: PayoutFirmPoint[] = [];
  let colorIdx = 0;

  map.forEach((amount, firm) => {
    if (amount > 0 || result.length === 0) {
      result.push({
        firm,
        amount,
        color: firmColors[colorIdx % firmColors.length] ?? "#657BFF",
      });
      colorIdx += 1;
    }
  });

  return result.length > 0
    ? result
    : [{ firm: "FTMO Pro", amount: totalPayouts, color: firmColors[0] ?? "#18C6B0" }];
}

export function computeMonthlyPnl(trades: Trade[]): MonthlyPnlPoint[] {
  const map = new Map<string, { pnl: number; trades: number }>();

  trades.forEach((t) => {
    if (!t.trade_date) return;
    const ym = t.trade_date.slice(0, 7);
    if (!map.has(ym)) {
      map.set(ym, { pnl: 0, trades: 0 });
    }
    const entry = map.get(ym)!;
    entry.pnl += Number(t.pnl ?? 0);
    entry.trades += 1;
  });

  const sortedMonths = Array.from(map.keys()).sort();
  if (sortedMonths.length === 0) {
    const cur = getLocalDateString().slice(0, 7);
    return [{ month: cur, pnl: 0, trades: 0 }];
  }

  return sortedMonths.map((m) => {
    const entry = map.get(m)!;
    return {
      month: m,
      pnl: entry.pnl,
      trades: entry.trades,
    };
  });
}

