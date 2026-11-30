// DFX TRADING – 3 MONTH FREE ACCESS
// Promotional period: November 2, 2026 – February 2, 2027
// Temporarily hide pricing, discounts, trial information and checkout.
// IMPORTANT: Restore the original subscription and pricing system
// only after receiving explicit approval from the project owner.

import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useState, useRef, useEffect, type ReactNode } from "react";
import { isFreePromotionActive } from "@/lib/promotional-config";
import {
  LayoutGrid,
  BookOpen,
  Receipt,
  Briefcase,
  PenLine,
  BarChart3,
  Clock,
  Calculator,
  Tag,
  LineChart,
  CreditCard,
  LogOut,
  Menu,
  X,
  CalendarDays,
  Sparkles,
  User,
  ListChecks,
  HelpCircle,
  Moon,
  Sun,
  MoreVertical,
  MoreHorizontal,
  ChevronRight,
  ChevronLeft,
  Globe,
} from "lucide-react";
import { Logo } from "./Logo";
import { BacktestWaveformIcon } from "./backtest-live/BacktestWaveformIcon";
import { TvIconSuperchart } from "./superchart/SuperchartIcons";
import { supabase } from "@/integrations/supabase/client";
import { useActiveAccount, useRows, useUser } from "@/lib/data";
import { useTheme } from "@/lib/theme";
import { ProfileSettingsModal } from "./ProfileSettingsModal";
import { CustomChecklistModal } from "./CustomChecklistModal";
import { HelpSupportModal } from "./HelpSupportModal";
import { TrialBanner } from "./TrialBanner";
import { toast } from "sonner";

const main = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutGrid },
  { to: "/journal", label: "Daily Journal", icon: BookOpen },
  { to: "/trades", label: "Trading Journal", icon: Receipt },
  { to: "/portfolio", label: "My Portfolio", icon: Briefcase },
  { to: "/notebook", label: "Notebook", icon: PenLine },
  { to: "/analytics", label: "Analytics", icon: BarChart3 },
] as const;

const backtestedArea = [
  { to: "/backtesting", label: "Backtested Trades", icon: LayoutGrid },
  { to: "/statistics-center", label: "Statistics Center", icon: BarChart3 },
  { to: "/backtest-live", label: "Backtest Live", icon: BacktestWaveformIcon },
  { to: "/dfx-superchart", label: "DFX Superchart", icon: TvIconSuperchart },
] as const;

const tools = [
  { to: "/calendar", label: "Economic Calendar", icon: Globe },
  { to: "/calculator", label: "Position Calculator", icon: Calculator },
  { to: "/coupons", label: "Coupons", icon: Tag },
  { to: "/payouts", label: "Payouts", icon: CreditCard },
] as const;

