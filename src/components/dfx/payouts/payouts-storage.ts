import { supabase } from "@/integrations/supabase/client";
import type { PayoutRecord, PayoutSummaryStats } from "./types";

const LOCAL_STORAGE_KEY = "dfx_payouts_storage_v2";

export const DEFAULT_INITIAL_PAYOUTS: PayoutRecord[] = [
  {
    id: "payout-001",
    prop_firm: "FTMO",
    account_name: "FTMO 100K Swing",
    account_size: 100000,
    amount: 8750,
    profit_split: 80,
    payout_amount: 7000,
    request_date: "2026-11-04",
    payment_date: "2026-11-06",
    status: "Paid",
    method: "Rise",
    reference: "FTMO-TX-984210",
    notes: "Bi-weekly profit split payout approved via Rise.",
    created_at: "2026-11-04T10:00:00Z",
  },
  {
    id: "payout-002",
    prop_firm: "Funding Pips",
    account_name: "Funding Pips 100K #4029",
    account_size: 100000,
    amount: 5400,
    profit_split: 85,
    payout_amount: 4590,
    request_date: "2026-11-12",
    payment_date: "2026-11-14",
    status: "Paid",
    method: "Crypto",
    reference: "USDT-TRC20-884129",
    notes: "5% scaled profit split reward tier.",
    created_at: "2026-11-12T14:30:00Z",
  },
  {
    id: "payout-003",
    prop_firm: "The Funded Trader",
    account_name: "TFT Royal 50K",
    account_size: 50000,
    amount: 3200,
    profit_split: 80,
    payout_amount: 2560,
    request_date: "2026-11-15",
    payment_date: undefined,
    status: "Processing",
    method: "Deel",
    reference: "TFT-REQ-5021",
    notes: "Under compliance review for payout cycle.",
    created_at: "2026-11-15T09:15:00Z",
  },
  {
    id: "payout-004",
    prop_firm: "FTMO",
    account_name: "FTMO 200K Aggressive",
    account_size: 200000,
    amount: 14200,
    profit_split: 90,
    payout_amount: 12780,
    request_date: "2026-10-18",
    payment_date: "2026-10-20",
    status: "Paid",
    method: "Bank Transfer",
    reference: "SWIFT-EU-901844",
    notes: "Performance scale tier milestone payout.",
    created_at: "2026-10-18T16:00:00Z",
  },
  {
    id: "payout-005",
    prop_firm: "Apex Trader Funding",
    account_name: "Apex 50K Rithmic #1",
    account_size: 50000,
    amount: 2500,
    profit_split: 100,
    payout_amount: 2500,
    request_date: "2026-10-05",
    payment_date: "2026-10-07",
    status: "Paid",
    method: "Rise",
    reference: "APEX-PAY-11209",
    notes: "First $25k profit at 100% split.",
    created_at: "2026-10-05T11:45:00Z",
  },
  {
    id: "payout-006",
    prop_firm: "Funding Pips",
    account_name: "Funding Pips 50K #1982",
    account_size: 50000,
    amount: 3800,
    profit_split: 80,
    payout_amount: 3040,
    request_date: "2026-09-24",
    payment_date: "2026-09-26",
    status: "Paid",
    method: "Crypto",
    reference: "USDT-POL-992182",
    notes: "Standard bi-weekly withdrawal.",
    created_at: "2026-09-24T12:00:00Z",
  },
  {
    id: "payout-007",
    prop_firm: "E8 Funding",
    account_name: "E8 Track 100K",
    account_size: 100000,
    amount: 4100,
    profit_split: 80,
    payout_amount: 3280,
    request_date: "2026-09-10",
    payment_date: "2026-09-12",
    status: "Paid",
    method: "Rise",
    reference: "E8-WIRE-7712",
    notes: "Target reached on Stage 3 funded account.",
    created_at: "2026-09-10T15:20:00Z",
  },
];

// Load all payouts from Supabase with graceful localStorage fallback
export async function loadPayouts(): Promise<PayoutRecord[]> {
  if (typeof window === "undefined") return DEFAULT_INITIAL_PAYOUTS;

  let localData: PayoutRecord[] = [];
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        localData = parsed;
      }
    }
  } catch {
    // ignore
  }

  if (localData.length === 0) {
    localData = DEFAULT_INITIAL_PAYOUTS;
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(localData));
    } catch {}
  }

  // If Supabase is connected, try to query
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("payouts")
        .select("*")
        .order("request_date", { ascending: false });

      if (!error && data && data.length > 0) {
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(data));
        return data as PayoutRecord[];
      }
    } catch {
      // Offline or table not ready, return local
    }
  }

  return localData;
}

