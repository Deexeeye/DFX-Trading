import React, { useState, useMemo } from "react";
import {
  Plus,
  Download,
  Search,
  Edit2,
  Trash2,
  X,
  Check,
  CreditCard,
  Building2,
  AlertCircle,
} from "lucide-react";
import type { PayoutRecord, PayoutStatus, PaymentMethod, PayoutsFilterState } from "./types";
import { savePayout, deletePayout, exportPayoutsCsv } from "./payouts-storage";
import { money } from "@/lib/trading";
import { toast } from "sonner";

interface PayoutJournalTabProps {
  payouts: PayoutRecord[];
  onPayoutsChanged: (updated: PayoutRecord[]) => void;
}

const COMMON_PROP_FIRMS = [
  "FTMO",
  "Funding Pips",
  "The Funded Trader",
  "Apex Trader Funding",
  "E8 Funding",
  "Topstep",
  "MyFundedFX",
  "Alpha Capital",
  "Other",
];

const PAYMENT_METHODS: PaymentMethod[] = ["Rise", "Crypto", "Bank Transfer", "Deel", "Other"];

const STATUS_OPTIONS: PayoutStatus[] = ["Pending", "Approved", "Processing", "Paid", "Rejected"];

export function PayoutJournalTab({ payouts = [], onPayoutsChanged }: PayoutJournalTabProps) {
  // Filters
  const [filters, setFilters] = useState<PayoutsFilterState>({
    search: "",
    propFirm: "all",
    month: "all",
    status: "all",
  });

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPayout, setEditingPayout] = useState<PayoutRecord | null>(null);

  // Form State
  const [formFirm, setFormFirm] = useState("FTMO");
  const [formAccountName, setFormAccountName] = useState("");
  const [formAccountSize, setFormAccountSize] = useState(100000);
  const [formAmount, setFormAmount] = useState<number | "">(5000);
  const [formSplit, setFormSplit] = useState(80);
  const [formRequestDate, setFormRequestDate] = useState(() => new Date().toISOString().split("T")[0]!);
  const [formPaymentDate, setFormPaymentDate] = useState("");
  const [formStatus, setFormStatus] = useState<PayoutStatus>("Paid");
  const [formMethod, setFormMethod] = useState<PaymentMethod>("Rise");
  const [formReference, setFormReference] = useState("");
  const [formNotes, setFormNotes] = useState("");

  // Live Auto-Calculated Final Payout Amount
  const computedFinalPayout = useMemo(() => {
    const gross = Number(formAmount) || 0;
    const split = Number(formSplit) || 80;
    return Math.round((gross * split) / 100);
  }, [formAmount, formSplit]);

  // Unique Prop Firms for Filter Dropdown
  const uniqueFirms = useMemo(() => {
    const set = new Set<string>();
    payouts.forEach((p) => {
      if (p.prop_firm) set.add(p.prop_firm);
    });
    return Array.from(set).sort();
  }, [payouts]);

  // Unique Months for Filter Dropdown
  const uniqueMonths = useMemo(() => {
    const set = new Set<string>();
    payouts.forEach((p) => {
      if (p.request_date) set.add(p.request_date.slice(0, 7));
    });
    return Array.from(set).sort().reverse();
  }, [payouts]);

  // Filtered Payouts
  const filteredPayouts = useMemo(() => {
    return payouts.filter((p) => {
      if (filters.propFirm !== "all" && p.prop_firm !== filters.propFirm) return false;
      if (filters.status !== "all" && p.status !== filters.status) return false;
      if (filters.month !== "all" && !p.request_date.startsWith(filters.month)) return false;

      if (filters.search.trim()) {
        const q = filters.search.toLowerCase().trim();
        const matchesFirm = p.prop_firm.toLowerCase().includes(q);
        const matchesAccount = p.account_name.toLowerCase().includes(q);
        const matchesRef = (p.reference || "").toLowerCase().includes(q);
        const matchesNotes = (p.notes || "").toLowerCase().includes(q);
        if (!matchesFirm && !matchesAccount && !matchesRef && !matchesNotes) return false;
      }

      return true;
    });
  }, [payouts, filters]);

  // Open Modal for Add
  const handleOpenAdd = () => {
    setEditingPayout(null);
    setFormFirm("FTMO");
    setFormAccountName("FTMO 100K Swing");
    setFormAccountSize(100000);
    setFormAmount(5000);
    setFormSplit(80);
    setFormRequestDate(new Date().toISOString().split("T")[0]!);
    setFormPaymentDate(new Date().toISOString().split("T")[0]!);
    setFormStatus("Paid");
    setFormMethod("Rise");
    setFormReference("");
    setFormNotes("");
    setIsModalOpen(true);
  };

  // Open Modal for Edit
  const handleOpenEdit = (record: PayoutRecord) => {
    setEditingPayout(record);
    setFormFirm(record.prop_firm);
    setFormAccountName(record.account_name);
    setFormAccountSize(record.account_size);
    setFormAmount(record.amount);
    setFormSplit(record.profit_split);
    setFormRequestDate(record.request_date);
    setFormPaymentDate(record.payment_date || "");
    setFormStatus(record.status);
    setFormMethod(record.method);
    setFormReference(record.reference || "");
    setFormNotes(record.notes || "");
    setIsModalOpen(true);
  };

  // Save Payout Handler
  const handleSavePayout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formFirm.trim()) {
      toast.error("Please provide a prop firm name.");
      return;
    }
    if (!formAmount || Number(formAmount) <= 0) {
      toast.error("Please enter a valid gross profit amount.");
      return;
    }

    const payload: PayoutRecord = {
      id: editingPayout ? editingPayout.id : `payout-${Date.now()}`,
      prop_firm: formFirm.trim(),
      account_name: formAccountName.trim() || `${formFirm} Account`,
      account_size: Number(formAccountSize) || 100000,
      amount: Number(formAmount),
      profit_split: Number(formSplit),
      payout_amount: computedFinalPayout,
      request_date: formRequestDate,
      payment_date: formPaymentDate || undefined,
      status: formStatus,
      method: formMethod,
      reference: formReference.trim() || undefined,
      notes: formNotes.trim() || undefined,
    };

    const updated = await savePayout(payload);
    onPayoutsChanged(updated);
    setIsModalOpen(false);
    toast.success(editingPayout ? "Payout updated successfully" : "New payout logged successfully");
  };

  // Delete Payout Handler
  const handleDeletePayout = async (id: string) => {
    if (window.confirm("Are you sure you want to delete this payout record?")) {
      const updated = await deletePayout(id);
      onPayoutsChanged(updated);
      toast.info("Payout record deleted");
    }
  };

  // Export CSV Handler
  const handleExportCsv = () => {
    if (filteredPayouts.length === 0) {
      toast.error("No payout records to export.");
      return;
    }
    exportPayoutsCsv(filteredPayouts);
    toast.success(`Exported ${filteredPayouts.length} payout records to CSV`);
  };

  return (
    <div className="payouts-container">
      {/* 1. Action Bar & Title */}
      <div className="payouts-nav-card">
        <div>
          <h2 style={{ fontSize: 16, fontWeight: 700, margin: "0 0 2px" }}>
            Payout Journal & Withdrawals
          </h2>
          <span style={{ fontSize: 12, color: "var(--dfx-payout-text-muted)" }}>
            Showing {filteredPayouts.length} of {payouts.length} logged payout transactions
          </span>
        </div>

        <div className="payouts-header-actions">
          <button
            type="button"
            className="payouts-btn-secondary"
            onClick={handleExportCsv}
            title="Download CSV report of current payouts"
          >
            <Download size={15} /> Export CSV
          </button>
          <button
            type="button"
            className="payouts-btn-primary"
            onClick={handleOpenAdd}
            title="Log a new prop firm payout"
          >
            <Plus size={16} /> Add Payout
          </button>
        </div>
      </div>

      {/* 2. Journal Filter Bar */}
      <div className="payouts-journal-card">
        <div className="payouts-filters-row">
          <div className="payouts-search-box">
            <Search size={15} color="var(--dfx-payout-text-muted)" />
            <input
              type="text"
              placeholder="Search firm, account, TXID..."
              value={filters.search}
              onChange={(e) => setFilters({ ...filters, search: e.target.value })}
            />
          </div>

          <div className="payouts-select-group">
            {/* Prop Firm Dropdown */}
            <select
              className="payouts-select"
              value={filters.propFirm}
              onChange={(e) => setFilters({ ...filters, propFirm: e.target.value })}
            >
              <option value="all">All Firms ({uniqueFirms.length})</option>
              {uniqueFirms.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>

            {/* Month Dropdown */}
            <select
              className="payouts-select"
              value={filters.month}
              onChange={(e) => setFilters({ ...filters, month: e.target.value })}
            >
              <option value="all">All Months</option>
              {uniqueMonths.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>

            {/* Status Dropdown */}
            <select
              className="payouts-select"
              value={filters.status}
              onChange={(e) => setFilters({ ...filters, status: e.target.value })}
            >
              <option value="all">All Status</option>
              {STATUS_OPTIONS.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* 3. Payouts Table */}
        {filteredPayouts.length === 0 ? (
          <div style={{ padding: 48, textAlign: "center", color: "var(--dfx-payout-text-muted)" }}>
            <AlertCircle size={32} style={{ margin: "0 auto 12px", opacity: 0.6 }} />
            <p>No payout records match the selected search and filter criteria.</p>
          </div>
        ) : (
          <div className="payouts-table-wrap">
            <table className="payouts-table">
              <thead>
                <tr>
                  <th>Prop Firm</th>
                  <th>Account Name</th>
                  <th>Account Size</th>
                  <th>Gross Amount</th>
                  <th>Split</th>
                  <th>Final Payout</th>
                  <th>Request Date</th>
                  <th>Payment Date</th>
                  <th>Method</th>
                  <th>Status</th>
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredPayouts.map((p) => {
                  const statusLower = p.status.toLowerCase();
                  return (
                    <tr key={p.id}>
                      <td style={{ fontWeight: 700 }}>{p.prop_firm}</td>
                      <td>{p.account_name}</td>
                      <td className="mono">${Math.round(p.account_size / 1000)}k</td>
                      <td className="mono">{money(p.amount)}</td>
                      <td className="mono">{p.profit_split}%</td>
                      <td className="mono" style={{ fontWeight: 700, color: "#FF3D00" }}>
                        {money(p.payout_amount)}
                      </td>
                      <td className="mono">{p.request_date}</td>
                      <td className="mono">{p.payment_date || "—"}</td>
                      <td>{p.method}</td>
                      <td>
                        <span className={`payout-status-badge ${statusLower}`}>
                          {p.status}
                        </span>
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <div style={{ display: "inline-flex", gap: 4 }}>
                          <button
                            type="button"
                            className="payouts-action-btn"
                            onClick={() => handleOpenEdit(p)}
                            title="Edit payout"
                          >
                            <Edit2 size={14} />
                          </button>
                          <button
                            type="button"
                            className="payouts-action-btn delete"
                            onClick={() => handleDeletePayout(p.id)}
                            title="Delete payout"
                          >
                            <Trash2 size={14} />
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

      {/* 4. Add / Edit Payout Modal */}
      {isModalOpen && (
        <div className="payouts-modal-backdrop" onClick={() => setIsModalOpen(false)}>
          <div className="payouts-modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="payouts-modal-header">
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 9,
                    background: "linear-gradient(110deg, #FF3D00 0%, #FF006E 100%)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "#FFFFFF",
                  }}
                >
                  <CreditCard size={18} />
                </div>
                <div>
                  <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>
                    {editingPayout ? "Edit Payout Record" : "Add New Prop Firm Payout"}
                  </h3>
                  <span style={{ fontSize: 12, color: "var(--dfx-payout-text-muted)" }}>
                    Profit split and final payout amount calculated live
                  </span>
                </div>
              </div>

              <button
                type="button"
                className="payouts-action-btn"
                onClick={() => setIsModalOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSavePayout}>
              <div className="payouts-modal-body">
                {/* Prop Firm & Account Name */}
                <div className="payouts-form-grid-2">
                  <div className="payouts-form-group">
                    <label className="payouts-form-label">Prop Firm</label>
                    <input
                      type="text"
                      className="payouts-form-input"
                      placeholder="e.g. FTMO, Funding Pips"
                      list="prop-firm-list"
                      value={formFirm}
                      onChange={(e) => setFormFirm(e.target.value)}
                      required
                    />
                    <datalist id="prop-firm-list">
                      {COMMON_PROP_FIRMS.map((f) => (
                        <option key={f} value={f} />
                      ))}
                    </datalist>
                  </div>

                  <div className="payouts-form-group">
                    <label className="payouts-form-label">Account Name / ID</label>
                    <input
                      type="text"
                      className="payouts-form-input"
                      placeholder="e.g. 100K Swing #4029"
                      value={formAccountName}
                      onChange={(e) => setFormAccountName(e.target.value)}
                      required
                    />
                  </div>
                </div>

                {/* Account Size & Gross Amount */}
                <div className="payouts-form-grid-2">
                  <div className="payouts-form-group">
                    <label className="payouts-form-label">Account Size ($)</label>
                    <select
                      className="payouts-form-select"
                      value={formAccountSize}
                      onChange={(e) => setFormAccountSize(Number(e.target.value))}
                    >
                      <option value={10000}>$10,000</option>
                      <option value={25000}>$25,000</option>
                      <option value={50000}>$50,000</option>
                      <option value={100000}>$100,000</option>
                      <option value={200000}>$200,000</option>
                      <option value={300000}>$300,000</option>
                    </select>
                  </div>

                  <div className="payouts-form-group">
                    <label className="payouts-form-label">Gross Profit Amount ($)</label>
                    <input
                      type="number"
                      step="any"
                      className="payouts-form-input"
                      placeholder="e.g. 5000"
                      value={formAmount}
                      onChange={(e) => setFormAmount(e.target.value === "" ? "" : Number(e.target.value))}
                      required
                    />
                  </div>
                </div>

                {/* Profit Split Slider & Percentage */}
                <div className="payouts-form-group">
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <label className="payouts-form-label">Profit Split</label>
                    <span className="mono" style={{ fontWeight: 700, color: "#FF3D00" }}>
                      {formSplit}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={50}
                    max={100}
                    step={5}
                    value={formSplit}
                    onChange={(e) => setFormSplit(Number(e.target.value))}
                    style={{ accentColor: "#FF3D00", cursor: "pointer" }}
                  />
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "var(--dfx-payout-text-muted)" }}>
                    <span>50%</span>
                    <span>80% (Standard)</span>
                    <span>90% (Scaled)</span>
                    <span>100%</span>
                  </div>
                </div>

                {/* Auto-Calculated Final Payout Box */}
                <div className="payouts-computed-box">
                  <div>
                    <span className="payouts-computed-title">Final Payout Amount (Net)</span>
                    <div style={{ fontSize: 11, color: "var(--dfx-payout-text-muted)", marginTop: 2 }}>
                      Gross ${Number(formAmount || 0).toLocaleString()} × {formSplit}% Split
                    </div>
                  </div>
                  <div className="payouts-computed-val mono">
                    {money(computedFinalPayout)}
                  </div>
                </div>

                {/* Dates: Request Date & Payment Date */}
                <div className="payouts-form-grid-2">
                  <div className="payouts-form-group">
                    <label className="payouts-form-label">Request Date</label>
                    <input
                      type="date"
                      className="payouts-form-input"
                      value={formRequestDate}
                      onChange={(e) => setFormRequestDate(e.target.value)}
                      required
                    />
                  </div>

                  <div className="payouts-form-group">
                    <label className="payouts-form-label">Payment Date (Optional)</label>
                    <input
                      type="date"
                      className="payouts-form-input"
                      value={formPaymentDate}
                      onChange={(e) => setFormPaymentDate(e.target.value)}
                    />
                  </div>
                </div>

                {/* Status & Method */}
                <div className="payouts-form-grid-2">
                  <div className="payouts-form-group">
                    <label className="payouts-form-label">Payout Status</label>
                    <select
                      className="payouts-form-select"
                      value={formStatus}
                      onChange={(e) => setFormStatus(e.target.value as PayoutStatus)}
                    >
                      {STATUS_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="payouts-form-group">
                    <label className="payouts-form-label">Payment Method</label>
                    <select
                      className="payouts-form-select"
                      value={formMethod}
                      onChange={(e) => setFormMethod(e.target.value as PaymentMethod)}
                    >
                      {PAYMENT_METHODS.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Reference / TXID */}
                <div className="payouts-form-group">
                  <label className="payouts-form-label">Reference / TXID / Wire ID</label>
                  <input
                    type="text"
                    className="payouts-form-input"
                    placeholder="e.g. RISE-TX-991204 or USDT Hash"
                    value={formReference}
                    onChange={(e) => setFormReference(e.target.value)}
                  />
                </div>

                {/* Notes */}
                <div className="payouts-form-group">
                  <label className="payouts-form-label">Notes</label>
                  <input
                    type="text"
                    className="payouts-form-input"
                    placeholder="e.g. Cycle milestone completed, scaling reward"
                    value={formNotes}
                    onChange={(e) => setFormNotes(e.target.value)}
                  />
                </div>
              </div>

              {/* Modal Footer */}
              <div className="payouts-modal-footer">
                <button
                  type="button"
                  className="payouts-btn-secondary"
                  onClick={() => setIsModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="payouts-btn-primary">
                  <Check size={14} /> {editingPayout ? "Update Payout" : "Save Payout"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