function Sidebar({
  drawer,
  onNav,
  collapsed,
  onToggleCollapse,
}: {
  drawer?: boolean;
  onNav?: () => void;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}) {
  const { data: me } = useUser();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const isPromo = isFreePromotionActive();
  const visibleTools: readonly (typeof tools)[number][] = isPromo
    ? tools.filter((t) => t.to !== "/coupons")
    : tools;

  const [menuOpen, setMenuOpen] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showChecklistModal, setShowChecklistModal] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const name = me?.profile?.full_name || me?.user.email?.split("@")[0] || "Trader";
  const email = me?.user.email || "trader@dfxtrading.com";
  const avatarUrl = me?.profile?.avatar_url || null;

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (supabase.auth as any).signOut();
    navigate({ to: "/", replace: true });
  }

  // Close dropdown on outside click or escape key
  useEffect(() => {
    if (!menuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  const link = (l: (typeof main)[number] | (typeof backtestedArea)[number] | (typeof tools)[number]) => (
    <Link
      key={l.to}
      to={l.to}
      className="side-link"
      activeProps={{ className: "side-link active" }}
      title={collapsed && !drawer ? l.label : undefined}
      onClick={() => {
        setMenuOpen(false);
        onNav?.();
      }}
    >
      <l.icon />
      <span>{l.label}</span>
      <ChevronRight size={14} className="side-link-arrow" />
    </Link>
  );

  return (
    <>
      <aside className={drawer ? "sidebar drawer" : collapsed ? "sidebar collapsed" : "sidebar"}>
        <div className="sidebar-brand-wrap">
          <Logo size={26} />
          {!drawer && onToggleCollapse && (
            <button
              type="button"
              className="side-collapse-btn"
              onClick={onToggleCollapse}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              <ChevronLeft size={14} />
            </button>
          )}
        </div>

        <div className="sidebar-nav-scroll">
          <div className="side-group">
            {main.map(link)}
          </div>

          <div className="side-label">BACKTESTED AREA</div>
          <div className="side-group">
            {backtestedArea.map(link)}
          </div>

          <div className="side-label">TOOLS</div>
          <div className="side-group">
            {visibleTools.map(link)}
          </div>
        </div>

        {/* Account Bar & Dropdown */}
        <div className="side-user-container" ref={menuRef}>
          {menuOpen && (
            <div
              className="account-dropdown"
              role="menu"
              aria-label="Account Menu"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="account-dropdown-head">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={name}
                    style={{ width: 32, height: 32, borderRadius: "50%", objectFit: "cover", flexShrink: 0 }}
                  />
                ) : (
                  <div className="avatar" style={{ width: 32, height: 32, fontSize: 12 }}>
                    {name.charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="account-dropdown-user">
                  <div className="account-dropdown-name">{name}</div>
                  <div className="account-dropdown-email">{email}</div>
                </div>
              </div>

              {!isPromo && <div className="account-dropdown-divider" />}

              {/* 1. Upgrade Plan: Temporarily hidden during 3-month free access promotion */}
              {!isPromo && (
                <button
                  type="button"
                  className="account-dropdown-item"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onNav?.();
                    navigate({ to: "/pricing" });
                  }}
                >
                  <Sparkles size={16} style={{ color: "var(--flame-1)" }} />
                  <span>Upgrade Plan</span>
                  <span
                    className="item-badge"
                    style={{
                      background: "rgba(255, 122, 24, 0.15)",
                      color: "var(--flame-1)",
                      border: "1px solid rgba(255, 122, 24, 0.3)",
                    }}
                  >
                    PRO
                  </span>
                </button>
              )}

              {/* 2. Profile Settings */}
              <button
                type="button"
                className="account-dropdown-item"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  setShowProfileModal(true);
                }}
              >
                <User size={16} />
                <span>Profile Settings</span>
              </button>

              {/* 3. Checklist Settings */}
              <button
                type="button"
                className="account-dropdown-item"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  setShowChecklistModal(true);
                }}
              >
                <ListChecks size={16} />
                <span>Checklist Settings</span>
              </button>

              {/* 4. Help & Support */}
              <button
                type="button"
                className="account-dropdown-item"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  setShowHelpModal(true);
                }}
              >
                <HelpCircle size={16} />
                <span>Help & Support</span>
              </button>

              {/* 5. Dark Mode / Light Mode */}
              <button
                type="button"
                className="account-dropdown-item"
                role="menuitem"
                onClick={() => {
                  toggleTheme();
                }}
              >
                {theme === "dark" ? (
                  <>
                    <Sun size={16} style={{ color: "#fbbf24" }} />
                    <span>Light Mode</span>
                  </>
                ) : (
                  <>
                    <Moon size={16} style={{ color: "#818cf8" }} />
                    <span>Dark Mode</span>
                  </>
                )}
              </button>

              <div className="account-dropdown-divider" />

              {/* 6. Sign Out */}
              <button
                type="button"
                className="account-dropdown-item danger"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  signOut();
                }}
              >
                <LogOut size={16} />
                <span>Sign Out</span>
              </button>
            </div>
          )}

          {/* Account Bar Trigger Button */}
          <div
            className={`side-user ${menuOpen ? "open" : ""}`}
            onClick={() => setMenuOpen(!menuOpen)}
            role="button"
            tabIndex={0}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setMenuOpen(!menuOpen);
              }
            }}
          >
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={name}
                className="avatar"
                style={{ objectFit: "cover" }}
              />
            ) : (
              <div className="avatar">{name.charAt(0).toUpperCase()}</div>
            )}
            <div className="side-user-meta">
              <div className="side-user-name">{name}</div>
              <div className="side-user-plan">{email}</div>
            </div>
            <button
              type="button"
              className="icon-btn side-user-toggle"
              aria-label="Account options"
              onClick={(e) => {
                e.stopPropagation();
                setMenuOpen(!menuOpen);
              }}
            >
              <MoreHorizontal size={18} />
            </button>
          </div>
        </div>
      </aside>

      {/* Modals opened from dropdown */}
      {showProfileModal && <ProfileSettingsModal onClose={() => setShowProfileModal(false)} />}
      {showChecklistModal && (
        <CustomChecklistModal
          onClose={() => setShowChecklistModal(false)}
          onSelectChecklist={(c) => {
            toast.success(`Checklist "${c.name}" active`);
            setShowChecklistModal(false);
          }}
        />
      )}
      {showHelpModal && <HelpSupportModal onClose={() => setShowHelpModal(false)} />}
    </>
  );
}

