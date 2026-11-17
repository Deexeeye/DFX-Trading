import React, { useState, useEffect, useCallback } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { CreditCard, LayoutDashboard, Receipt, Plus, Download, Sparkles } from "lucide-react";
import { DashShell } from "@/components/dfx/DashShell";
import { ProGate } from "@/components/dfx/ProGate";
import { PayoutsDashboardTab } from "@/components/dfx/payouts/PayoutsDashboardTab";
import { PayoutJournalTab } from "@/components/dfx/payouts/PayoutJournalTab";
import type { PayoutRecord } from "@/components/dfx/payouts/types";
import { loadPayouts, exportPayoutsCsv } from "@/components/dfx/payouts/payouts-storage";
import "@/components/dfx/payouts/payouts.css";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/payouts")({
  head: () => ({
    meta: [
      { title: "Payouts — DFX Trading" },
      { name: "description", content: "Institutional prop firm payout management, profit splits, and withdrawal telemetry." },
    ],
  }),
  component: PayoutsPage,
});

function PayoutsPage() {
  const [activeTab, setActiveTab] = useState<"dashboard" | "journal">("dashboard");
  const [payouts, setPayouts] = useState<PayoutRecord[]>([]);
  const [loading, setLoading] = useState(true);

  // Load payouts
  const reloadData = useCallback(async () => {
    try {
      const data = await loadPayouts();
      setPayouts(data);
    } catch (err) {
      console.error("Error loading payouts:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reloadData();

    const handleUpdate = (e: Event) => {
      const custom = e as CustomEvent<PayoutRecord[]>;
      if (custom.detail) {
        setPayouts(custom.detail);
      } else {
        reloadData();
      }
    };

    window.addEventListener("dfx-payouts-updated", handleUpdate);
    return () => window.removeEventListener("dfx-payouts-updated", handleUpdate);
  }, [reloadData]);

  const handleExportCsv = () => {
    if (payouts.length === 0) {
      toast.error("No payout records to export.");
      return;
    }
    exportPayoutsCsv(payouts);
    toast.success(`Exported ${payouts.length} payout records to CSV`);
  };

  return (
    <DashShell
      title="Payout Management"
      subtitle="Track prop firm withdrawals, profit splits, and funded account performance telemetry."
    >
      <ProGate featureName="Payouts">
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          {/* Top Bar with Tabs and Quick Actions */}
          <div className="payouts-nav-card">
            <div className="payouts-nav-tabs">
              <button
                type="button"
                className={`payouts-tab-btn ${activeTab === "dashboard" ? "active" : ""}`}
                onClick={() => setActiveTab("dashboard")}
              >
                <LayoutDashboard size={15} />
                <span>Dashboard</span>
              </button>
              <button
                type="button"
                className={`payouts-tab-btn ${activeTab === "journal" ? "active" : ""}`}
                onClick={() => setActiveTab("journal")}
              >
                <Receipt size={15} />
                <span>Payout Journal</span>
                <span
                  style={{
                    fontSize: 11,
                    background: activeTab === "journal" ? "rgba(255,255,255,0.25)" : "rgba(255,255,255,0.08)",
                    padding: "1px 6px",
                    borderRadius: 10,
                    fontWeight: 700,
                  }}
                >
                  {payouts.length}
                </span>
              </button>
            </div>

            <div className="payouts-header-actions">
              <button
                type="button"
                className="payouts-btn-secondary"
                onClick={handleExportCsv}
                title="Export all payouts to CSV"
              >
                <Download size={14} /> Export CSV
              </button>
              <button
                type="button"
                className="payouts-btn-primary"
                onClick={() => setActiveTab("journal")}
                title="Add a new payout record"
              >
                <Plus size={15} /> Add Payout
              </button>
            </div>
          </div>

          {/* Tab Content */}
          {activeTab === "dashboard" ? (
            <PayoutsDashboardTab
              payouts={payouts}
              onNavigateToJournal={() => setActiveTab("journal")}
              onAddPayout={() => setActiveTab("journal")}
            />
          ) : (
            <PayoutJournalTab
              payouts={payouts}
              onPayoutsChanged={(updated) => setPayouts(updated)}
            />
          )}
        </div>
      </ProGate>
    </DashShell>
  );
}
