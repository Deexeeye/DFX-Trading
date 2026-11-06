// DFX TRADING – 3 MONTH FREE ACCESS
// Promotional period: November 2, 2026 – February 2, 2027
// Temporarily hide pricing, discounts, trial information and checkout.
// IMPORTANT: Restore the original subscription and pricing system
// only after receiving explicit approval from the project owner.

import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { Tag } from "lucide-react";
import { DashShell } from "@/components/dfx/DashShell";
import { ProGate } from "@/components/dfx/ProGate";
import { isFreePromotionActive } from "@/lib/promotional-config";

export const Route = createFileRoute("/_authenticated/coupons")({
  head: () => ({
    meta: [{ title: "Coupons — DFX" }, { name: "description", content: "Member discounts." }],
  }),
  component: Coupons,
});

const coupons = [
  {
    name: "Prop challenge discount",
    code: "DFX10",
    off: "10% off",
    desc: "Evaluation fees at partner prop firms.",
  },
  {
    name: "Charting platform",
    code: "DFXCHART",
    off: "1 month free",
    desc: "Premium charting for new subscribers.",
  },
  {
    name: "Market data feed",
    code: "DFXDATA",
    off: "15% off",
    desc: "Real-time futures data bundle.",
  },
];

function Coupons() {
  return (
    <DashShell
      title="Coupons"
      subtitle="Broker and data discounts for DFX members, applied automatically."
    >
      <ProGate featureName="Coupons">
        {isFreePromotionActive() ? (
          <div
            className="card"
            style={{
              maxWidth: 580,
              margin: "30px auto",
              padding: "36px 28px",
              textAlign: "center",
            }}
          >
            <div className="feat-icon" style={{ margin: "0 auto 16px" }}>
              <Tag size={20} color="#fff" />
            </div>
            <h3 style={{ fontSize: 20, marginBottom: 8, fontWeight: 700 }}>
              Member Discounts Paused
            </h3>
            <p className="muted" style={{ lineHeight: 1.6, fontSize: 14 }}>
              DFX Trading is currently operating under a 100% free promotional access period with no
              fees or subscription required. External broker discounts are paused during this
              promotion.
            </p>
          </div>
        ) : (
          <div className="grid-3">
            {coupons.map((c) => (
              <div key={c.code} className="card">
                <div className="feat-icon">
                  <Tag size={20} color="#fff" />
                </div>
                <h3>{c.name}</h3>
                <p>{c.desc}</p>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginTop: 18,
                  }}
                >
                  <span className="mono grad" style={{ fontWeight: 700 }}>
                    {c.off}
                  </span>
                  <button
                    className="btn btn-ghost btn-sm mono"
                    onClick={() => {
                      navigator.clipboard.writeText(c.code);
                      toast.success("Code copied");
                    }}
                  >
                    {c.code}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </ProGate>
    </DashShell>
  );
}
