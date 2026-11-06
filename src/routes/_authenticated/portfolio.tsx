import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Plus, Wallet, Pencil, Trash2 } from "lucide-react";
import { DashShell } from "@/components/dfx/DashShell";
import { ProGate } from "@/components/dfx/ProGate";
import { NewTradingAccountModal } from "@/components/dfx/NewTradingAccountModal";
import { useActiveAccount, useRemove, useRows } from "@/lib/data";
import { computeStats, money, type Account } from "@/lib/trading";

export const Route = createFileRoute("/_authenticated/portfolio")({
  head: () => ({
    meta: [
      { title: "My Portfolio — DFX" },
      { name: "description", content: "Track every trading account." },
    ],
  }),
  component: Portfolio,
});

function Portfolio() {
  const { data: accounts = [] } = useRows("accounts");
  const { data: trades = [] } = useRows("trades");
  const remove = useRemove("accounts");
  const [active, setActive] = useActiveAccount();

  const [modalState, setModalState] = useState<{
    open: boolean;
    account: Account | null;
  }>({
    open: false,
    account: null,
  });

  const handleOpenAdd = () => {
    setModalState({ open: true, account: null });
  };

  const handleOpenEdit = (account: Account) => {
    setModalState({ open: true, account });
  };

  const handleCloseModal = () => {
    setModalState({ open: false, account: null });
  };

  return (
    <DashShell
      title="Portfolio Accounts"
      subtitle="Monitor account health, targets, and funded progress in one place."
    >
      <ProGate featureName="My Portfolio">

      {/* 2. Portfolio Header Card (ACCOUNTS SETUP / Portfolio) */}
      <div className="portfolio-header-card">
        <div className="portfolio-header-left">
          <div className="portfolio-header-badge">ACCOUNTS SETUP</div>
          <h2 className="portfolio-title">Portfolio</h2>
          <p className="portfolio-header-desc">Manage your trading accounts.</p>
        </div>
        <div className="portfolio-header-right">
          <button type="button" className="portfolio-add-btn" onClick={handleOpenAdd}>
            <Plus size={16} />
            <span>Add Account</span>
          </button>
        </div>
      </div>

      {/* 3. Empty State Card or Accounts List */}
      {accounts.length === 0 ? (
        <div className="portfolio-empty-card" onClick={handleOpenAdd} style={{ cursor: "pointer" }}>
          <div className="portfolio-empty-content">
            <Wallet className="portfolio-empty-icon" strokeWidth={1.5} />
            <p className="portfolio-empty-text">No accounts yet. Add your first trading account.</p>
          </div>
        </div>
      ) : (
        <div className="grid-3">
          {accounts.map((a) => {
            const t = trades.filter((x) => x.account_id === a.id);
            const s = computeStats(t);
            const bal = Number(a.starting_balance) + s.totalPnl;
            const exposure = t.reduce((acc, x) => acc + Number(x.risk_amount ?? 0), 0);
            return (
              <div
                key={a.id}
                className="panel"
                style={{ borderColor: active === a.id ? "var(--flame-1)" : undefined }}
              >
                <div className="panel-head">
                  <div>
                    <h4>{a.name}</h4>
                    <div className="faint" style={{ fontSize: 12.5, marginTop: 4 }}>
                      {a.broker || "—"} · {a.account_type} · {a.currency}
                    </div>
                  </div>
                  <div>
                    <button
                      className="icon-btn"
                      onClick={() => handleOpenEdit(a)}
                      aria-label="Edit account"
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      className="icon-btn"
                      onClick={() => confirm("Delete account?") && remove.mutate(a.id)}
                      aria-label="Delete account"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
                <div className="stat-val">{money(bal, false)}</div>
                <div className="stat-lbl" style={{ marginBottom: 18 }}>
                  Current balance
                </div>
                <div className="metrics-grid" style={{ fontSize: 13 }}>
                  <div>
                    <div className="faint">Total PnL</div>
                    <div className={`mono ${s.totalPnl >= 0 ? "stat-pos" : "stat-neg"}`}>
                      {money(s.totalPnl)}
                    </div>
                  </div>
                  <div>
                    <div className="faint">Trades</div>
                    <div className="mono">{s.total}</div>
                  </div>
                  <div>
                    <div className="faint">Win rate</div>
                    <div className="mono">{Math.round(s.winRate)}%</div>
                  </div>
                  <div>
                    <div className="faint">Exposure</div>
                    <div className="mono">{money(exposure, false)}</div>
                  </div>
                </div>
                <button
                  className={
                    active === a.id
                      ? "btn btn-primary btn-sm btn-block"
                      : "btn btn-ghost btn-sm btn-block"
                  }
                  style={{ marginTop: 18 }}
                  onClick={() => setActive(active === a.id ? "all" : a.id)}
                >
                  {active === a.id ? "Active account" : "Switch to this account"}
                </button>
              </div>
            );
          })}
        </div>
      )}
      </ProGate>

      {/* 4. New / Edit Trading Account Modal */}
      {modalState.open && (
        <NewTradingAccountModal account={modalState.account} onClose={handleCloseModal} />
      )}
    </DashShell>
  );
}
