import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { RotateCcw, Calculator as CalcIcon, Shield, Target } from "lucide-react";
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

const defaultValues = {
  balance: "10000",
  risk: "1",
  stop: "15",
  target: "30",
  contract: "10",
};

const riskPresets = ["0.25", "0.5", "1", "1.5", "2"];
const balancePresets = ["5000", "10000", "25000", "50000", "100000"];

function Calc() {
  const [v, setV] = useState(defaultValues);
  const n = (k: keyof typeof v) => Number(v[k]) || 0;
  const riskAmt = (n("balance") * n("risk")) / 100;
  const dist = Math.abs(n("stop"));
  const units = dist ? riskAmt / dist : 0;
  const lots = n("contract") ? units / n("contract") : 0;
  const reward = Math.abs(n("target")) * units;
  const rr = dist ? Math.abs(n("target")) / dist : 0;

  const f = (k: keyof typeof v, l: string, presets?: string[]) => (
    <div className="field">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
        <label style={{ fontSize: 12, fontWeight: 600 }}>{l}</label>
      </div>
      <input
        className="dfx-input"
        type="number"
        step="any"
        value={v[k]}
        onChange={(e) => setV({ ...v, [k]: e.target.value })}
        style={{ height: 38 }}
      />
      {presets && (
        <div style={{ display: "flex", gap: 5, marginTop: 6, flexWrap: "wrap" }}>
          {presets.map((p) => (
            <button
              key={p}
              type="button"
              className={`pill ${v[k] === p ? "active" : ""}`}
              onClick={() => setV({ ...v, [k]: p })}
              style={{ padding: "3px 8px", fontSize: 11, borderRadius: 6 }}
            >
              {k === "risk" ? `${p}%` : `$${Number(p).toLocaleString()}`}
            </button>
          ))}
        </div>
      )}
    </div>
  );

  const out = (l: string, val: string, cls = "", subtitle?: string) => (
    <div className="stat-card" style={{ padding: "12px 14px", borderRadius: 12 }}>
      <div className={`stat-val ${cls}`} style={{ fontSize: "clamp(18px, 2vw, 24px)", fontWeight: 700 }}>
        {val}
      </div>
      <div className="stat-lbl" style={{ fontSize: 11.5, marginTop: 2 }}>{l}</div>
      {subtitle && <div className="faint" style={{ fontSize: 10.5, marginTop: 2 }}>{subtitle}</div>}
    </div>
  );

  return (
    <DashShell
      title="Position Calculator"
      subtitle="Size every trade to your risk tolerance before you click buy."
      actions={
        <button
          type="button"
          className="btn btn-ghost btn-xs"
          onClick={() => setV(defaultValues)}
          style={{ display: "flex", alignItems: "center", gap: 4 }}
        >
          <RotateCcw size={13} /> Reset
        </button>
      }
    >
      <ProGate featureName="Position Calculator">
        <div className="dash-lower" style={{ gap: 14 }}>
          <div className="panel">
            <div className="panel-head" style={{ marginBottom: 12 }}>
              <h4 style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <CalcIcon size={16} style={{ color: "var(--flame-1)" }} /> Position Inputs
              </h4>
            </div>
            <div className="form-grid" style={{ gap: 12 }}>
              {f("balance", "Account balance ($)", balancePresets)}
              {f("risk", "Risk percentage (%)", riskPresets)}
              {f("contract", "Contract size (units per lot)")}
              {f("stop", "Stop loss distance (pips/points)")}
              {f("target", "Take profit distance (pips/points)")}
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div className="stat-grid calc-stat-grid" style={{ gridTemplateColumns: "repeat(2, 1fr)", gap: 10, marginBottom: 0 }}>
              {out("Risk amount", money(riskAmt, false), "stat-neg", `${v.risk}% of capital`)}
              {out("Potential reward", money(reward, false), "stat-pos", `Based on ${v.target} target`)}
              {out("Position size", units.toLocaleString("en-US", { maximumFractionDigits: 2 }), "", "Total units")}
              {out("Lots to execute", lots.toFixed(2), "", `${v.contract} contract scale`)}
              {out("Risk:Reward", `1:${rr.toFixed(2)}`, rr >= 2 ? "stat-pos" : "", "Confluence ratio")}
              {out("Stop distance", dist.toLocaleString("en-US", { maximumFractionDigits: 2 }), "", "Points / pips")}
            </div>

            {/* Confluence advice pill */}
            <div
              style={{
                padding: "10px 14px",
                borderRadius: 10,
                background: rr >= 2 ? "rgba(34, 197, 94, 0.08)" : "rgba(255, 122, 24, 0.08)",
                border: rr >= 2 ? "1px solid rgba(34, 197, 94, 0.2)" : "1px solid rgba(255, 122, 24, 0.2)",
                display: "flex",
                alignItems: "center",
                gap: 8,
                fontSize: 12,
              }}
            >
              {rr >= 2 ? (
                <>
                  <Target size={15} style={{ color: "var(--win)", flexShrink: 0 }} />
                  <span><strong>Optimal R:R ({`1:${rr.toFixed(2)}`})</strong> — Setup meets high expectancy confluence.</span>
                </>
              ) : (
                <>
                  <Shield size={15} style={{ color: "var(--flame-1)", flexShrink: 0 }} />
                  <span><strong>Risk Check ({`1:${rr.toFixed(2)}`})</strong> — Consider adjusting target for at least 1:2 R:R.</span>
                </>
              )}
            </div>
          </div>
        </div>
      </ProGate>
    </DashShell>
  );
}
