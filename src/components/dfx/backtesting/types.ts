export type BacktestResult = "WIN" | "LOSS";
export type TradeDirection = "Buy" | "Sell";

export interface ChecklistItem {
  id: string;
  text: string;
  completed: boolean;
}

export interface CustomChecklist {
  id: string;
  name: string;
  items: string[];
}

export interface BacktestTrade {
  id: string;
  user_id?: string | undefined;
  trade_number: number;
  trade_date: string;
  symbol: string;
  direction: TradeDirection;
  scenario: string;
  entry_price?: number | null | undefined;
  exit_price?: number | null | undefined;
  sl_pips: number | null;
  tp_pips: number | null;
  checklist_id: string;
  checklist_name: string;
  checklist_items: ChecklistItem[];
  chart_5min_url: string;
  chart_15min_url: string;
  notes: string;
  result: BacktestResult;
  created_at: string;
  updated_at: string;
}

export interface BacktestSummaryStats {
  totalTrades: number;
  winningTrades: number;
  losingTrades: number;
  winRate: number;
}

export type BacktestFilter = "all" | "wins" | "losses";

