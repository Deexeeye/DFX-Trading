import { useState, useId } from "react";
import { Wallet, X, Plus, Loader2 } from "lucide-react";
import { useSave } from "@/lib/data";
import type { Account } from "@/lib/trading";
import { toast } from "sonner";

const BALANCE_PRESETS = [
  { label: "$5,000", value: 5000 },
  { label: "$10,000", value: 10000 },
  { label: "$20,000", value: 20000 },
  { label: "$50,000", value: 50000 },
  { label: "$100,000", value: 100000 },
  { label: "$200,000", value: 200000 },
];

const ACCOUNT_TYPES = [
  "Real Account",
  "Evaluation / Challenge",
  "Funded Account",
  "Personal",
  "Prop Account",
  "Demo",
];

const SPLIT_OPTIONS = [
  { label: "Select Split...", value: "" },
  { label: "100%", value: "100" },
  { label: "95%", value: "95" },
  { label: "90%", value: "90" },
  { label: "85%", value: "85" },
  { label: "80%", value: "80" },
  { label: "75%", value: "75" },
  { label: "70%", value: "70" },
  { label: "50%", value: "50" },
];

interface NewTradingAccountModalProps {
  account?: Account | null;
  onClose: () => void;
  onSuccess?: () => void;
}

export function NewTradingAccountModal({
  account,
  onClose,
  onSuccess,
}: NewTradingAccountModalProps) {
  const save = useSave("accounts");
  const isEdit = Boolean(account);

  const [name, setName] = useState(account?.name ?? "");
  const [accountType, setAccountType] = useState(account?.account_type ?? "Real Account");
  const [website, setWebsite] = useState(account?.broker ?? "");
  const [split, setSplit] = useState("");
  const [startingBalance, setStartingBalance] = useState<string>(
    account ? String(account.starting_balance) : "10000",
  );
  const [busy, setBusy] = useState(false);

  const nameId = useId();
  const typeId = useId();
  const websiteId = useId();
  const splitId = useId();
  const balanceId = useId();

  const currentNumBalance = Number(startingBalance);

  const handleSelectPreset = (val: number) => {
    setStartingBalance(String(val));
  };

  const handleBalanceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setStartingBalance(e.target.value);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const trimmedName = name.trim();
    if (!trimmedName) {
      toast.error("Please enter an account name");
      return;
    }

    const numBal = Number(startingBalance);
    if (isNaN(numBal) || numBal < 0) {
      toast.error("Please enter a valid starting balance");
      return;
    }

    setBusy(true);
    try {
      await save.mutateAsync({
        id: account?.id,
        name: trimmedName,
        broker: website.trim() || null,
        account_type: accountType,
        currency: account?.currency ?? "USD",
        starting_balance: numBal,
        current_balance: isEdit ? (account?.current_balance ?? numBal) : numBal,
      });

      onSuccess?.();
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to save account";
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="modal-back"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
      role="presentation"
    >
      <div
        className="new-account-modal"
        role="dialog"
        aria-labelledby="modal-title"
        aria-modal="true"
      >
        {/* Modal Header */}
        <div className="new-account-header">
          <div className="new-account-title-group">
            <Wallet className="new-account-wallet-icon" />
            <h3 id="modal-title" className="new-account-title">
              {isEdit ? "Edit Trading Account" : "New Trading Account"}
            </h3>
          </div>
          <button
            type="button"
            className="new-account-close-btn"
            onClick={onClose}
            disabled={busy}
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        {/* Modal Form */}
        <form onSubmit={handleSubmit} className="new-account-form">
          {/* 1. Account Name */}
          <div className="new-account-field">
            <label htmlFor={nameId} className="new-account-label">
              Account Name
            </label>
            <input
              id={nameId}
              type="text"
              className="new-account-input"
              placeholder="e.g. FTMO 100K Challenge"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              disabled={busy}
              autoFocus
            />
          </div>

          {/* 2. Account Type */}
          <div className="new-account-field">
            <label htmlFor={typeId} className="new-account-label">
              Account Type
            </label>
            <select
              id={typeId}
              className="new-account-select"
              value={accountType}
              onChange={(e) => setAccountType(e.target.value)}
              disabled={busy}
            >
              {ACCOUNT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </div>

          {/* 3. Website & Split (%) Row */}
          <div className="new-account-row">
            <div className="new-account-field">
              <label htmlFor={websiteId} className="new-account-label">
                Website
              </label>
              <input
                id={websiteId}
                type="text"
                className="new-account-input"
                placeholder="e.g. ftmo.com"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                disabled={busy}
              />
            </div>

            <div className="new-account-field">
              <label htmlFor={splitId} className="new-account-label">
                Split (%)
              </label>
              <select
                id={splitId}
                className="new-account-select"
                value={split}
                onChange={(e) => setSplit(e.target.value)}
                disabled={busy}
              >
                {SPLIT_OPTIONS.map((opt) => (
                  <option key={opt.label} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* 4. Starting Balance */}
          <div className="new-account-field">
            <label htmlFor={balanceId} className="new-account-label">
              Starting Balance
            </label>

            {/* 6 Preset Buttons (3x2 Grid) */}
            <div
              className="balance-presets-grid"
              role="group"
              aria-label="Starting balance presets"
            >
              {BALANCE_PRESETS.map((preset) => {
                const isSelected = currentNumBalance === preset.value;
                return (
                  <button
                    key={preset.value}
                    type="button"
                    className={`balance-preset-btn ${isSelected ? "active" : ""}`}
                    onClick={() => handleSelectPreset(preset.value)}
                    disabled={busy}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            {/* Custom Balance Input */}
            <input
              id={balanceId}
              type="number"
              step="any"
              min="0"
              className="new-account-input"
              value={startingBalance}
              onChange={handleBalanceChange}
              required
              disabled={busy}
            />
          </div>

          {/* 5. Submit Button */}
          <button type="submit" className="new-account-submit-btn" disabled={busy}>
            {busy ? (
              <>
                <Loader2 size={18} className="animate-spin" />
                <span>Saving Account...</span>
              </>
            ) : (
              <>
                <Plus size={18} />
                <span>{isEdit ? "Save Changes" : "Create Account"}</span>
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
