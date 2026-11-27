// DFX TRADING – 3 MONTH FREE ACCESS
// Promotional period: November 2, 2026 – February 2, 2027
// Temporarily hide pricing, discounts, trial information and checkout.
// IMPORTANT: Restore the original subscription and pricing system
// only after receiving explicit approval from the project owner.

import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { Menu, X, Sun, Moon } from "lucide-react";
import { Logo } from "@/components/dfx/Logo";
import { PricingCards } from "@/components/dfx/PricingCards";
import { HeroProductShowcase } from "@/components/dfx/HeroProductShowcase";
import { AntigravityLandingSections } from "@/components/dfx/AntigravitySections";
import { useTheme } from "@/lib/theme";
import { isFreePromotionActive } from "@/lib/promotional-config";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "DFX Trading Journal — Trading Intelligence" },
      { name: "application-name", content: "DFX Trading" },
      { name: "apple-mobile-web-app-title", content: "DFX Trading" },
      {
        name: "description",
        content:
          "DFX Trading turns every entry, exit, and instinct into a chart you can act on — journal, analyze, and improve in one command center.",
      },
      { property: "og:site_name", content: "DFX Trading" },
      { property: "og:title", content: "DFX Trading Journal — Trading Intelligence" },
      {
        property: "og:description",
        content: "Journal, analyze, and improve your trading in one command center.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://dfxtrading.vercel.app/" },
      { property: "og:image", content: "https://dfxtrading.vercel.app/icon-512x512.png" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "DFX Trading Journal — Trading Intelligence" },
      { name: "twitter:image", content: "https://dfxtrading.vercel.app/icon-512x512.png" },
      {
        name: "google-site-verification",
        content: "qz2Fvn3ofcaiZfT6dyKHumdSRoTJfZXOh9GgFJ3E-nM",
      },
    ],
    links: [{ rel: "canonical", href: "https://dfxtrading.vercel.app/" }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: "DFX Trading",
          alternateName: "DFX",
          url: "https://dfxtrading.vercel.app/",
        }),
      },
    ],
  }),
  component: Landing,
});

