// DFX TRADING – 3 MONTH FREE ACCESS
// Promotional period: November 2, 2026 – February 2, 2027
// Temporarily hide pricing, discounts, trial information and checkout.
// IMPORTANT: Restore the original subscription and pricing system
// only after receiving explicit approval from the project owner.

import { createFileRoute, Link } from "@tanstack/react-router";
import { Sun, Moon } from "lucide-react";
import { Logo } from "@/components/dfx/Logo";
import { PricingCards } from "@/components/dfx/PricingCards";
import { useTheme } from "@/lib/theme";
import { isFreePromotionActive, PROMOTIONAL_CONFIG } from "@/lib/promotional-config";

export const Route = createFileRoute("/pricing")({
  head: () => ({
    meta: isFreePromotionActive()
      ? [
          { title: "Free Platform Access — DFX Trading Journal" },
          {
            name: "description",
            content: "DFX Trading is completely free. Journal, analyze, and improve your trading.",
          },
          { property: "og:title", content: "Free Platform Access — DFX Trading Journal" },
          {
            property: "og:description",
            content: "Enjoy full access to all DFX tools and intelligence completely free.",
          },
          { property: "og:type", content: "website" },
          { name: "twitter:card", content: "summary_large_image" },
        ]
      : [
          { title: "Pricing & Demo — DFX Trading Journal" },
          {
            name: "description",
            content: "DFX Trading Journal plans from $3.99/mo, with a 30-day free trial on every plan.",
          },
          { property: "og:title", content: "Pricing & Demo — DFX Trading Journal" },
          { property: "og:description", content: "Plans from $3.99/mo. Try DFX free for 30 days." },
          { property: "og:type", content: "website" },
          { name: "twitter:card", content: "summary_large_image" },
        ],
  }),
  component: PricingPage,
});

const ORIGINAL_FAQ = [
  [
    "How does the free trial work?",
    "Every plan includes a 30-day free trial. Create your account and use every feature in your plan for 30 days.",
  ],
  [
    "Can I switch plans later?",
    "Yes — move between Starter, Pro, and Annual whenever your trading needs change.",
  ],
  [
    "Is my trading data private?",
    "Yes. Your trades, journal, and notes are only visible to your own account.",
  ],
] as const;

const PROMOTIONAL_FAQ = [
  [
    "Is DFX Trading really free?",
    "Yes! DFX Trading is completely free to use. Create an account to access every tool, journal, and analytics feature with no subscription, payment, or credit card required.",
  ],
  [
    "Will my trading data stay private and secure?",
    "Yes. Your trades, journal entries, accounts, and notes are strictly private and accessible only to your account.",
  ],
  [
    "What features are included with free access?",
    "Everything: Daily Journal, Trading Journal, Analytics, Portfolio, Notebook, Position Calculator, and Economic Calendar.",
  ],
] as const;

function PricingPage() {
  const { theme, toggleTheme } = useTheme();
  const isPromo = isFreePromotionActive();
  const faqList = isPromo ? PROMOTIONAL_FAQ : ORIGINAL_FAQ;

  return (
    <div>
      <nav className="dfx-nav">
        <div className="wrap nav-inner">
          <Logo />
          <div className="nav-cta">
            <button
              type="button"
              className="icon-btn"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
              title={theme === "dark" ? "Light Mode" : "Dark Mode"}
              style={{
                width: 36,
                height: 36,
                borderRadius: "50%",
                background: "var(--surface)",
                border: "1px solid var(--border)",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {theme === "dark" ? <Sun size={17} style={{ color: "#fbbf24" }} /> : <Moon size={17} />}
            </button>
            <Link className="btn btn-ghost btn-sm" to="/auth">
              Login
            </Link>
            <Link className="btn btn-primary btn-sm" to="/auth" search={{ mode: "signup" }}>
              Get Started
            </Link>
          </div>
        </div>
      </nav>
      <section className="dfx-section">
        <div className="wrap">
          <div className="sec-head">
            <div className="sec-eyebrow">
              {isPromo ? "Platform Access" : "Pricing & Demo"}
            </div>
            <h2>
              {isPromo
                ? PROMOTIONAL_CONFIG.FREE_ACCESS_HEADLINE
                : "Pick your plan. Try it free for 30 days."}
            </h2>
            {isPromo && (
              <p style={{ marginTop: 8, maxWidth: 640, marginLeft: "auto", marginRight: "auto" }}>
                {PROMOTIONAL_CONFIG.FREE_ACCESS_SUBTITLE}
              </p>
            )}
          </div>
          <PricingCards />
          <div className="sec-head" style={{ marginTop: 72 }}>
            <div className="sec-eyebrow">FAQ</div>
            <h2>Questions, answered.</h2>
          </div>
          <div className="stack" style={{ maxWidth: 720, margin: "0 auto", gap: 14 }}>
            {faqList.map(([q, a]) => (
              <div key={q} className="card" style={{ padding: 22 }}>
                <h4 style={{ marginBottom: 8 }}>{q}</h4>
                <p className="muted">{a}</p>
              </div>
            ))}
          </div>
          <div
            style={{
              textAlign: "center",
              marginTop: 40,
              display: "flex",
              gap: 16,
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            <Link to="/" className="faint">
              ← Back to home
            </Link>
            <span className="faint">•</span>
            <Link to="/privacy-policy" className="faint">
              Privacy Policy
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
