// DFX TRADING – 3 MONTH FREE ACCESS
// Promotional period: November 2, 2026 – February 2, 2027
// Temporarily hide pricing, discounts, trial information and checkout.
// IMPORTANT: Restore the original subscription and pricing system
// only after receiving explicit approval from the project owner.

import { Link, useNavigate } from "@tanstack/react-router";
import { useSubscription } from "@/lib/subscription";
import { useUser } from "@/lib/data";
import { Check, Sparkles } from "lucide-react";
import { isFreePromotionActive } from "@/lib/promotional-config";

export const PLANS = [
  {
    tier: "Starter",
    amt: "$3.99",
    per: "/mo",
    desc: "For traders getting their first journal habit in place.",
    feats: ["Daily Journal", "Trading Journal", "Position Calculator"],
    cta: "Start 7-day free trial",
    hi: false,
  },
  {
    tier: "Pro",
    amt: "$9.99",
    per: "/mo",
    desc: "Full analytics, unlimited history, every tool unlocked.",
    feats: [
      "Everything in Starter",
      "Full Analytics suite",
      "Unlimited history",
      "Economic Calendar",
    ],
    cta: "Start 7-day free trial",
    hi: true,
  },
  {
    tier: "Annual",
    amt: "$19.99",
    per: "/year",
    desc: "Every Pro feature, billed once a year for committed traders.",
    feats: ["Everything in Pro", "Multi-account Portfolio", "Priority support"],
    cta: "Start 7-day free trial",
    hi: false,
  },
] as const;

export function PricingCards() {
  const { data: me } = useUser();
  const { upgrade, isPaid, planName, isLoading } = useSubscription();
  const navigate = useNavigate();
  const isLoggedIn = !!me?.user;

  // DFX TRADING – 3 MONTH FREE ACCESS
  // During promotional period, hide paid plan cards and trial wording.
  // Original PLANS array and JSX are preserved below for future restoration.
  if (isFreePromotionActive()) {
    return (
      <div style={{ maxWidth: 640, margin: "0 auto", textAlign: "center" }}>
        <div
          className="card"
          style={{
            padding: "40px 32px",
            border: "1px solid rgba(255, 122, 24, 0.35)",
            background: "var(--card-bg)",
            position: "relative",
            overflow: "hidden",
          }}
        >
          <div
            className="chip"
            style={{
              background: "var(--grad-flame)",
              color: "#fff",
              fontSize: 11,
              fontWeight: 700,
              padding: "4px 14px",
              marginBottom: 16,
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
            }}
          >
            <Sparkles size={13} />
            <span>100% FREE ACCESS</span>
          </div>

          <h3 style={{ fontSize: 26, marginBottom: 10, fontWeight: 700 }}>
            All Features Included At No Cost
          </h3>
          <p className="muted" style={{ fontSize: 15, lineHeight: 1.6, marginBottom: 24 }}>
            Experience the complete DFX Trading platform — daily journaling, trade tracking, advanced
            analytics, economic calendar, position calculator, and notebooks. No subscription required.
          </p>

          <ul
            className="price-feats"
            style={{
              maxWidth: 420,
              margin: "0 auto 28px",
              textAlign: "left",
              display: "grid",
              gap: 10,
            }}
          >
            {[
              "Complete Trading Journal & Daily Routines",
              "Advanced Analytics & Win-Rate Statistics",
              "Position Calculator & Economic Calendar",
              "Multi-Account Support & Portfolios",
              "Full Playbook Notebooks & Custom Rules",
            ].map((feat) => (
              <li key={feat} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <Check size={16} style={{ color: "var(--win)", flexShrink: 0 }} />
                <span style={{ fontSize: 14 }}>{feat}</span>
              </li>
            ))}
          </ul>

          <div style={{ display: "flex", justifyContent: "center", gap: 12 }}>
            {isLoggedIn ? (
              <Link to="/dashboard" className="btn btn-primary btn-lg">
                Go to Dashboard
              </Link>
            ) : (
              <Link to="/auth" search={{ mode: "signup" }} className="btn btn-primary btn-lg">
                Create Free Account
              </Link>
            )}
          </div>
        </div>
      </div>
    );
  }

  const handlePlanClick = async (tier: string) => {
    if (isLoggedIn) {
      await upgrade(tier);
      // Navigate back to dashboard after upgrade
      navigate({ to: "/dashboard" });
    } else {
      navigate({ to: "/auth", search: { mode: "signup" } });
    }
  };

  return (
    <>
      <p className="muted" style={{ textAlign: "center", marginBottom: 28 }}>
        Every plan starts with a 7-day free trial.
      </p>
      <div className="price-grid">
        {PLANS.map((p) => {
          const isCurrentPlan = isLoggedIn && isPaid && planName === p.tier;
          return (
            <div key={p.tier} className={p.hi ? "card price-card hi" : "card price-card"}>
              {p.hi && <div className="price-badge">Most popular</div>}
              <div className="price-tier">{p.tier}</div>
              <div className="price-amt">
                {p.amt}
                <span className="per"> {p.per}</span>
              </div>
              <div className="price-desc">{p.desc}</div>
              <ul className="price-feats">
                {p.feats.map((f) => (
                  <li key={f}>
                    <Check size={14} style={{ color: "var(--win)", flexShrink: 0 }} />
                    {f}
                  </li>
                ))}
              </ul>
              {isCurrentPlan ? (
                <div
                  className={p.hi ? "btn btn-primary" : "btn btn-ghost"}
                  style={{ opacity: 0.7, cursor: "default", textAlign: "center" }}
                >
                  ✓ Current Plan
                </div>
              ) : (
                <button
                  type="button"
                  className={p.hi ? "btn btn-primary" : "btn btn-ghost"}
                  onClick={() => handlePlanClick(p.tier)}
                  disabled={isLoading}
                  style={{ width: "100%", cursor: "pointer" }}
                >
                  {p.hi && <Sparkles size={15} />}
                  {isLoggedIn ? `Upgrade to ${p.tier}` : p.cta}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}
