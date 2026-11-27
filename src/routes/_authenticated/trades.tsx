import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import {
  Pencil,
  Trash2,
  Eye,
  Plus,
  Receipt,
  Search,
  Filter,
  Calendar,
  Sparkles,
  TrendingUp,
  TrendingDown,
  CheckCircle2,
  XCircle,
  Award,
  Layers,
  CheckSquare,
  Heart,
  X,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Target,
  HelpCircle,
} from "lucide-react";
import { DashShell, Modal } from "@/components/dfx/DashShell";
import { ProGate } from "@/components/dfx/ProGate";
import { TradeFormModal } from "@/components/dfx/TradeFormModal";
import { EditTradeModal } from "@/components/dfx/EditTradeModal";
import { useRemove, useRows, useScopedTrades } from "@/lib/data";
import {
  money,
  outcomeOf,
  parseLocalDate,
  getTradePips,
  type Trade,
  type Outcome,
} from "@/lib/trading";
import {
  parseTradeSnapshot,
  type TradeGrade,
  type TradeChecklistSnapshot,
} from "@/lib/trade-checklist";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/trades")({
  validateSearch: z.object({ new: z.boolean().optional() }),
  head: () => ({
    meta: [
      { title: "Trading Journal — DFX" },
      {
        name: "description",
        content: "Institutional trading journal, confluence checklist, and performance.",
      },
    ],
  }),
  component: TradesPage,
});

type DateFilterType = "ALL" | "7D" | "14D" | "20D" | "30D" | "CUSTOM";
type SortKey = "trade_date" | "symbol" | "pnl" | "risk_reward_ratio";