function Landing() {
  const [menu, setMenu] = useState(false);
  const { theme, toggleTheme } = useTheme();
  const isPromo = isFreePromotionActive();
  const navigate = useNavigate();
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  const handleGetStarted = async (e: React.MouseEvent) => {
    e.preventDefault();
    const { data } = await supabase.auth.getSession();
    if (data?.session) {
      navigate({ to: "/dashboard" });
    } else {
      navigate({ to: "/auth", search: { mode: "signup" } });
    }
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setIsLoggedIn(!!data.session);
    });
    const { data: authSub } = supabase.auth.onAuthStateChange((_e, session) => {
      setIsLoggedIn(!!session);
    });
    return () => authSub.subscription.unsubscribe();
  }, []);

  return (
    <div>
      <nav className="dfx-nav">
        <div className="wrap nav-inner">
          <Logo />
          <div className="nav-links">
            <a href="#features">Platform</a>
            <a href="#tools">Tools</a>
            {!isPromo && <a href="#pricing">Pricing</a>}
            <a href="#steps">How it works</a>
          </div>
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
            {!isPromo && (
              <Link className="btn btn-ghost btn-sm" to="/pricing">
                View Demo
              </Link>
            )}
            <a
              href="/auth"
              className="btn btn-primary btn-sm"
              onClick={handleGetStarted}
            >
              Get Started
            </a>
            <button className="hamburger" onClick={() => setMenu(!menu)} aria-label="Menu">
              {menu ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>
        <div className={menu ? "mobile-menu open" : "mobile-menu"} onClick={() => setMenu(false)}>
          <a href="#features">Platform</a>
          <a href="#tools">Tools</a>
          {!isPromo && <a href="#pricing">Pricing</a>}
          <a href="#steps">How it works</a>
          {!isPromo && <Link to="/pricing">View Demo</Link>}
        </div>
      </nav>

      <header className="hero">
        <div className="wrap">
          <div className="eyebrow">
            <span className="dot" /> TRADING INTELLIGENCE, REBUILT
          </div>
          <h1>
            Trade with data. <br />
            <span className="grad">Not memory.</span>
          </h1>
          <p>
            DFX Trading turns every entry, exit, and instinct into a chart you can actually act on —
            journal, analyze, and improve in one command center.
          </p>
        </div>
        <HeroProductShowcase />
      </header>

      {/* DFX Antigravity — Minimalist Light-Mode SaaS Sections */}
      <AntigravityLandingSections />

      <section id="performance" className="dfx-section">
        <div className="wrap">
          <div className="sec-head">
            <div className="sec-eyebrow">Analytics</div>
            <h2>See the pattern behind every number</h2>
          </div>
          <div className="perf-grid">
            <div className="card">
              <div className="perf-card-title">
                <h4>PnL — Last 30 Days</h4>
                <span className="mono stat-pos">+$4,280.00</span>
              </div>
              <svg viewBox="0 0 500 160" width="100%" height="160" fill="none">
                <defs>
                  <linearGradient id="pnlFill" x1="0" y1="0" x2="0" y2="1">
                    <stop stopColor="#FF3D00" stopOpacity="0.3" />
                    <stop offset="1" stopColor="#FF3D00" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path
                  d="M0,120 L50,110 L100,130 L150,90 L200,100 L250,60 L300,75 L350,40 L400,55 L450,20 L500,30 L500,160 L0,160 Z"
                  fill="url(#pnlFill)"
                />
                <path
                  d="M0,120 L50,110 L100,130 L150,90 L200,100 L250,60 L300,75 L350,40 L400,55 L450,20 L500,30"
                  stroke="#FF7A18"
                  strokeWidth="2.5"
                />
              </svg>
            </div>
            <div className="card">
              <div className="perf-card-title">
                <h4>Win Rate</h4>
                <span>62%</span>
              </div>
              <svg viewBox="0 0 160 160" width="160" height="160" style={{ margin: "0 auto" }}>
                <circle
                  cx="80"
                  cy="80"
                  r="62"
                  stroke="var(--border)"
                  strokeWidth="16"
                  fill="none"
                />
                <circle
                  cx="80"
                  cy="80"
                  r="62"
                  stroke="url(#lineGrad)"
                  strokeWidth="16"
                  fill="none"
                  strokeLinecap="round"
                  strokeDasharray="389.5"
                  strokeDashoffset="148"
                  transform="rotate(-90 80 80)"
                />
                <text
                  x="80"
                  y="88"
                  textAnchor="middle"
                  fontFamily="JetBrains Mono"
                  fontSize="26"
                  fill="#F3F5F9"
                  fontWeight="600"
                >
                  62%
                </text>
              </svg>
            </div>
            <div className="card" style={{ gridColumn: "1/-1" }}>
              <div className="perf-card-title">
                <h4>Performance by Day</h4>
                <span>This week</span>
              </div>
              <svg viewBox="0 0 700 130" width="100%" height="130">
                <g fontFamily="Inter" fontSize="11" fill="var(--text-3)">
                  {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d, i) => (
                    <text key={d} x={30 + i * 100} y="128">
                      {d}
                    </text>
                  ))}
                </g>
                {[
                  [60, 50, 1],
                  [80, 30, 0],
                  [30, 80, 1],
                  [50, 60, 1],
                  [90, 20, 0],
                  [40, 70, 1],
                  [100, 10, 0],
                ].map(([y, h, g], i) => (
                  <rect
                    key={i}
                    x={15 + i * 100}
                    y={y}
                    width="30"
                    height={h}
                    rx="5"
                    fill={g ? "url(#lineGrad)" : "var(--border)"}
                  />
                ))}
              </svg>
            </div>
          </div>
        </div>
      </section>

      {/* DFX TRADING – 3 MONTH FREE ACCESS: Temporarily hide pricing section during promotional period */}
      {!isPromo && (
        <section id="pricing" className="dfx-section">
          <div className="wrap">
            <div className="sec-head">
              <div className="sec-eyebrow">Pricing</div>
              <h2>Start free. Upgrade when it pays for itself.</h2>
            </div>
            <PricingCards />
          </div>
        </section>
      )}

      <section className="dfx-section">
        <div className="wrap">
          <div className="cta-band">
            <h2>Start trading smarter.</h2>
            <p>Your next session is your best data. Don't let it disappear.</p>
            <a
              href="/auth"
              className="btn btn-primary btn-lg"
              onClick={handleGetStarted}
            >
              Create Your Account
            </a>
          </div>
        </div>
      </section>

      <footer className="dfx-footer">
        <div className="wrap">
          <div className="foot-grid">
            <div>
              <div style={{ marginBottom: 14 }}>
                <Logo size={26} />
              </div>
              <p style={{ color: "var(--text-2)", fontSize: 13.5, maxWidth: 220, lineHeight: 1.6 }}>
                The trading journal and analytics platform for traders who review their work.
              </p>
            </div>
            <div>
              <h5>Platform</h5>
              <ul>
                <li>
                  <a href="#features">Dashboard</a>
                </li>
                <li>
                  <a href="#features">Trading Journal</a>
                </li>
                <li>
                  <a href="#features">Analytics</a>
                </li>
              </ul>
            </div>
            <div>
              <h5>Tools</h5>
              <ul>
                <li>
                  <a href="#tools">Position Calculator</a>
                </li>
                <li>
                  <a href="#tools">Economic Calendar</a>
                </li>
                {!isPromo && (
                  <li>
                    <a href="#tools">Coupons</a>
                  </li>
                )}
              </ul>
            </div>
            <div>
              <h5>Company</h5>
              <ul>
                {!isPromo && (
                  <li>
                    <Link to="/pricing">Pricing</Link>
                  </li>
                )}
                <li>
                  <a href="#steps">How it works</a>
                </li>
                {!isPromo && (
                  <li>
                    <Link to="/pricing">Demo</Link>
                  </li>
                )}
                <li>
                  <Link to="/privacy-policy">Privacy Policy</Link>
                </li>
              </ul>
            </div>
          </div>
          <div className="foot-bottom">
            <span>© 2026 DFX Trading. All rights reserved.</span>
            <span>
              <Link
                to="/privacy-policy"
                style={{ color: "var(--text-3)", textDecoration: "underline" }}
              >
                Privacy Policy
              </Link>
            </span>
            <span>Trade with data. Not memory.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