// Save or Update Payout
export async function savePayout(record: PayoutRecord): Promise<PayoutRecord[]> {
  const current = await loadPayouts();
  const existingIdx = current.findIndex((p) => p.id === record.id);

  let updatedList: PayoutRecord[];
  if (existingIdx >= 0) {
    updatedList = [...current];
    updatedList[existingIdx] = {
      ...record,
      updated_at: new Date().toISOString(),
    };
  } else {
    updatedList = [
      {
        ...record,
        id: record.id || `payout-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        created_at: record.created_at || new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      ...current,
    ];
  }

  // Save to LocalStorage
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(updatedList));
      window.dispatchEvent(new CustomEvent("dfx-payouts-updated", { detail: updatedList }));
    } catch {}
  }

  // Save to Supabase in background
  if (supabase) {
    try {
      await supabase.from("payouts").upsert(record);
    } catch {
      // fallback safe
    }
  }

  return updatedList;
}

// Delete Payout
export async function deletePayout(id: string): Promise<PayoutRecord[]> {
  const current = await loadPayouts();
  const updatedList = current.filter((p) => p.id !== id);

  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(updatedList));
      window.dispatchEvent(new CustomEvent("dfx-payouts-updated", { detail: updatedList }));
    } catch {}
  }

  if (supabase) {
    try {
      await supabase.from("payouts").delete().eq("id", id);
    } catch {}
  }

  return updatedList;
}

// Calculate Summary Statistics from Payout Records
export function computePayoutSummary(records: PayoutRecord[]): PayoutSummaryStats {
  const now = new Date();
  const curYearMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

  const lastMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const lastYearMonth = `${lastMonthDate.getFullYear()}-${String(lastMonthDate.getMonth() + 1).padStart(2, "0")}`;

  let lifetimePayout = 0;
  let totalPaidCount = 0;
  let largestPayout = 0;
  let largestPayoutFirm = "—";
  let largestPayoutDate = "—";
  let payoutsThisMonth = 0;
  let payoutsLastMonth = 0;
  let pendingCount = 0;
  let processingCount = 0;
  let rejectedCount = 0;

  const firmTotals: Record<string, { total: number; count: number }> = {};

  records.forEach((r) => {
    const net = Number(r.payout_amount) || 0;
    const reqMonth = (r.request_date || "").slice(0, 7);

    if (r.status === "Paid") {
      lifetimePayout += net;
      totalPaidCount++;

      if (net > largestPayout) {
        largestPayout = net;
        largestPayoutFirm = r.prop_firm;
        largestPayoutDate = r.request_date;
      }

      if (reqMonth === curYearMonth) {
        payoutsThisMonth += net;
      } else if (reqMonth === lastYearMonth) {
        payoutsLastMonth += net;
      }

      if (!firmTotals[r.prop_firm]) {
        firmTotals[r.prop_firm] = { total: 0, count: 0 };
      }
      firmTotals[r.prop_firm]!.total += net;
      firmTotals[r.prop_firm]!.count++;
    } else if (r.status === "Pending") {
      pendingCount++;
    } else if (r.status === "Processing" || r.status === "Approved") {
      processingCount++;
    } else if (r.status === "Rejected") {
      rejectedCount++;
    }
  });

  const averagePayout = totalPaidCount > 0 ? Math.round(lifetimePayout / totalPaidCount) : 0;

  let mostProfitableFirm = { name: "—", total: 0, count: 0 };
  Object.entries(firmTotals).forEach(([name, data]) => {
    if (data.total > mostProfitableFirm.total) {
      mostProfitableFirm = { name, total: data.total, count: data.count };
    }
  });

  const processedAttempts = totalPaidCount + rejectedCount;
  const successRate = processedAttempts > 0 ? Math.round((totalPaidCount / processedAttempts) * 100) : 100;

  return {
    lifetimePayout,
    averagePayout,
    largestPayout,
    largestPayoutFirm,
    largestPayoutDate,
    mostProfitableFirm,
    payoutsThisMonth,
    payoutsLastMonth,
    totalPaidCount,
    pendingCount,
    processingCount,
    successRate,
  };
}

// Export Payouts to CSV File
export function exportPayoutsCsv(records: PayoutRecord[], filename = "DFX_Trading_Payouts.csv") {
  if (typeof window === "undefined" || records.length === 0) return;

  const headers = [
    "ID",
    "Prop Firm",
    "Account Name",
    "Account Size",
    "Gross Amount ($)",
    "Profit Split (%)",
    "Payout Amount ($)",
    "Request Date",
    "Payment Date",
    "Status",
    "Payment Method",
    "Reference",
    "Notes",
  ];

  const rows = records.map((r) => [
    `"${r.id}"`,
    `"${r.prop_firm.replace(/"/g, '""')}"`,
    `"${r.account_name.replace(/"/g, '""')}"`,
    r.account_size,
    r.amount,
    `${r.profit_split}%`,
    r.payout_amount,
    `"${r.request_date || ""}"`,
    `"${r.payment_date || ""}"`,
    `"${r.status}"`,
    `"${r.method}"`,
    `"${(r.reference || "").replace(/"/g, '""')}"`,
    `"${(r.notes || "").replace(/"/g, '""')}"`,
  ]);

  const csvContent = [headers.join(","), ...rows.map((row) => row.join(","))].join("\r\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