function TradesPage() {
  const { new: openNew } = Route.useSearch();
  const { data: trades = [], isLoading } = useScopedTrades();
  const { data: accounts = [] } = useRows("accounts");
  const removeTrade = useRemove("trades");

  // Modal states
  const [editingTrade, setEditingTrade] = useState<Trade | null | undefined>(
    openNew ? null : undefined,
  );
  const [viewingTrade, setViewingTrade] = useState<Trade | null>(null);

  // Filters state
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedGrade, setSelectedGrade] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("");
  const [selectedPair, setSelectedPair] = useState("");
  const [dateFilter, setDateFilter] = useState<DateFilterType>("ALL");
  const [customStartDate, setCustomStartDate] = useState("");
  const [customEndDate, setCustomEndDate] = useState("");
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  // Sort state
  const [sort, setSort] = useState<{ k: SortKey; asc: boolean }>({
    k: "trade_date",
    asc: false,
  });

  // Calculate unique pairs for filter dropdown
  const uniquePairs = useMemo(() => {
    const set = new Set<string>();
    trades.forEach((t) => {
      if (t.symbol) set.add(t.symbol.toUpperCase());
    });
    // Add common pairs if not present
    ["EURUSD", "GBPUSD", "USDJPY", "XAUUSD"].forEach((p) => set.add(p));
    return Array.from(set).sort();
  }, [trades]);

  // Derive Grade for a trade
  const getTradeGrade = (t: Trade): TradeGrade => {
    const snap = parseTradeSnapshot(t.notes);
    if (snap?.grade) return snap.grade;
    if (t.setup?.includes("A+")) return "A+";
    if (t.setup?.includes("A")) return "A";
    if (t.setup?.includes("B")) return "B";
    if (t.setup?.includes("C")) return "C";
    if (t.setup?.includes("F")) return "F";
    return "B"; // fallback
  };

  // Performance Summary Cards Calculations (DYNAMIC from actual user trades)
  const totalTradesCount = trades.length;

  const wonTradesCount = useMemo(() => {
    return trades.filter((t) => Number(t.pnl) > 0 || t.outcome === "Win").length;
  }, [trades]);

  const lossTradesCount = useMemo(() => {
    return trades.filter((t) => Number(t.pnl) < 0 || t.outcome === "Loss").length;
  }, [trades]);

  const aPlusTradesCount = useMemo(() => {
    return trades.filter((t) => getTradeGrade(t) === "A+").length;
  }, [trades]);

  const winRatePct =
    totalTradesCount > 0 ? Math.round((wonTradesCount / totalTradesCount) * 100) : 0;

  const lossRatePct =
    totalTradesCount > 0 ? Math.round((lossTradesCount / totalTradesCount) * 100) : 0;

  // Filtered trades computation
  const filteredTrades = useMemo(() => {
    const now = new Date();
    const q = searchQuery.toLowerCase().trim();

    return trades
      .filter((t) => {
        // Search filter: symbol, setup, tradeNo, notes
        if (!q) return true;
        const snap = parseTradeSnapshot(t.notes);
        const tradeNo = snap?.tradeNo?.toLowerCase() ?? "";
        const sym = t.symbol?.toLowerCase() ?? "";
        const setup = t.setup?.toLowerCase() ?? "";
        const notes = (snap?.notes ?? t.notes ?? "").toLowerCase();
        return sym.includes(q) || setup.includes(q) || tradeNo.includes(q) || notes.includes(q);
      })
      .filter((t) => {
        // Grade filter
        if (!selectedGrade) return true;
        return getTradeGrade(t) === selectedGrade;
      })
      .filter((t) => {
        // Status / Outcome filter
        if (!selectedStatus) return true;
        const out = t.outcome || outcomeOf(t.pnl);
        return out.toLowerCase() === selectedStatus.toLowerCase();
      })
      .filter((t) => {
        // Pair filter
        if (!selectedPair) return true;
        return t.symbol?.toUpperCase() === selectedPair.toUpperCase();
      })
      .filter((t) => {
        // Date range filter
        if (dateFilter === "ALL") return true;

        const tradeDate = parseLocalDate(t.trade_date);
        const diffMs = now.getTime() - tradeDate.getTime();
        const diffDays = diffMs / (1000 * 60 * 60 * 24);

        if (dateFilter === "7D") return diffDays <= 7.5;
        if (dateFilter === "14D") return diffDays <= 14.5;
        if (dateFilter === "20D") return diffDays <= 20.5;
        if (dateFilter === "30D") return diffDays <= 30.5;

        if (dateFilter === "CUSTOM") {
          if (customStartDate && t.trade_date < customStartDate) return false;
          if (customEndDate && t.trade_date > customEndDate) return false;
          return true;
        }

        return true;
      })
      .sort((a, b) => {
        const av = a[sort.k] ?? "";
        const bv = b[sort.k] ?? "";
        const c =
          typeof av === "number" || sort.k === "pnl" || sort.k === "risk_reward_ratio"
            ? Number(av) - Number(bv)
            : String(av).localeCompare(String(bv));
        return sort.asc ? c : -c;
      });
  }, [
    trades,
    searchQuery,
    selectedGrade,
    selectedStatus,
    selectedPair,
    dateFilter,
    customStartDate,
    customEndDate,
    sort,
  ]);

  const hasActiveFilters =
    Boolean(searchQuery) ||
    Boolean(selectedGrade) ||
    Boolean(selectedStatus) ||
    Boolean(selectedPair) ||
    dateFilter !== "ALL" ||
    Boolean(customStartDate) ||
    Boolean(customEndDate);

  const resetFilters = () => {
    setSearchQuery("");
    setSelectedGrade("");
    setSelectedStatus("");
    setSelectedPair("");
    setDateFilter("ALL");
    setCustomStartDate("");
    setCustomEndDate("");
  };

  const getAccountName = (id: string | null) => accounts.find((a) => a.id === id)?.name ?? "—";

  const toggleSort = (k: SortKey) => {
    setSort((prev) => ({ k, asc: prev.k === k ? !prev.asc : false }));
  };

  return (
    <DashShell
      title="Trade Journal"
      subtitle="Track your day, A+ setups, psychology, and performance."
    >
      <ProGate featureName="Trading Journal">
      {/* 4 Performance Summary Cards */}
      <div className="trade-summary-grid">
        {/* Card 1: Total Trades */}
        <div className="trade-stat-card">
          <div className="trade-stat-icon total">
            <Receipt size={22} />
          </div>
          <div className="trade-stat-content">
            <span className="trade-stat-label">Total Trades</span>
            <span className="trade-stat-val">{totalTradesCount}</span>
            <span className="trade-stat-sub">Logged executions</span>
          </div>
        </div>

        {/* Card 2: Won */}
        <div className="trade-stat-card">
          <div className="trade-stat-icon won">
            <TrendingUp size={22} />
          </div>
          <div className="trade-stat-content">
            <span className="trade-stat-label" style={{ color: "var(--win)" }}>
              Won
            </span>
            <span className="trade-stat-val" style={{ color: "var(--win)" }}>
              {wonTradesCount}
            </span>
            <span className="trade-stat-sub">{winRatePct}% Win Rate</span>
          </div>
        </div>

        {/* Card 3: Loss */}
        <div className="trade-stat-card">
          <div className="trade-stat-icon loss">
            <TrendingDown size={22} />
          </div>
          <div className="trade-stat-content">
            <span className="trade-stat-label" style={{ color: "var(--loss)" }}>
              Loss
            </span>
            <span className="trade-stat-val" style={{ color: "var(--loss)" }}>
              {lossTradesCount}
            </span>
            <span className="trade-stat-sub">{lossRatePct}% Loss Rate</span>
          </div>
        </div>

        {/* Card 4: A+ Trades */}
        <div className="trade-stat-card" style={{ borderColor: "rgba(255, 122, 24, 0.3)" }}>
          <div className="trade-stat-icon aplus">
            <Award size={22} />
          </div>
          <div className="trade-stat-content">
            <span className="trade-stat-label" style={{ color: "var(--flame-1)" }}>
              A+ Trades
            </span>
            <span className="trade-stat-val" style={{ color: "var(--flame-1)" }}>
              {aPlusTradesCount}
            </span>
            <span className="trade-stat-sub">100% Confluence</span>
          </div>
        </div>
      </div>

      {/* SECTION D: SEARCH AND FILTERS PANEL */}
      <div className="trade-filter-panel">
        <div className="trade-filter-row-top" style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          {/* Search Box */}
          <div style={{ position: "relative", flex: "1 1 200px", minWidth: 180 }}>
            <Search
              size={14}
              style={{
                position: "absolute",
                left: 11,
                top: "50%",
                transform: "translateY(-50%)",
                color: "var(--text-3)",
                pointerEvents: "none",
              }}
            />
            <input
              className="dfx-input"
              style={{ paddingLeft: 32, width: "100%", height: 36, fontSize: 13 }}
              placeholder="Search symbol, setup, trade #, notes…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          {/* Quick Status Dropdown */}
          <select
            className="dfx-input"
            style={{ width: "auto", minWidth: 115, height: 36, fontSize: 13 }}
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
          >
            <option value="">All Status</option>
            <option value="Win">Win</option>
            <option value="Loss">Loss</option>
            <option value="Breakeven">Breakeven</option>
            <option value="Open">Open</option>
          </select>

          {/* Progressive Disclosure: More Filters Button */}
          <button
            type="button"
            className={`btn btn-xs ${showAdvancedFilters || (selectedGrade || selectedPair || dateFilter !== "ALL") ? "btn-primary" : "btn-ghost"}`}
            onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
            style={{ display: "inline-flex", alignItems: "center", gap: 5, height: 36, padding: "0 12px" }}
            aria-expanded={showAdvancedFilters}
            aria-label="Toggle advanced filters"
          >
            <Filter size={13} />
            <span>Filters</span>
            {Boolean(selectedGrade || selectedPair || dateFilter !== "ALL") && (
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: 17,
                  height: 17,
                  borderRadius: "50%",
                  fontSize: 10,
                  fontWeight: 800,
                  background: "#ffffff",
                  color: "#FF3D00",
                }}
              >
                {(selectedGrade ? 1 : 0) + (selectedPair ? 1 : 0) + (dateFilter !== "ALL" ? 1 : 0)}
              </span>
            )}
            {showAdvancedFilters ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>

          {/* Reset Filters */}
          {hasActiveFilters && (
            <button
              type="button"
              className="btn btn-ghost btn-xs"
              onClick={resetFilters}
              style={{ display: "flex", alignItems: "center", gap: 4, height: 36 }}
            >
              <RotateCcw size={13} /> Reset
            </button>
          )}

          {/* Add Trade CTA in Filter Bar */}
          <div style={{ marginLeft: "auto" }}>
            <button
              type="button"
              className="trade-add-btn"
              onClick={() => setEditingTrade(null)}
              style={{ height: 36, padding: "0 14px", fontSize: 13 }}
            >
              <Plus size={14} /> Add Trade
            </button>
          </div>
        </div>

        {/* Expandable Advanced Filters Row */}
        {(showAdvancedFilters || selectedGrade || selectedPair || dateFilter !== "ALL") && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              flexWrap: "wrap",
              paddingTop: 8,
              borderTop: "1px solid var(--border)",
            }}
          >
            {/* Grade Dropdown */}
            <select
              className="dfx-input"
              style={{ width: "auto", minWidth: 115, height: 32, fontSize: 12.5 }}
              value={selectedGrade}
              onChange={(e) => setSelectedGrade(e.target.value)}
            >
              <option value="">All Grades</option>
              <option value="A+">A+ Grade</option>
              <option value="A">A Grade</option>
              <option value="B">B Grade</option>
              <option value="C">C Grade</option>
              <option value="F">F Grade</option>
            </select>

            {/* Pair Dropdown */}
            <select
              className="dfx-input"
              style={{ width: "auto", minWidth: 115, height: 32, fontSize: 12.5 }}
              value={selectedPair}
              onChange={(e) => setSelectedPair(e.target.value)}
            >
              <option value="">All Pairs</option>
              {uniquePairs.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>

            {/* Date Ranges Pills */}
            <div className="trade-filter-dates-left" style={{ display: "flex", alignItems: "center", gap: 4, flexWrap: "wrap" }}>
              <span className="faint" style={{ fontSize: 11.5, marginRight: 2 }}>
                Period:
              </span>
              <button
                type="button"
                className={`date-pill-btn ${dateFilter === "ALL" ? "active" : ""}`}
                onClick={() => setDateFilter("ALL")}
              >
                All
              </button>
              <button
                type="button"
                className={`date-pill-btn ${dateFilter === "7D" ? "active" : ""}`}
                onClick={() => setDateFilter("7D")}
              >
                7D
              </button>
              <button
                type="button"
                className={`date-pill-btn ${dateFilter === "14D" ? "active" : ""}`}
                onClick={() => setDateFilter("14D")}
              >
                14D
              </button>
              <button
                type="button"
                className={`date-pill-btn ${dateFilter === "30D" ? "active" : ""}`}
                onClick={() => setDateFilter("30D")}
              >
                30D
              </button>
              <button
                type="button"
                className={`date-pill-btn ${dateFilter === "CUSTOM" ? "active" : ""}`}
                onClick={() => setDateFilter("CUSTOM")}
              >
                Custom
              </button>

              {/* Custom Date Pickers when CUSTOM is active */}
              {dateFilter === "CUSTOM" && (
                <div style={{ display: "flex", alignItems: "center", gap: 6, marginLeft: 4 }}>
                  <input
                    type="date"
                    className="dfx-input"
                    style={{ padding: "2px 6px", fontSize: 11.5, height: 28 }}
                    value={customStartDate}
                    onChange={(e) => setCustomStartDate(e.target.value)}
                  />
                  <span className="faint" style={{ fontSize: 11 }}>
                    to
                  </span>
                  <input
                    type="date"
                    className="dfx-input"
                    style={{ padding: "2px 6px", fontSize: 11.5, height: 28 }}
                    value={customEndDate}
                    onChange={(e) => setCustomEndDate(e.target.value)}
                  />
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* SECTION E: TRADE HISTORY TABLE */}
      <div className="panel" style={{ padding: 0, overflow: "hidden" }}>
        {isLoading ? (
          <div style={{ padding: 32, textAlign: "center" }} className="faint">
            Loading your trading journal…
          </div>
        ) : filteredTrades.length === 0 ? (
          <div className="empty-state" style={{ padding: "48px 24px" }}>
            <Receipt size={40} style={{ opacity: 0.5, marginBottom: 12 }} />
            <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 6 }}>
              {hasActiveFilters ? "No trades match your filters" : "No trades logged yet"}
            </h3>
            <p className="faint" style={{ maxWidth: 420, margin: "0 auto 18px", fontSize: 13.5 }}>
              {hasActiveFilters
                ? "Try adjusting your search criteria, pair selection, or date range."
                : "Log your first trade execution to start tracking confluences, psychology, and A+ setups."}
            </p>
            {hasActiveFilters ? (
              <button className="btn btn-ghost btn-sm" onClick={resetFilters}>
                <RotateCcw size={14} /> Clear All Filters
              </button>
            ) : (
              <button className="btn btn-primary btn-sm" onClick={() => setEditingTrade(null)}>
                <Plus size={15} /> Log Your First Trade
              </button>
            )}
          </div>
        ) : (
          <div className="dfx-table-wrap">
            <table className="dfx-table">
              <thead>
                <tr>
                  <th onClick={() => toggleSort("trade_date")} style={{ cursor: "pointer" }}>
                    Trade # & Date {sort.k === "trade_date" ? (sort.asc ? "↑" : "↓") : ""}
                  </th>
                  <th>Pair / Direction</th>
                  <th>Session</th>
                  <th>Grade</th>
                  <th>Confluences</th>
                  <th>Psychology</th>
                  <th onClick={() => toggleSort("pnl")} style={{ cursor: "pointer" }}>
                    Status &amp; PnL {sort.k === "pnl" ? (sort.asc ? "↑" : "↓") : ""}
                  </th>
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredTrades.map((t) => {
                  const snap = parseTradeSnapshot(t.notes);
                  const tradeNo = snap?.tradeNo || `TR-${t.id.slice(0, 4).toUpperCase()}`;
                  const grade = getTradeGrade(t);
                  const outcome = t.outcome || outcomeOf(t.pnl);
                  const isBuy = t.direction === "Buy" || t.direction === "Long";
                  const pnlNum = Number(t.pnl ?? 0);

                  const pnlFormatted = (() => {
                    const amount = money(Math.abs(pnlNum)).replace(/^[+-]/, "");
                    return outcome === "Win"
                      ? `+${amount}`
                      : outcome === "Loss"
                        ? `-${amount}`
                        : amount;
                  })();

                  const pnlColor =
                    outcome === "Win"
                      ? "#22C55E"
                      : outcome === "Loss"
                        ? "#EF4444"
                        : "var(--text-2)";

                  return (
                    <tr key={t.id}>
                      {/* Trade # & Date */}
                      <td>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <span
                            className="chip"
                            style={{
                              fontSize: 11,
                              fontWeight: 700,
                              background: "rgba(255, 255, 255, 0.06)",
                              fontFamily: "JetBrains Mono, monospace",
                            }}
                          >
                            {tradeNo}
                          </span>
                          <span className="mono" style={{ fontSize: 13, color: "var(--text-2)" }}>
                            {t.trade_date}
                          </span>
                        </div>
                      </td>

                      {/* Symbol & Direction Side */}
                      <td>
                        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          <span style={{ fontWeight: 700, fontSize: 13.5 }}>{t.symbol}</span>
                          <span
                            className={`chip ${isBuy ? "long" : "short"}`}
                            style={{ fontSize: 10.5, padding: "2px 7px", fontWeight: 700 }}
                          >
                            {isBuy ? "BUY" : "SELL"}
                          </span>
                        </div>
                      </td>

                      {/* Session */}
                      <td>
                        <span className="faint" style={{ fontSize: 13 }}>
                          {t.session || snap?.session || "—"}
                        </span>
                      </td>

                      {/* Grade Badge */}
                      <td>
                        <span
                          className={`grade-badge ${
                            grade === "A+"
                              ? "a-plus"
                              : grade === "A"
                                ? "a"
                                : grade === "B"
                                  ? "b"
                                  : grade === "C"
                                    ? "c"
                                    : "f"
                          }`}
                        >
                          {grade}
                        </span>
                      </td>

                      {/* Confluences */}
                      <td>
                        {snap ? (
                          (() => {
                            const confScore = Math.max(
                              0,
                              Math.min(5, Number(snap.checkedCount ?? 0)),
                            );
                            return (
                              <div className="confluence-rating">
                                <div
                                  className="confluence-dots"
                                  aria-label={`Confluences: ${confScore} of 5`}
                                >
                                  {[0, 1, 2, 3, 4].map((i) => (
                                    <span
                                      key={i}
                                      className={`confluence-dot ${
                                        i < confScore ? "filled" : "unfilled"
                                      }`}
                                    />
                                  ))}
                                </div>
                                <span className="confluence-score-text">
                                  {confScore}/5 matched
                                </span>
                              </div>
                            );
                          })()
                        ) : (
                          <span className="faint">—</span>
                        )}
                      </td>

                      {/* Psychology */}
                      <td>
                        <div style={{ display: "flex", gap: 4, flexWrap: "wrap", maxWidth: 160 }}>
                          {snap?.psychology && snap.psychology.length > 0 ? (
                            snap.psychology.slice(0, 2).map((em) => (
                              <span
                                key={em}
                                className="chip"
                                style={{
                                  fontSize: 10.5,
                                  padding: "2px 6px",
                                  background: "rgba(255, 255, 255, 0.05)",
                                }}
                              >
                                {em}
                              </span>
                            ))
                          ) : t.emotions ? (
                            <span className="chip" style={{ fontSize: 10.5, padding: "2px 6px" }}>
                              {t.emotions.split(",")[0]}
                            </span>
                          ) : (
                            <span className="faint">—</span>
                          )}
                        </div>
                      </td>

                      {/* Status & PnL */}
                      <td>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <span
                            className={`chip ${
                              outcome === "Win"
                                ? "win"
                                : outcome === "Loss"
                                  ? "loss"
                                  : outcome === "Breakeven"
                                    ? "be"
                                    : "tag"
                            }`}
                          >
                            {outcome}
                          </span>
                          <span
                            className="mono"
                            style={{
                              fontWeight: 700,
                              color: pnlColor,
                              fontSize: 13,
                            }}
                          >
                            {pnlFormatted}
                          </span>
                        </div>
                      </td>

                      {/* Actions */}
                      <td style={{ textAlign: "right" }}>
                        <div style={{ display: "inline-flex", gap: 4 }}>
                          <button
                            type="button"
                            className="icon-btn"
                            onClick={() => setViewingTrade(t)}
                            title="View Trade Details"
                            aria-label={`View trade ${t.symbol}`}
                          >
                            <Eye size={15} />
                          </button>
                          <button
                            type="button"
                            className="icon-btn"
                            onClick={() => setEditingTrade(t)}
                            title="Edit Trade"
                            aria-label={`Edit trade ${t.symbol}`}
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            type="button"
                            className="icon-btn"
                            onClick={() => {
                              if (
                                window.confirm(
                                  "Are you sure you want to delete this trade permanently?",
                                )
                              ) {
                                removeTrade.mutate(t.id, {
                                  onSuccess: () => toast.success("Trade deleted successfully"),
                                });
                              }
                            }}
                            title="Delete Trade"
                            aria-label={`Delete trade ${t.symbol}`}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      </ProGate>

      {/* ADD / EDIT TRADE MODAL */}
      {editingTrade !== undefined && (
        editingTrade ? (
          <EditTradeModal
            trade={editingTrade}
            onClose={() => setEditingTrade(undefined)}
          />
        ) : (
          <TradeFormModal
            totalExistingTrades={trades.length}
            onClose={() => setEditingTrade(undefined)}
          />
        )
      )}

      {/* VIEW TRADE DETAILS MODAL */}
      {viewingTrade && (
        <TradeViewModal
          trade={viewingTrade}
          onClose={() => setViewingTrade(null)}
          onEdit={() => {
            const current = viewingTrade;
            setViewingTrade(null);
            setEditingTrade(current);
          }}
        />
      )}
    </DashShell>
  );
}

// Full-featured Detailed Trade Details Viewer Modal (Organized into clear sections)
function TradeViewModal({
  trade,
  onClose,
  onEdit,
}: {
  trade: Trade;
  onClose: () => void;
  onEdit: () => void;
}) {
  const [signedBeforeList, setSignedBeforeList] = useState<string[]>([]);
  const [signedAfterList, setSignedAfterList] = useState<string[]>([]);
  const { data: accounts = [] } = useRows("accounts");
  const removeTrade = useRemove("trades");

  const snap: TradeChecklistSnapshot | null = useMemo(
    () => parseTradeSnapshot(trade.notes),
    [trade.notes],
  );

  const tradeNo = snap?.tradeNo || `TR-${trade.id.slice(0, 4).toUpperCase()}`;
  const grade = snap?.grade || (trade.setup?.includes("A+") ? "A+" : "A");
  const pnlNum = Number(trade.pnl ?? 0);
  const isBuy = trade.direction === "Buy" || trade.direction === "Long";
  const outcome = trade.outcome || outcomeOf(trade.pnl);
  const { slPips, tpPips } = getTradePips(trade);
  const accountName = accounts.find((a) => a.id === trade.account_id)?.name;

  const pnlFormatted = (() => {
    const amount = money(Math.abs(pnlNum)).replace(/^[+-]/, "");
    return outcome === "Win" ? `+${amount}` : outcome === "Loss" ? `-${amount}` : amount;
  })();

  const pnlColor = outcome === "Win" ? "#22C55E" : outcome === "Loss" ? "#EF4444" : "var(--text-2)";

  useEffect(() => {
    const resolveList = async (raws: string[], setter: (v: string[]) => void) => {
      const resolved = await Promise.all(
        raws.map(async (raw) => {
          if (!raw) return null;
          if (raw.startsWith("http") || raw.startsWith("data:")) return raw;
          try {
            const { data } = await supabase.storage
              .from("trade-screenshots")
              .createSignedUrl(raw, 3600);
            return data?.signedUrl ?? null;
          } catch {
            return null;
          }
        }),
      );
      setter(resolved.filter((u): u is string => Boolean(u)));
    };

    const beforeRaw = snap?.screenshotsBefore && snap.screenshotsBefore.length > 0
      ? snap.screenshotsBefore
      : snap?.screenshotBefore
        ? [snap.screenshotBefore]
        : trade.screenshot_url
          ? [trade.screenshot_url]
          : [];

    const afterRaw = snap?.screenshotsAfter && snap.screenshotsAfter.length > 0
      ? snap.screenshotsAfter
      : snap?.screenshotAfter
        ? [snap.screenshotAfter]
        : [];

    resolveList(beforeRaw, setSignedBeforeList);
    resolveList(afterRaw, setSignedAfterList);
  }, [trade.notes, trade.screenshot_url]);

  return (
    <div
      className="modal-back"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
      role="dialog"
      aria-modal="true"
    >
      <div className="modal" style={{ maxWidth: 780 }}>
        {/* Header */}
        <div className="modal-head">
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span
              className="chip"
              style={{
                fontSize: 12,
                fontWeight: 700,
                background: "rgba(255, 122, 24, 0.15)",
                color: "var(--flame-1)",
              }}
            >
              {tradeNo}
            </span>
            <h3 style={{ fontSize: 18, fontWeight: 700 }}>
              {trade.symbol} · {isBuy ? "BUY (Long)" : "SELL (Short)"}
            </h3>
            <span
              className={`grade-badge ${
                grade === "A+"
                  ? "a-plus"
                  : grade === "A"
                    ? "a"
                    : grade === "B"
                      ? "b"
                      : grade === "C"
                        ? "c"
                        : "f"
              }`}
            >
              {grade} GRADE
            </span>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close dialog">
            <X size={18} />
          </button>
        </div>

        {/* Content Body */}
        <div
          style={{
            maxHeight: "74vh",
            overflowY: "auto",
            display: "flex",
            flexDirection: "column",
            gap: 16,
            paddingRight: 4,
          }}
        >
          {/* SECTION 1: TRADE OVERVIEW */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))",
              gap: 10,
              padding: "14px 16px",
              background: "rgba(255, 255, 255, 0.03)",
              border: "1px solid var(--border)",
              borderRadius: "var(--radius-sm)",
            }}
          >
            <div>
              <div className="faint" style={{ fontSize: 10.5, textTransform: "uppercase" }}>
                Date
              </div>
              <div className="mono" style={{ fontSize: 13, marginTop: 2, fontWeight: 600 }}>
                {trade.trade_date}
              </div>
            </div>
            <div>
              <div className="faint" style={{ fontSize: 10.5, textTransform: "uppercase" }}>
                Entry Time
              </div>
              <div className="mono" style={{ fontSize: 13, marginTop: 2, fontWeight: 600 }}>
                {trade.entry_time || "—"}
              </div>
            </div>
            <div>
              <div className="faint" style={{ fontSize: 10.5, textTransform: "uppercase" }}>
                Session
              </div>
              <div style={{ fontSize: 13, marginTop: 2, fontWeight: 600 }}>
                {trade.session || snap?.session || "—"}
              </div>
            </div>
            <div>
              <div className="faint" style={{ fontSize: 10.5, textTransform: "uppercase" }}>
                Outcome
              </div>
              <div style={{ marginTop: 2 }}>
                <span
                  className={`chip ${
                    outcome === "Win"
                      ? "win"
                      : outcome === "Loss"
                        ? "loss"
                        : outcome === "Breakeven"
                          ? "be"
                          : "tag"
                  }`}
                  style={{ fontSize: 11 }}
                >
                  {snap?.outcomeDetailed || outcome}
                </span>
              </div>
            </div>
            <div>
              <div className="faint" style={{ fontSize: 10.5, textTransform: "uppercase" }}>
                PnL ($)
              </div>
              <div
                className="mono"
                style={{ fontSize: 14, fontWeight: 700, marginTop: 2, color: pnlColor }}
              >
                {pnlFormatted}
              </div>
            </div>
            <div>
              <div className="faint" style={{ fontSize: 10.5, textTransform: "uppercase" }}>
                PnL (%)
              </div>
              <div className="mono" style={{ fontSize: 13, marginTop: 2, fontWeight: 600 }}>
                {trade.pnl_percentage != null ? `${trade.pnl_percentage}%` : "—"}
              </div>
            </div>
            <div>
              <div className="faint" style={{ fontSize: 10.5, textTransform: "uppercase" }}>
                SL Pips
              </div>
              <div className="mono" style={{ fontSize: 13, marginTop: 2, fontWeight: 600 }}>
                {slPips != null ? `${slPips} pips` : "—"}
              </div>
            </div>
            <div>
              <div className="faint" style={{ fontSize: 10.5, textTransform: "uppercase" }}>
                TP Pips
              </div>
              <div className="mono" style={{ fontSize: 13, marginTop: 2, fontWeight: 600 }}>
                {tpPips != null ? `${tpPips} pips` : "—"}
              </div>
            </div>
            <div>
              <div className="faint" style={{ fontSize: 10.5, textTransform: "uppercase" }}>
                Planned R:R
              </div>
              <div
                className="mono"
                style={{ fontSize: 13, marginTop: 2, color: "var(--flame-1)", fontWeight: 700 }}
              >
                {trade.risk_reward_ratio ? `1:${Number(trade.risk_reward_ratio).toFixed(2)}` : "—"}
              </div>
            </div>
            <div>
              <div className="faint" style={{ fontSize: 10.5, textTransform: "uppercase" }}>
                Realized R:R
              </div>
              <div
                className="mono"
                style={{ fontSize: 13, marginTop: 2, color: "var(--win)", fontWeight: 700 }}
              >
                {snap?.actualRR != null
                  ? `1:${Number(snap.actualRR).toFixed(2)}`
                  : trade.risk_reward_ratio
                    ? `1:${Number(trade.risk_reward_ratio).toFixed(2)}`
                    : "—"}
              </div>
            </div>
            <div>
              <div className="faint" style={{ fontSize: 10.5, textTransform: "uppercase" }}>
                Closed Date &amp; Time
              </div>
              <div className="mono" style={{ fontSize: 12, marginTop: 2, fontWeight: 600 }}>
                {snap?.closedAt || trade.exit_time || "—"}
              </div>
            </div>
          </div>

          {/* SECTION 2: EXECUTION DETAILS */}
          <div className="panel form-sub-card" style={{ padding: "14px 16px" }}>
            <div
              style={{
                fontSize: 12,
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: 0.5,
                marginBottom: 10,
                color: "var(--flame-1)",
              }}
            >
              Execution Details
            </div>
            <div className="form-grid" style={{ gap: 12 }}>
              <div>
                <div className="faint" style={{ fontSize: 11, textTransform: "uppercase" }}>
                  Entry Price
                </div>
                <div className="mono" style={{ fontSize: 13, marginTop: 2, fontWeight: 600 }}>
                  {trade.entry_price ?? "—"}
                </div>
              </div>
              <div>
                <div className="faint" style={{ fontSize: 11, textTransform: "uppercase" }}>
                  Exit Price
                </div>
                <div className="mono" style={{ fontSize: 13, marginTop: 2, fontWeight: 600 }}>
                  {trade.exit_price ?? "—"}
                </div>
              </div>
              <div>
                <div className="faint" style={{ fontSize: 11, textTransform: "uppercase" }}>
                  Position Size
                </div>
                <div className="mono" style={{ fontSize: 13, marginTop: 2, fontWeight: 600 }}>
                  {trade.quantity ? `${trade.quantity} Lots` : "—"}
                </div>
              </div>
              <div>
                <div className="faint" style={{ fontSize: 11, textTransform: "uppercase" }}>
                  Risk Amount / %
                </div>
                <div className="mono" style={{ fontSize: 13, marginTop: 2, fontWeight: 600 }}>
                  {snap?.riskPercent
                    ? `${snap.riskPercent}%`
                    : trade.risk_amount
                      ? `$${trade.risk_amount}`
                      : "—"}
                </div>
              </div>
              <div>
                <div className="faint" style={{ fontSize: 11, textTransform: "uppercase" }}>
                  Stop Loss Price
                </div>
                <div className="mono" style={{ fontSize: 13, marginTop: 2, fontWeight: 600 }}>
                  {trade.stop_loss ? `${trade.stop_loss}` : "—"}
                </div>
              </div>
              <div>
                <div className="faint" style={{ fontSize: 11, textTransform: "uppercase" }}>
                  Take Profit Price
                </div>
                <div className="mono" style={{ fontSize: 13, marginTop: 2, fontWeight: 600 }}>
                  {trade.take_profit ? `${trade.take_profit}` : "—"}
                </div>
              </div>
              <div>
                <div className="faint" style={{ fontSize: 11, textTransform: "uppercase" }}>
                  Linked Account
                </div>
                <div style={{ fontSize: 13, marginTop: 2, fontWeight: 600 }}>
                  {accountName || "No account linked"}
                </div>
              </div>
              <div>
                <div className="faint" style={{ fontSize: 11, textTransform: "uppercase" }}>
                  Setup Name
                </div>
                <div style={{ fontSize: 13, marginTop: 2, fontWeight: 600 }}>
                  {trade.setup || "Standard Setup"}
                </div>
              </div>
            </div>
          </div>

          {/* SECTION 3: CONFLUENCE CHECKLIST SNAPSHOT */}
          {snap?.checklistItems && (
            <div className="panel form-sub-card" style={{ padding: "14px 16px" }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  marginBottom: 10,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    fontWeight: 700,
                    fontSize: 12.5,
                  }}
                >
                  <CheckSquare size={15} className="flame-icon" />
                  <span>Confluence Checklist ({snap.checklistName || "Checklist"})</span>
                </div>
                <span
                  className="chip"
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    color: snap.checkedCount === 5 ? "var(--win)" : "var(--flame-1)",
                  }}
                >
                  {snap.checkedCount}/{snap.totalRules} Confirmed
                </span>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {snap.checklistItems.map((item, idx) => (
                  <div
                    key={idx}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      fontSize: 12.5,
                      color: item.checked ? "var(--text-1)" : "var(--text-3)",
                    }}
                  >
                    <div
                      style={{
                        width: 18,
                        height: 18,
                        borderRadius: "50%",
                        background: item.checked ? "var(--flame-1)" : "rgba(255,255,255,0.06)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0,
                      }}
                    >
                      {item.checked && <CheckCircle2 size={13} color="#fff" />}
                    </div>
                    <span>{item.text}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SECTION 4: PSYCHOLOGY & MENTAL CLARITY */}
          {((snap?.psychology && snap.psychology.length > 0) || snap?.mindset) && (
            <div className="panel form-sub-card" style={{ padding: "14px 16px" }}>
              <div
                className="faint"
                style={{
                  fontSize: 11,
                  textTransform: "uppercase",
                  marginBottom: 8,
                  fontWeight: 700,
                }}
              >
                Psychology &amp; Mental Clarity
              </div>

              {snap?.mindset && (
                <div style={{ marginBottom: 10, display: "flex", alignItems: "center", gap: 8 }}>
                  <span className="faint" style={{ fontSize: 11.5 }}>
                    Clarity State:
                  </span>
                  <span
                    className="chip"
                    style={{
                      background:
                        snap.mindset === "Focused"
                          ? "rgba(16, 185, 129, 0.15)"
                          : "rgba(239, 68, 68, 0.15)",
                      color: snap.mindset === "Focused" ? "var(--win)" : "var(--loss)",
                      border:
                        snap.mindset === "Focused"
                          ? "1px solid rgba(16, 185, 129, 0.3)"
                          : "1px solid rgba(239, 68, 68, 0.3)",
                      fontSize: 12,
                      fontWeight: 700,
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 5,
                      padding: "3px 9px",
                      borderRadius: 8,
                    }}
                  >
                    {snap.mindset === "Focused" ? (
                      <Target size={13} />
                    ) : (
                      <HelpCircle size={13} />
                    )}
                    {snap.mindset}
                  </span>
                </div>
              )}

              {snap?.psychology && snap.psychology.length > 0 && (
                <div>
                  <div className="faint" style={{ fontSize: 10.5, marginBottom: 6 }}>
                    Pre-Trade Emotions:
                  </div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                    {snap.psychology.map((em) => (
                      <span
                        key={em}
                        className="chip"
                        style={{
                          background: "rgba(255, 61, 0, 0.12)",
                          color: "var(--flame-1)",
                          fontSize: 12,
                          fontWeight: 600,
                        }}
                      >
                        {em}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* SECTION 5: TRADE NOTES & OBSERVATIONS */}
          {(snap?.notes || (trade.notes && !trade.notes.startsWith("{"))) && (
            <div className="panel form-sub-card" style={{ padding: "14px 16px" }}>
              <div
                className="faint"
                style={{
                  fontSize: 11,
                  textTransform: "uppercase",
                  marginBottom: 6,
                  fontWeight: 700,
                }}
              >
                Trade Entry Rationale &amp; Notes
              </div>
              <p
                style={{
                  fontSize: 13,
                  color: "var(--text-2)",
                  whiteSpace: "pre-wrap",
                  lineHeight: 1.6,
                }}
              >
                {snap?.notes || trade.notes}
              </p>
            </div>
          )}

          {/* SECTION 5B: POST-TRADE EXECUTION REVIEW */}
          {snap?.reviewNotes && (
            <div
              className="panel form-sub-card"
              style={{
                padding: "14px 16px",
                border: "1px solid rgba(16, 185, 129, 0.3)",
                background: "rgba(16, 185, 129, 0.03)",
              }}
            >
              <div
                style={{
                  fontSize: 11,
                  textTransform: "uppercase",
                  marginBottom: 6,
                  fontWeight: 700,
                  color: "var(--win)",
                }}
              >
                Post-Trade Execution Review &amp; Lessons
              </div>
              <p
                style={{
                  fontSize: 13,
                  color: "var(--text-1)",
                  whiteSpace: "pre-wrap",
                  lineHeight: 1.6,
                }}
              >
                {snap.reviewNotes}
              </p>
            </div>
          )}

          {/* SECTION 6: BEFORE & AFTER PROOF SCREENSHOTS */}
          {(signedBeforeList.length > 0 || signedAfterList.length > 0) && (
            <div className="panel form-sub-card" style={{ padding: "14px 16px" }}>
              <div
                className="faint"
                style={{
                  fontSize: 11,
                  textTransform: "uppercase",
                  marginBottom: 10,
                  fontWeight: 700,
                }}
              >
                Trade Execution Evidence
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns:
                    signedBeforeList.length > 0 && signedAfterList.length > 0 ? "1fr 1fr" : "1fr",
                  gap: 14,
                }}
              >
                {signedBeforeList.length > 0 && (
                  <div>
                    <div
                      className="faint"
                      style={{
                        fontSize: 11,
                        textTransform: "uppercase",
                        marginBottom: 6,
                        letterSpacing: 0.5,
                      }}
                    >
                      Before Trade Screenshot(s)
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                      {signedBeforeList.map((url, i) => (
                        <a key={i} href={url} target="_blank" rel="noopener noreferrer">
                          <img
                            src={url}
                            alt={`Before Trade Chart ${i + 1}`}
                            style={{
                              width: "100%",
                              borderRadius: "var(--radius-sm)",
                              border: "1px solid var(--border)",
                              maxHeight: 240,
                              objectFit: "cover",
                            }}
                          />
                        </a>
                      ))}
                    </div>
                  </div>
                )}
                {signedAfterList.length > 0 && (
                  <div>
                    <div
                      className="faint"
                      style={{
                        fontSize: 11,
                        textTransform: "uppercase",
                        marginBottom: 6,
                        letterSpacing: 0.5,
                        color: "var(--win)",
                      }}
                    >
                      After Trade Screenshot(s)
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                      {signedAfterList.map((url, i) => (
                        <a key={i} href={url} target="_blank" rel="noopener noreferrer">
                          <img
                            src={url}
                            alt={`After Trade Chart ${i + 1}`}
                            style={{
                              width: "100%",
                              borderRadius: "var(--radius-sm)",
                              border: "1px solid rgba(52, 211, 153, 0.35)",
                              maxHeight: 240,
                              objectFit: "cover",
                            }}
                          />
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div
          className="modal-foot"
          style={{
            marginTop: 14,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <button
            type="button"
            className="btn btn-danger btn-sm"
            onClick={() => {
              if (window.confirm("Are you sure you want to delete this trade permanently?")) {
                removeTrade.mutate(trade.id, {
                  onSuccess: () => {
                    toast.success("Trade deleted successfully");
                    onClose();
                  },
                });
              }
            }}
          >
            <Trash2 size={14} /> Delete Trade
          </button>

          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
              Close
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={onEdit}
              style={{
                background: "linear-gradient(110deg, #FF3D00 0%, #FF006E 100%)",
                color: "#ffffff",
                border: "none",
                fontWeight: 700,
                padding: "0 18px",
                height: 36,
                borderRadius: 10,
                boxShadow: "0 3px 12px rgba(255, 61, 0, 0.35)",
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                cursor: "pointer",
              }}
            >
              <Pencil size={14} /> Edit Trade
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
