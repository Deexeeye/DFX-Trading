import type { Trade, Account, DailyJournal } from "@/lib/trading";

export interface AnalyticsFilterState {
  accountId: string; // 'all' or account UUID
  symbol: string; // 'all' or symbol name
  session: string; // 'all' or 'London' | 'New York' | 'Asian' | 'Overlap'
  startDate: string; // 'YYYY-MM-DD' or ''
  endDate: string; // 'YYYY-MM-DD' or ''
  quickRange: "today" | "7" | "30" | "90" | "all";
}

export interface AnalyticsStats {
  totalTrades: number;
  winningTrades: number;
  losingTrades: number;
  breakevenTrades: number;
  winRate: number;
  totalPnl: number;
  avgRiskReward: number;
  totalPayouts: number;
  activeAccountsCount: number;
  grossProfit: number;
  grossLoss: number;
  profitFactor: number;
  avgWin: number;
  avgLoss: number;
  bestTrade: { symbol: string; pnl: number; date: string } | null;
  worstTrade: { symbol: string; pnl: number; date: string } | null;
  longestWinStreak: number;
  longestLossStreak: number;
  maxDrawdown: number;
}

export interface EquityPoint {
  index: number;
  date: string;
  equity: number;
  pnl: number;
}

export interface WinDonutPoint {
  name: string;
  value: number;
  color: string;
}

export interface SessionPerfPoint {
  session: string;
  pnl: number;
  trades: number;
  winRate: number;
}

export interface SymbolPerfPoint {
  symbol: string;
  pnl: number;
  trades: number;
  winRate: number;
}

export interface WeekdayPoint {
  day: string;
  pnl: number;
  trades: number;
  wins: number;
  losses: number;
}

export interface SetupGradePoint {
  grade: string;
  trades: number;
  pnl: number;
  winRate: number;
}

export interface PsychologyPoint {
  emotion: string;
  trades: number;
  pnl: number;
  winRate: number;
}

export interface RiskRewardBinPoint {
  range: string;
  count: number;
  pnl: number;
}

export interface PayoutTrendPoint {
  month: string;
  payout: number;
  cumulative: number;
}

export interface PayoutFirmPoint {
  firm: string;
  amount: number;
  color: string;
}

export interface MonthlyPnlPoint {
  month: string;
  pnl: number;
  trades: number;
}

