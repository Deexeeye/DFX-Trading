export type PayoutStatus = "Pending" | "Approved" | "Processing" | "Paid" | "Rejected";

export type PaymentMethod = "Bank Transfer" | "Rise" | "Crypto" | "Deel" | "Other";

export interface PayoutRecord {
  id: string;
  user_id?: string;
  prop_firm: string;
  account_name: string;
  account_size: number;
  amount: number; // Gross amount
  profit_split: number; // Percentage (e.g. 80, 90)
  payout_amount: number; // Final net payout amount = amount * (profit_split / 100)
  request_date: string; // YYYY-MM-DD
  payment_date?: string; // YYYY-MM-DD
  status: PayoutStatus;
  method: PaymentMethod;
  reference?: string;
  notes?: string;
  created_at?: string;
  updated_at?: string;
}

export interface PayoutsFilterState {
  search: string;
  propFirm: string;
  month: string;
  status: string;
}

export interface PayoutSummaryStats {
  lifetimePayout: number;
  averagePayout: number;
  largestPayout: number;
  largestPayoutFirm: string;
  largestPayoutDate: string;
  mostProfitableFirm: {
    name: string;
    total: number;
    count: number;
  };
  payoutsThisMonth: number;
  payoutsLastMonth: number;
  totalPaidCount: number;
  pendingCount: number;
  processingCount: number;
  successRate: number;
}
