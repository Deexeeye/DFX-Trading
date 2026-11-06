import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { DashShell } from "@/components/dfx/DashShell";
import { ProGate } from "@/components/dfx/ProGate";
import { money } from "@/lib/trading";

export const Route = createFileRoute("/_authenticated/calculator")({
  head: () => ({
    meta: [
      { title: "Position Calculator — DFX" },
      { name: "description", content: "Size every trade to your risk tolerance." },
    ],
  }),
  component: Calc,
});

function Calc() {
  const [v, setV] = useState({
    balance: "5000",
    risk: "1",
    stop: "15",
    target: "30",
    contract: "10",
  });
  const n = (k: keyof typeof v) => Number(v[k]) || 0;
  const riskAmt = (n("balance") * n("risk")) / 100;
  const dist = Math.abs(n("stop"));
  const units = dist ? riskAmt / dist : 0;
  const lots = n("contract") ? units / n("contract") : 0;
  const reward = Math.abs(n("target")) * units;
  const rr = dist ? Math.abs(n("target")) / dist : 0;
  const f = (k: keyof typeof v, l: string) => (
    <div className="field">
      <label>{l}</label>
      <input
        className="dfx-input"
        type="number"
        step="any"
        value={v[k]}
        onChange={(e) => setV({ ...v, [k]: e.target.value })}
      />
    </div>
  );
  const out = (l: string, val: string, cls = "") => (
    <div className="stat-card">
      <div className={`stat-val ${cls}`} style={{ fontSize: 24 }}>
        {val}
      </div>
      <div className="stat-lbl">{l}</div>
    </div>
  );
  return (
    <DashShell
      title="Position Calculator"
      subtitle="Size every trade to your risk tolerance before you click buy."
    >
      <ProGate featureName="Position Calculator">
        <div className="dash-lower">
          <div className="panel">
            <h4>Inputs</h4>
            <div className="form-grid">
              {f("balance", "Account balance")}
              {f("risk", "Risk %")}
              {f("contract", "Contract size")}
              {f("stop", "Stop loss")}
              {f("target", "Take profit")}
            </div>
          </div>
          <div className="stat-grid calc-stat-grid">
            {out("Risk amount", money(riskAmt, false))}
            {out(
              "Position size (units)",
              units.toLocaleString("en-US", { maximumFractionDigits: 2 }),
            )}
            {out("Lots", lots.toFixed(2))}
            {out("Risk:Reward", `1:${rr.toFixed(2)}`)}
            {out("Potential reward", money(reward, false), "stat-pos")}
            {out("Stop distance", dist.toLocaleString("en-US", { maximumFractionDigits: 5 }))}
          </div>
        </div>
      </ProGate>
    </DashShell>
  );
}
