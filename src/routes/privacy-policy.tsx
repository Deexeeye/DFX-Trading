// DFX TRADING – 3 MONTH FREE ACCESS
// Promotional period: November 2, 2026 – February 2, 2027
// Temporarily hide pricing, discounts, trial information and checkout.
// IMPORTANT: Restore the original subscription and pricing system
// only after receiving explicit approval from the project owner.

import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { isFreePromotionActive } from "@/lib/promotional-config";
import {
  ShieldCheck,
  Lock,
  Database,
  KeyRound,
  UserCheck,
  Mail,
  EyeOff,
  Server,
  Trash2,
  RefreshCw,
  FileCheck2,
  Menu,
  X,
  ArrowLeft,
} from "lucide-react";
import { Logo } from "@/components/dfx/Logo";

export const Route = createFileRoute("/privacy-policy")({
  head: () => ({
    meta: [
      { title: "Privacy Policy — DFX Trading Journal" },
      {
        name: "description",
        content:
          "Privacy Policy for DFX Trading Journal. Learn how we collect, store, isolate, and protect your personal data, Google authentication, and trading records.",
      },
      { property: "og:title", content: "Privacy Policy — DFX Trading Journal" },
      {
        property: "og:description",
        content:
          "Learn how DFX protects your personal information, Google authentication, and trading records with strict database isolation and encryption.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PrivacyPolicyPage,
});

const sections = [
  { id: "overview", label: "Overview & Commitment" },
  { id: "information-collected", label: "Information We Collect" },
  { id: "google-auth", label: "Google Authentication Data" },
  { id: "trading-records", label: "Trading Records & Notes" },
  { id: "how-we-use", label: "How We Use Information" },
  { id: "security-storage", label: "Data Security & Storage" },
  { id: "third-party", label: "Third-Party Services" },
  { id: "user-rights", label: "Your Rights & Data Control" },
  { id: "retention", label: "Retention & Deletion" },
  { id: "contact", label: "Contact Information" },
];

function PrivacyPolicyPage() {
  const [mobileMenu, setMobileMenu] = useState(false);
  const isPromo = isFreePromotionActive();

  return (
    <div>
      {/* Navigation */}
      <nav className="dfx-nav">
        <div className="wrap nav-inner">
          <Logo />
          <div className="nav-links">
            <Link to="/">Platform</Link>
            {!isPromo && <Link to="/pricing">Pricing</Link>}
            {!isPromo && <Link to="/pricing">Demo</Link>}
          </div>
          <div className="nav-cta">
            <Link className="btn btn-ghost btn-sm" to="/auth">
              Sign In
            </Link>
            <Link className="btn btn-primary btn-sm" to="/auth" search={{ mode: "signup" }}>
              Get Started
            </Link>
            <button
              className="hamburger"
              onClick={() => setMobileMenu(!mobileMenu)}
              aria-label="Toggle Menu"
            >
              {mobileMenu ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>
        <div
          className={mobileMenu ? "mobile-menu open" : "mobile-menu"}
          onClick={() => setMobileMenu(false)}
        >
          <Link to="/">Home</Link>
          {!isPromo && <Link to="/pricing">Pricing</Link>}
          <Link to="/auth">Sign In</Link>
          <Link to="/auth" search={{ mode: "signup" }}>
            Get Started
          </Link>
        </div>
      </nav>

      {/* Main Container */}
      <main className="dfx-section" style={{ paddingTop: 60, paddingBottom: 100 }}>
        <div className="wrap">
          {/* Back link */}
          <div style={{ marginBottom: 28 }}>
            <Link
              to="/"
              className="faint"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                fontSize: 14,
                transition: "color .2s",
              }}
            >
              <ArrowLeft size={16} /> Back to home
            </Link>
          </div>

          {/* Header Banner */}
          <div
            className="card"
            style={{
              padding: "40px 32px",
              marginBottom: 44,
              background:
                "linear-gradient(135deg, rgba(255,122,24,0.08) 0%, rgba(127,0,255,0.06) 100%), var(--surface)",
              borderColor: "rgba(255,122,24,0.25)",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                marginBottom: 16,
              }}
            >
              <div className="feat-icon" style={{ width: 40, height: 40, marginBottom: 0 }}>
                <ShieldCheck size={22} color="#fff" />
              </div>
              <span className="sec-eyebrow" style={{ marginBottom: 0 }}>
                Transparency & Security
              </span>
            </div>

            <h1
              style={{
                fontSize: "clamp(30px, 4.5vw, 48px)",
                fontWeight: 700,
                letterSpacing: "-1px",
                marginBottom: 14,
                lineHeight: 1.15,
              }}
            >
              Privacy Policy
            </h1>

            <p
              style={{
                color: "var(--text-2)",
                fontSize: 16,
                maxWidth: 780,
                lineHeight: 1.6,
                marginBottom: 20,
              }}
            >
              This Privacy Policy explains how DFX Trading Journal (&ldquo;DFX&rdquo;,
              &ldquo;we&rdquo;, &ldquo;our&rdquo;, or &ldquo;us&rdquo;) collects, uses, stores,
              isolates, and protects your personal information, Google authentication credentials,
              and proprietary trading records.
            </p>

            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 16,
                alignItems: "center",
                fontSize: 13,
                color: "var(--text-3)",
              }}
            >
              <span className="mono">Last Updated: October 2026</span>
              <span>•</span>
              <span className="chip win">Strict RLS Data Isolation</span>
              <span className="chip long">Zero Third-Party Data Monetization</span>
            </div>
          </div>

          {/* Layout: Sidebar ToC + Content */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "260px 1fr",
              gap: 40,
              alignItems: "start",
            }}
            className="privacy-grid-layout"
          >
            {/* Desktop Table of Contents */}
            <aside
              className="card privacy-toc"
              style={{
                position: "sticky",
                top: 96,
                padding: "20px 18px",
              }}
            >
              <div
                style={{
                  fontSize: 11,
                  letterSpacing: "1.2px",
                  textTransform: "uppercase",
                  color: "var(--text-3)",
                  fontWeight: 700,
                  marginBottom: 14,
                  paddingLeft: 6,
                }}
              >
                Table of Contents
              </div>
              <nav style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                {sections.map((s, idx) => (
                  <a
                    key={s.id}
                    href={`#${s.id}`}
                    className="privacy-toc-link"
                  >
                    <span className="mono" style={{ fontSize: 11, color: "var(--flame-1)" }}>
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <span>{s.label}</span>
                  </a>
                ))}
              </nav>
            </aside>

            {/* Document Content */}
            <div className="stack" style={{ gap: 32 }}>
              {/* 1. Overview */}
              <section id="overview" className="card" style={{ padding: "32px 30px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
                  <div className="feat-icon" style={{ width: 36, height: 36, marginBottom: 0 }}>
                    <ShieldCheck size={19} color="#fff" />
                  </div>
                  <h2 style={{ fontSize: 22, fontWeight: 700 }}>1. Overview & Commitment</h2>
                </div>
                <div
                  className="stack"
                  style={{ gap: 14, color: "var(--text-2)", fontSize: 15, lineHeight: 1.7 }}
                >
                  <p>
                    DFX is a cloud-based trading journal and performance analytics SaaS platform
                    designed to help active traders record, analyze, and refine their market
                    operations.
                  </p>
                  <p>
                    Your trading history is confidential, proprietary, and deeply personal. We
                    operate under a straightforward principle:
                    <strong style={{ color: "var(--text-1)" }}> you own your data.</strong> We do
                    not sell, rent, license, or broker your personal information, trading
                    transactions, strategy metrics, or notes to third-party hedge funds, brokerages,
                    market makers, or advertisers.
                  </p>
                </div>
              </section>

              {/* 2. Information We Collect */}
              <section id="information-collected" className="card" style={{ padding: "32px 30px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
                  <div
                    className="feat-icon tech"
                    style={{ width: 36, height: 36, marginBottom: 0 }}
                  >
                    <Database size={19} color="#fff" />
                  </div>
                  <h2 style={{ fontSize: 22, fontWeight: 700 }}>2. Information We Collect</h2>
                </div>
                <div
                  className="stack"
                  style={{ gap: 16, color: "var(--text-2)", fontSize: 15, lineHeight: 1.7 }}
                >
                  <p>
                    We collect information in three ways: information you provide directly,
                    authentication details, and technical usage telemetry.
                  </p>

                  <div className="grid-2" style={{ marginTop: 4 }}>
                    <div
                      style={{
                        padding: 18,
                        borderRadius: 14,
                        background: "var(--bg-900)",
                        border: "1px solid var(--border)",
                      }}
                    >
                      <h4
                        style={{
                          color: "var(--text-1)",
                          fontSize: 15,
                          marginBottom: 8,
                          display: "flex",
                          alignItems: "center",
                          gap: 8,
                        }}
                      >
                        <UserCheck size={16} color="var(--flame-1)" /> Personal Account Data
                      </h4>
                      <ul
                        style={{
                          listStyle: "disc",
                          paddingLeft: 20,
                          fontSize: 13.5,
                          lineHeight: 1.6,
                        }}
                      >
                        <li>Full name or display name</li>
                        <li>Email address</li>
                        <li>Account profile picture / avatar URL (optional)</li>
                        <li>Configured timezone and preferred display language</li>
                      </ul>
                    </div>

                    <div
                      style={{
                        padding: 18,
                        borderRadius: 14,
                        background: "var(--bg-900)",
                        border: "1px solid var(--border)",
                      }}
                    >
                      <h4
                        style={{
                          color: "var(--text-1)",
                          fontSize: 15,
                          marginBottom: 8,
                          display: "flex",
                          alignItems: "center",
                          gap: 8,
                        }}
                      >
                        <Server size={16} color="var(--tech-2)" /> Technical & Session Data
                      </h4>
                      <ul
                        style={{
                          listStyle: "disc",
                          paddingLeft: 20,
                          fontSize: 13.5,
                          lineHeight: 1.6,
                        }}
                      >
                        <li>Secure session tokens (JSON Web Tokens)</li>
                        <li>Client browser type, operating system, and viewport data</li>
                        <li>Essential error telemetry to diagnose frontend crashes</li>
                        <li>Local application preferences (e.g., active account filter)</li>
                      </ul>
                    </div>
                  </div>
                </div>
              </section>

              {/* 3. Google Authentication Data */}
              <section id="google-auth" className="card" style={{ padding: "32px 30px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
                  <div className="feat-icon" style={{ width: 36, height: 36, marginBottom: 0 }}>
                    <KeyRound size={19} color="#fff" />
                  </div>
                  <h2 style={{ fontSize: 22, fontWeight: 700 }}>3. Google Authentication Data</h2>
                </div>
                <div
                  className="stack"
                  style={{ gap: 14, color: "var(--text-2)", fontSize: 15, lineHeight: 1.7 }}
                >
                  <p>
                    DFX provides an optional &ldquo;Continue with Google&rdquo; sign-in mechanism
                    utilizing Google OAuth 2.0 authentication.
                  </p>

                  <div
                    style={{
                      padding: 18,
                      borderRadius: 14,
                      background: "rgba(0,198,255,0.06)",
                      border: "1px solid rgba(0,198,255,0.2)",
                    }}
                  >
                    <h4 style={{ color: "var(--text-1)", fontSize: 15, marginBottom: 8 }}>
                      What We Receive From Google
                    </h4>
                    <p style={{ fontSize: 14, lineHeight: 1.6 }}>
                      When you authenticate via Google, Google securely supplies DFX with only the
                      basic open identity profile: your <strong>verified email address</strong>,
                      your <strong>public full name</strong>, an optional{" "}
                      <strong>avatar image URL</strong>, and a unique{" "}
                      <strong>Google user identifier</strong>.
                    </p>
                  </div>

                  <div
                    style={{
                      padding: 18,
                      borderRadius: 14,
                      background: "rgba(255,61,0,0.06)",
                      border: "1px solid rgba(255,61,0,0.2)",
                    }}
                  >
                    <h4
                      style={{
                        color: "var(--text-1)",
                        fontSize: 15,
                        marginBottom: 8,
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                      }}
                    >
                      <EyeOff size={16} color="var(--flame-2)" /> What We Never Access Or Request
                    </h4>
                    <p style={{ fontSize: 14, lineHeight: 1.6 }}>
                      We do <strong>not</strong> request, inspect, or store any sensitive Google
                      account data. DFX does not have access to your Google Drive files, Gmail
                      messages, contact lists, calendar events, search history, or Google account
                      password.
                    </p>
                  </div>

                  <p>
                    Google OAuth data is used solely to authenticate your identity, establish your
                    session, and link your trading records to your unique account.
                  </p>
                </div>
              </section>

              {/* 4. Trading Records & Notes */}
              <section id="trading-records" className="card" style={{ padding: "32px 30px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
                  <div
                    className="feat-icon tech"
                    style={{ width: 36, height: 36, marginBottom: 0 }}
                  >
                    <FileCheck2 size={19} color="#fff" />
                  </div>
                  <h2 style={{ fontSize: 22, fontWeight: 700 }}>
                    4. Trading Records & Journal Data
                  </h2>
                </div>
                <div
                  className="stack"
                  style={{ gap: 14, color: "var(--text-2)", fontSize: 15, lineHeight: 1.7 }}
                >
                  <p>
                    When using the DFX platform, you create, log, and maintain proprietary trading
                    data across four primary categories:
                  </p>

                  <div className="grid-2">
                    <div
                      style={{
                        padding: 18,
                        borderRadius: 14,
                        background: "var(--bg-900)",
                        border: "1px solid var(--border)",
                      }}
                    >
                      <h4 style={{ color: "var(--text-1)", fontSize: 14.5, marginBottom: 6 }}>
                        Trade Logs
                      </h4>
                      <p style={{ fontSize: 13.5, lineHeight: 1.6 }}>
                        Symbol/instrument, asset class, trade direction (Long/Short), entry/exit
                        timestamps, entry and exit prices, position size/quantity, stop-loss and
                        take-profit levels, risk/reward calculations, realized PnL, setup tags, and
                        trade screenshot image URLs.
                      </p>
                    </div>

                    <div
                      style={{
                        padding: 18,
                        borderRadius: 14,
                        background: "var(--bg-900)",
                        border: "1px solid var(--border)",
                      }}
                    >
                      <h4 style={{ color: "var(--text-1)", fontSize: 14.5, marginBottom: 6 }}>
                        Trading Accounts
                      </h4>
                      <p style={{ fontSize: 13.5, lineHeight: 1.6 }}>
                        Account names, broker designations, account denomination currency, starting
                        balance, and ongoing balance records.
                        <em style={{ display: "block", marginTop: 4, color: "var(--text-3)" }}>
                          Note: DFX does not connect directly to broker APIs or hold broker account
                          passwords.
                        </em>
                      </p>
                    </div>

                    <div
                      style={{
                        padding: 18,
                        borderRadius: 14,
                        background: "var(--bg-900)",
                        border: "1px solid var(--border)",
                      }}
                    >
                      <h4 style={{ color: "var(--text-1)", fontSize: 14.5, marginBottom: 6 }}>
                        Daily Session Journals
                      </h4>
                      <p style={{ fontSize: 13.5, lineHeight: 1.6 }}>
                        Session date, market outlook, emotional mindset state, confidence ratings,
                        daily goal checklists, retrospective lessons learned, and execution error
                        notes.
                      </p>
                    </div>

                    <div
                      style={{
                        padding: 18,
                        borderRadius: 14,
                        background: "var(--bg-900)",
                        border: "1px solid var(--border)",
                      }}
                    >
                      <h4 style={{ color: "var(--text-1)", fontSize: 14.5, marginBottom: 6 }}>
                        Trading Playbook & Notebooks
                      </h4>
                      <p style={{ fontSize: 13.5, lineHeight: 1.6 }}>
                        Strategy rules, risk management rules, trading checklists, setup
                        definitions, and custom reflective notebook entries.
                      </p>
                    </div>
                  </div>
                </div>
              </section>

              {/* 5. How We Use Your Information */}
              <section id="how-we-use" className="card" style={{ padding: "32px 30px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
                  <div className="feat-icon" style={{ width: 36, height: 36, marginBottom: 0 }}>
                    <RefreshCw size={19} color="#fff" />
                  </div>
                  <h2 style={{ fontSize: 22, fontWeight: 700 }}>5. How We Use Your Information</h2>
                </div>
                <div
                  className="stack"
                  style={{ gap: 14, color: "var(--text-2)", fontSize: 15, lineHeight: 1.7 }}
                >
                  <p>
                    We process your data strictly to operate and deliver the DFX service to you:
                  </p>
                  <ul
                    style={{
                      listStyle: "disc",
                      paddingLeft: 22,
                      display: "flex",
                      flexDirection: "column",
                      gap: 8,
                      fontSize: 14.5,
                    }}
                  >
                    <li>
                      <strong style={{ color: "var(--text-1)" }}>Delivering core features:</strong>{" "}
                      Calculating win rates, cumulative PnL, drawdown graphs, setup performance
                      breakdowns, and daily journal records.
                    </li>
                    <li>
                      <strong style={{ color: "var(--text-1)" }}>
                        Authentication & session maintenance:
                      </strong>{" "}
                      Confirming your identity, verifying password resets, and ensuring you are
                      logged in securely.
                    </li>
                    <li>
                      <strong style={{ color: "var(--text-1)" }}>
                        Platform diagnostics & stability:
                      </strong>{" "}
                      Monitoring software health, resolving bugs, and maintaining high availability
                      across desktop and mobile devices.
                    </li>
                    <li>
                      <strong style={{ color: "var(--text-1)" }}>Customer communication:</strong>{" "}
                      Sending essential administrative notifications, such as password reset links
                      or critical security notices.
                    </li>
                  </ul>
                  <div
                    style={{
                      marginTop: 8,
                      padding: "14px 18px",
                      borderRadius: 12,
                      background: "rgba(52,211,153,0.08)",
                      border: "1px solid rgba(52,211,153,0.2)",
                      color: "var(--text-1)",
                      fontSize: 14,
                    }}
                  >
                    ✓ <strong>No Automated Trade Front-Running:</strong> Your trades are never
                    mined, copied, reverse-engineered, or used for proprietary trading algorithms.
                  </div>
                </div>
              </section>

              {/* 6. Data Security & Storage */}
              <section id="security-storage" className="card" style={{ padding: "32px 30px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
                  <div
                    className="feat-icon tech"
                    style={{ width: 36, height: 36, marginBottom: 0 }}
                  >
                    <Lock size={19} color="#fff" />
                  </div>
                  <h2 style={{ fontSize: 22, fontWeight: 700 }}>
                    6. Data Security & Storage Architecture
                  </h2>
                </div>
                <div
                  className="stack"
                  style={{ gap: 14, color: "var(--text-2)", fontSize: 15, lineHeight: 1.7 }}
                >
                  <p>
                    We implement defense-in-depth security measures to protect your personal and
                    financial journaling records against unauthorized access, alteration, or
                    destruction:
                  </p>

                  <div className="stack" style={{ gap: 12 }}>
                    <div className="list-item" style={{ cursor: "default" }}>
                      <div>
                        <strong
                          style={{ color: "var(--text-1)", display: "block", marginBottom: 4 }}
                        >
                          Database Row Level Security (RLS)
                        </strong>
                        <span style={{ fontSize: 13.5, color: "var(--text-2)" }}>
                          Every table in our database (trades, accounts, journals, notes, profiles)
                          enforces cryptographic Row Level Security. Database queries are strictly
                          scoped to the authenticated user ID. It is architecturally impossible for
                          another user to view or modify your records.
                        </span>
                      </div>
                    </div>

                    <div className="list-item" style={{ cursor: "default" }}>
                      <div>
                        <strong
                          style={{ color: "var(--text-1)", display: "block", marginBottom: 4 }}
                        >
                          Encryption in Transit & at Rest
                        </strong>
                        <span style={{ fontSize: 13.5, color: "var(--text-2)" }}>
                          All data transmissions between your browser and our servers are encrypted
                          using modern Transport Layer Security (TLS 1.3 / HTTPS). Database storage,
                          disk snapshots, and persistent stores are encrypted at rest with
                          industry-standard AES-256 encryption.
                        </span>
                      </div>
                    </div>

                    <div className="list-item" style={{ cursor: "default" }}>
                      <div>
                        <strong
                          style={{ color: "var(--text-1)", display: "block", marginBottom: 4 }}
                        >
                          Credential & Password Protection
                        </strong>
                        <span style={{ fontSize: 13.5, color: "var(--text-2)" }}>
                          Passwords are never stored in plaintext. They are salted and hashed with
                          modern cryptographic key derivation functions. OAuth logins delegate
                          authentication directly to Google without transmitting credentials to DFX.
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              {/* 7. Third-Party Services */}
              <section id="third-party" className="card" style={{ padding: "32px 30px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
                  <div className="feat-icon" style={{ width: 36, height: 36, marginBottom: 0 }}>
                    <Server size={19} color="#fff" />
                  </div>
                  <h2 style={{ fontSize: 22, fontWeight: 700 }}>
                    7. Third-Party Infrastructure Providers
                  </h2>
                </div>
                <div
                  className="stack"
                  style={{ gap: 14, color: "var(--text-2)", fontSize: 15, lineHeight: 1.7 }}
                >
                  <p>
                    DFX utilizes established, professional cloud infrastructure providers to host
                    and operate the platform:
                  </p>
                  <ul
                    style={{
                      listStyle: "disc",
                      paddingLeft: 22,
                      display: "flex",
                      flexDirection: "column",
                      gap: 8,
                      fontSize: 14.5,
                    }}
                  >
                    <li>
                      <strong style={{ color: "var(--text-1)" }}>Supabase:</strong> Provides managed
                      PostgreSQL database hosting, authentication management, and secure cloud
                      storage.
                    </li>
                    <li>
                      <strong style={{ color: "var(--text-1)" }}>Vercel:</strong> Provides our web
                      application hosting, serverless edge rendering, and content delivery network
                      (CDN).
                    </li>
                    <li>
                      <strong style={{ color: "var(--text-1)" }}>Google Identity Services:</strong>{" "}
                      Provides federated OAuth authentication for users choosing to sign in via
                      Google.
                    </li>
                  </ul>
                  <p style={{ fontSize: 14 }}>
                    These sub-processors only receive the technical data strictly necessary to
                    execute their respective hosting, storage, and authentication functions.
                  </p>
                </div>
              </section>

              {/* 8. User Rights */}
              <section id="user-rights" className="card" style={{ padding: "32px 30px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
                  <div
                    className="feat-icon tech"
                    style={{ width: 36, height: 36, marginBottom: 0 }}
                  >
                    <UserCheck size={19} color="#fff" />
                  </div>
                  <h2 style={{ fontSize: 22, fontWeight: 700 }}>8. Your Rights & Data Control</h2>
                </div>
                <div
                  className="stack"
                  style={{ gap: 14, color: "var(--text-2)", fontSize: 15, lineHeight: 1.7 }}
                >
                  <p>You have full autonomy over your personal information and trading entries:</p>

                  <div className="grid-2">
                    <div
                      style={{
                        padding: 18,
                        borderRadius: 14,
                        background: "var(--bg-900)",
                        border: "1px solid var(--border)",
                      }}
                    >
                      <h4 style={{ color: "var(--text-1)", fontSize: 14.5, marginBottom: 6 }}>
                        Right to Access & View
                      </h4>
                      <p style={{ fontSize: 13.5, lineHeight: 1.6 }}>
                        You can view all your stored trades, daily notes, accounts, and analytics
                        directly in your user dashboard at any time.
                      </p>
                    </div>

                    <div
                      style={{
                        padding: 18,
                        borderRadius: 14,
                        background: "var(--bg-900)",
                        border: "1px solid var(--border)",
                      }}
                    >
                      <h4 style={{ color: "var(--text-1)", fontSize: 14.5, marginBottom: 6 }}>
                        Right to Rectification
                      </h4>
                      <p style={{ fontSize: 13.5, lineHeight: 1.6 }}>
                        You can edit, update, or correct trade parameters, calculations, journal
                        entries, or profile details whenever you choose.
                      </p>
                    </div>

                    <div
                      style={{
                        padding: 18,
                        borderRadius: 14,
                        background: "var(--bg-900)",
                        border: "1px solid var(--border)",
                      }}
                    >
                      <h4 style={{ color: "var(--text-1)", fontSize: 14.5, marginBottom: 6 }}>
                        Right to Erasure
                      </h4>
                      <p style={{ fontSize: 13.5, lineHeight: 1.6 }}>
                        You may delete individual trades, journal entries, accounts, or request
                        complete deletion of your account and all associated records.
                      </p>
                    </div>

                    <div
                      style={{
                        padding: 18,
                        borderRadius: 14,
                        background: "var(--bg-900)",
                        border: "1px solid var(--border)",
                      }}
                    >
                      <h4 style={{ color: "var(--text-1)", fontSize: 14.5, marginBottom: 6 }}>
                        Authentication Management
                      </h4>
                      <p style={{ fontSize: 13.5, lineHeight: 1.6 }}>
                        If you authenticated via Google, you can revoke DFX&rsquo;s access at any
                        time through your Google Account Security settings.
                      </p>
                    </div>
                  </div>
                </div>
              </section>

              {/* 9. Retention & Deletion */}
              <section id="retention" className="card" style={{ padding: "32px 30px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
                  <div className="feat-icon" style={{ width: 36, height: 36, marginBottom: 0 }}>
                    <Trash2 size={19} color="#fff" />
                  </div>
                  <h2 style={{ fontSize: 22, fontWeight: 700 }}>
                    9. Data Retention & Account Deletion
                  </h2>
                </div>
                <div
                  className="stack"
                  style={{ gap: 14, color: "var(--text-2)", fontSize: 15, lineHeight: 1.7 }}
                >
                  <p>
                    We retain your trading records and account data for as long as your account is
                    maintained. When you delete a trade or journal entry, it is removed from the
                    active database immediately.
                  </p>
                  <p>
                    Upon receiving an account deletion request, your profile, trading records, daily
                    journals, portfolio accounts, and notebook items are permanently purged from our
                    active databases.
                  </p>
                </div>
              </section>

              {/* 10. Contact Information */}
              <section id="contact" className="card" style={{ padding: "32px 30px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
                  <div className="feat-icon" style={{ width: 36, height: 36, marginBottom: 0 }}>
                    <Mail size={19} color="#fff" />
                  </div>
                  <h2 style={{ fontSize: 22, fontWeight: 700 }}>
                    10. Contact Information & Privacy Requests
                  </h2>
                </div>
                <div
                  className="stack"
                  style={{ gap: 14, color: "var(--text-2)", fontSize: 15, lineHeight: 1.7 }}
                >
                  <p>
                    If you have questions about this Privacy Policy, wish to exercise your data
                    rights, or want to submit an account deletion request, please reach out to our
                    team:
                  </p>
                  <div
                    style={{
                      padding: "20px 24px",
                      borderRadius: 14,
                      background: "var(--bg-900)",
                      border: "1px solid var(--border)",
                      display: "flex",
                      flexDirection: "column",
                      gap: 10,
                    }}
                  >
                    <div>
                      <span
                        className="mono"
                        style={{
                          color: "var(--flame-1)",
                          fontSize: 12,
                          textTransform: "uppercase",
                        }}
                      >
                        Privacy Inquiries & Data Requests
                      </span>
                      <p style={{ marginTop: 4, fontSize: 15 }}>
                        <a
                          href="mailto:privacy@dfxtrading.com"
                          style={{
                            color: "var(--text-1)",
                            textDecoration: "underline",
                            fontWeight: 600,
                          }}
                        >
                          privacy@dfxtrading.com
                        </a>
                      </p>
                    </div>
                    <div>
                      <span
                        className="mono"
                        style={{ color: "var(--text-3)", fontSize: 12, textTransform: "uppercase" }}
                      >
                        General Support
                      </span>
                      <p style={{ marginTop: 4, fontSize: 15 }}>
                        <a
                          href="mailto:support@dfxtrading.com"
                          style={{ color: "var(--text-2)", textDecoration: "underline" }}
                        >
                          support@dfxtrading.com
                        </a>
                      </p>
                    </div>
                  </div>
                  <p style={{ fontSize: 13.5, color: "var(--text-3)" }}>
                    We aim to acknowledge and address all privacy and account data requests within
                    30 days.
                  </p>
                </div>
              </section>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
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
                  <Link to="/">Dashboard</Link>
                </li>
                <li>
                  <Link to="/">Trading Journal</Link>
                </li>
                <li>
                  <Link to="/">Analytics</Link>
                </li>
              </ul>
            </div>
            <div>
              <h5>Tools</h5>
              <ul>
                <li>
                  <Link to="/">Position Calculator</Link>
                </li>
                <li>
                  <Link to="/">Economic Calendar</Link>
                </li>
                {!isPromo && (
                  <li>
                    <Link to="/">Coupons</Link>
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
                {!isPromo && (
                  <li>
                    <Link to="/pricing">Demo</Link>
                  </li>
                )}
                <li>
                  <Link to="/privacy-policy" style={{ color: "var(--flame-1)", fontWeight: 600 }}>
                    Privacy Policy
                  </Link>
                </li>
              </ul>
            </div>
          </div>
          <div className="foot-bottom">
            <span>&copy; 2026 DFX. All rights reserved.</span>
            <span>
              <Link to="/privacy-policy" style={{ color: "var(--text-2)" }}>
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