export function AccountSwitch() {
  const { data: accounts = [] } = useRows("accounts");
  const [acct, setAcct] = useActiveAccount();
  return (
    <select
      className="dfx-input"
      style={{ width: "auto" }}
      value={acct}
      onChange={(e) => setAcct(e.target.value)}
      aria-label="Active account"
    >
      <option value="all">All accounts</option>
      {accounts.map((a: any) => (
        <option key={a.id} value={a.id}>
          {a.name}
        </option>
      ))}
    </select>
  );
}

export function DashShell({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("dfx_sidebar_collapsed") === "true";
    }
    return false;
  });

  const handleToggleCollapse = () => {
    setCollapsed((prev) => {
      const next = !prev;
      if (typeof window !== "undefined") {
        localStorage.setItem("dfx_sidebar_collapsed", String(next));
      }
      return next;
    });
  };

  const { theme, toggleTheme } = useTheme();
  const date = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
  });
  return (
    <div className="dash-shell">
      <Sidebar collapsed={collapsed} onToggleCollapse={handleToggleCollapse} />
      {open && (
        <>
          <div className="drawer-back" onClick={() => setOpen(false)} />
          <Sidebar drawer onNav={() => setOpen(false)} />
        </>
      )}
      <div className="dash-body">
        <div className="dash-mobile-top">
          <Logo size={24} />
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <button
              type="button"
              className="icon-btn"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
              title={theme === "dark" ? "Light Mode" : "Dark Mode"}
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                background: "var(--surface)",
                border: "1px solid var(--border)",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {theme === "dark" ? (
                <Sun size={17} style={{ color: "#fbbf24" }} />
              ) : (
                <Moon size={17} />
              )}
            </button>
            <button className="hamburger" onClick={() => setOpen(!open)} aria-label="Menu">
              {open ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>

        {/* Pinned Desktop Header: Solid white background with light bottom shadow */}
        <header className="dash-pinned-header">
          <div className="dash-top-info">
            <h1>{title}</h1>
            <p>{subtitle}</p>
          </div>
          <div className="toolbar">
            {actions}
            <div className="date-chip">
              <CalendarDays size={18} />
              <div>
                <div className="l1">Session Date</div>
                <div className="l2">{date}</div>
              </div>
            </div>
          </div>
        </header>

        {/* Scrollable cards content area: only this area scrolls */}
        <main className="dash-main-scroll">
          <div className="dash-tab-glass">
            <TrialBanner />
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}

export function Modal({
  title,
  onClose,
  children,
  footer,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-label={title}>
        <div className="modal-head">
          <h3>{title}</h3>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        {children}
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}
