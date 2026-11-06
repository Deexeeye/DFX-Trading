import { createFileRoute } from "@tanstack/react-router";
import { CreditCard } from "lucide-react";
import { DashShell } from "@/components/dfx/DashShell";
import { ProGate } from "@/components/dfx/ProGate";
import { useRows } from "@/lib/data";
import { computeStats, money } from "@/lib/trading";

export const Route = createFileRoute("/_authenticated/payouts")({
  head: () => ({
    meta: [
      { title: "Payouts — DFX" },
      { name: "description", content: "Track funded account profits." },
    ],
  }),
  component: Payouts,
});

function Payouts() {
  const { data: accounts = [] } = useRows("accounts");
  const { data: trades = [] } = useRows("trades");
  const funded = accounts.filter(
    (a) => a.account_type === "FTMO" || a.account_type === "Prop Account",
  );
  return (
    <DashShell
      title="Payouts"
      subtitle="Profit available on your funded accounts (assumes an 80% profit split)."
    >
      <ProGate featureName="Payouts">
        <div className="panel">
          {funded.length === 0 ? (
            <div className="empty-state">
              <CreditCard />
              <p>Add an FTMO or Prop Account in My Portfolio to track payouts.</p>
            </div>
          ) : (
            <div className="dfx-table-wrap">
              <table className="dfx-table">
                <thead>
                  <tr>
                    <th>Account</th>
                    <th>Type</th>
                    <th>Profit</th>
                    <th>Est. payout (80%)</th>
                  </tr>
                </thead>
                <tbody>
                  {funded.map((a) => {
                    const p = computeStats(trades.filter((t) => t.account_id === a.id)).totalPnl;
                    return (
                      <tr key={a.id}>
                        <td>{a.name}</td>
                        <td className="muted">{a.account_type}</td>
                        <td className={`mono ${p >= 0 ? "stat-pos" : "stat-neg"}`}>{money(p)}</td>
                        <td className="mono">{money(Math.max(0, p * 0.8), false)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </ProGate>
    </DashShell>
  );
}
