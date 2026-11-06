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
import { useTheme } from "@/lib/theme";
import { isFreePromotionActive } from "@/lib/promotional-config";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "DFX Trading Journal — Trading Intelligence" },
      {
        name: "description",
        content:
          "DFX turns every entry, exit, and instinct into a chart you can act on — journal, analyze, and improve in one command center.",
      },
      { property: "og:title", content: "DFX — Trade with data. Not memory." },
      {
        property: "og:description",
        content: "Journal, analyze, and improve your trading in one command center.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

const ic = {
  width: 20,
  height: 20,
  fill: "none",
  stroke: "#fff",
  strokeWidth: 2,
  viewBox: "0 0 24 24",
} as const;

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
            DFX turns every entry, exit, and instinct into a chart you can actually act on —
            journal, analyze, and improve in one command center.
          </p>
        </div>
        <HeroProductShowcase />
      </header>

      <section id="features" className="dfx-section">
        <div className="wrap">
          <div className="sec-head">
            <div className="sec-eyebrow">Platform</div>
            <h2>Everything a serious trader needs, in one place</h2>
            <p>Six tools, one dataset. No spreadsheets, no context switching.</p>
          </div>
          <div className="grid-6">
            <div className="card">
              <div className="feat-icon">
                <svg {...ic}>
                  <rect x="3" y="3" width="7" height="7" rx="1.5" />
                  <rect x="14" y="3" width="7" height="7" rx="1.5" />
                  <rect x="3" y="14" width="7" height="7" rx="1.5" />
                  <rect x="14" y="14" width="7" height="7" rx="1.5" />
                </svg>
              </div>
              <h3>Dashboard</h3>
              <p>Your whole edge on one screen — PnL, win rate, and risk at a glance.</p>
            </div>
            <div className="card">
              <div className="feat-icon tech">
                <svg {...ic}>
                  <path d="M4 19.5V4.5a2 2 0 012-2h12a2 2 0 012 2v15" />
                  <path d="M4 19.5a2 2 0 002 2h14" />
                </svg>
              </div>
              <h3>Daily Journal</h3>
              <p>Log the session while it's fresh — setup, size, and state of mind.</p>
            </div>
            <div className="card">
              <div className="feat-icon">
                <svg {...ic}>
                  <path d="M6.5 2H18a2 2 0 012 2v18l-3.5-2-3.5 2-3.5-2-3.5 2V4a2 2 0 012-2z" />
                </svg>
              </div>
              <h3>Trading Journal</h3>
              <p>Every trade, tagged and searchable — build the record your review deserves.</p>
            </div>
            <div className="card">
              <div className="feat-icon tech">
                <svg {...ic}>
                  <rect x="2" y="7" width="20" height="15" rx="2" />
                  <path d="M16 3v8M8 3v8" />
                </svg>
              </div>
              <h3>My Portfolio</h3>
              <p>Track positions and exposure across every account, in real time.</p>
            </div>
            <div className="card">
              <div className="feat-icon">
                <svg {...ic}>
                  <path d="M12 20V10M18 20V4M6 20v-4" />
                </svg>
              </div>
              <h3>Analytics</h3>
              <p>Win rate by setup, time of day, and risk:reward — find what's working.</p>
            </div>
            <div className="card">
              <div className="feat-icon tech">
                <svg {...ic}>
                  <path d="M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z" />
                </svg>
              </div>
              <h3>Notebook</h3>
              <p>Rules, checklists, and lessons — the playbook you actually follow.</p>
            </div>
          </div>
        </div>
      </section>

      <section id="tools" className="dfx-section">
        <div className="wrap">
          <div className="sec-head">
            <div className="sec-eyebrow">Tools</div>
            <h2>Built-in tools for every decision before the trade</h2>
          </div>
          <div className="grid-3">
            <div className="card">
              <div className="feat-icon">
                <svg {...ic}>
                  <rect x="4" y="2" width="16" height="20" rx="2" />
                  <path d="M8 6h8M8 10h.01M12 10h.01M16 10h.01M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01" />
                </svg>
              </div>
              <h3>Position Calculator</h3>
              <p>Size every trade to your risk tolerance before you click buy.</p>
            </div>
            <div className="card">
              <div className="feat-icon tech">
                <svg {...ic}>
                  <circle cx="12" cy="12" r="10" />
                  <path d="M12 6v6l4 2" />
                </svg>
              </div>
              <h3>Economic Calendar</h3>
              <p>Know what moves the market before it moves your position.</p>
            </div>
            {!isPromo && (
              <div className="card">
                <div className="feat-icon">
                  <svg {...ic}>
                    <path d="M20.6 12.5L12.5 20.6a2.1 2.1 0 01-3 0l-6-6a2.1 2.1 0 010-3L11.5 3.4a2.1 2.1 0 011.5-.6H19a2.1 2.1 0 012.1 2.1v6a2.1 2.1 0 01-.5 1.6z" />
                    <circle cx="16" cy="8" r="1" />
                  </svg>
                </div>
                <h3>Coupons</h3>
                <p>Broker and data discounts for DFX members, applied automatically.</p>
              </div>
            )}
          </div>
        </div>
      </section>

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

      <section id="steps" className="dfx-section">
        <div className="wrap">
          <div className="sec-head">
            <div className="sec-eyebrow">How it works</div>
            <h2>Three steps. Every single session.</h2>
          </div>
          <div className="steps">
            <div className="step">
              <div className="step-line" />
              <span className="step-num">01</span>
              <h3>Track</h3>
              <p>Log entries, exits, size, and setup the moment the trade closes.</p>
            </div>
            <div className="step">
              <div className="step-line" />
              <span className="step-num">02</span>
              <h3>Analyze</h3>
              <p>DFX finds the patterns in your wins, your losses, and your timing.</p>
            </div>
            <div className="step">
              <div className="step-line" />
              <span className="step-num">03</span>
              <h3>Improve</h3>
              <p>Turn the data into rules — then hold yourself to them next session.</p>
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
            <span>© 2026 DFX. All rights reserved.</span>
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
