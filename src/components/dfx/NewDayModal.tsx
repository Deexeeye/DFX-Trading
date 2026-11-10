import { useState, useEffect } from "react";
import {
  BookOpen,
  X,
  Plus,
  Trash2,
  Heart,
  Target,
  CheckSquare,
  Sparkles,
  Tag,
  PenLine,
  Check,
  Calculator,
} from "lucide-react";
import { useRows } from "@/lib/data";
import { money, getLocalDateString } from "@/lib/trading";
import {
  MOODS,
  PREDEFINED_TAGS,
  type MoodType,
  type AccountPlan,
  type FocusTask,
  type ParsedJournal,
} from "@/lib/journal";

interface NewDayModalProps {
  initialData?: ParsedJournal | null | undefined;
  initialDate?: string | undefined;
  onClose: () => void;
  onSave: (entry: {
    id?: string | undefined;
    date: string;
    title: string;
    gratitude: string;
    mood: MoodType | null;
    affirmation: string;
    tags: string[];
    accountPlans: AccountPlan[];
    focusTasks: FocusTask[];
    additionalNotes: string;
  }) => Promise<void>;
  onDelete?: ((id: string) => Promise<void>) | undefined;
  isSaving?: boolean | undefined;
}

export function NewDayModal({
  initialData,
  initialDate,
  onClose,
  onSave,
  onDelete,
  isSaving = false,
}: NewDayModalProps) {
  const { data: accounts = [] } = useRows("accounts");

  const [date, setDate] = useState(initialData?.date ?? initialDate ?? getLocalDateString());
  const [title, setTitle] = useState(initialData?.title ?? "");
  const [gratitude, setGratitude] = useState(initialData?.gratitude ?? "");
  const [mood, setMood] = useState<MoodType | null>(initialData?.mood ?? null);
  const [affirmation, setAffirmation] = useState(initialData?.affirmation ?? "");
  const [tags, setTags] = useState<string[]>(initialData?.tags ?? ["Trading"]);
  const [additionalNotes, setAdditionalNotes] = useState(initialData?.additionalNotes ?? "");

  // Daily Battle Plan: Account Plans
  const [accountPlans, setAccountPlans] = useState<AccountPlan[]>(initialData?.accountPlans ?? []);

  // Focus Tasks
  const [focusTasks, setFocusTasks] = useState<FocusTask[]>(initialData?.focusTasks ?? []);
  const [newTaskInput, setNewTaskInput] = useState("");

  const [isDirty, setIsDirty] = useState(false);

  // Mark form as dirty when fields change
  useEffect(() => {
    setIsDirty(true);
  }, [date, title, gratitude, mood, affirmation, tags, additionalNotes, accountPlans, focusTasks]);

  const handleClose = () => {
    if (isDirty) {
      const confirmLeave = window.confirm(
        "You have unsaved changes. Are you sure you want to close without saving?",
      );
      if (!confirmLeave) return;
    }
    onClose();
  };

  // Add a new trading account plan
  const addAccountPlan = () => {
    const firstAcct = accounts[0];
    const defaultBalance = Number(firstAcct?.current_balance ?? 10000);
    const newPlan: AccountPlan = {
      id: "plan_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
      accountId: firstAcct?.id ?? "",
      accountName: firstAcct?.name ?? "Trading Account",
      balance: defaultBalance,
      tradesTarget: "2–3",
      pipsTarget: "50",
      riskPercent: 1,
      calculatedRisk: (defaultBalance * 1) / 100,
    };
    setAccountPlans([...accountPlans, newPlan]);
  };

  const updateAccountPlan = (planId: string, field: keyof AccountPlan, val: unknown) => {
    setAccountPlans(
      accountPlans.map((p) => {
        if (p.id !== planId) return p;
        const updated = { ...p, [field]: val };
        // If account selection changed, sync balance and name
        if (field === "accountId") {
          const match = accounts.find((a: any) => a.id === val);
          if (match) {
            updated.accountName = match.name;
            updated.balance = Number(match.current_balance ?? 10000);
          }
        }
        // Recalculate risk amount
        const bal = Number(updated.balance ?? 0);
        const rPct = Number(updated.riskPercent ?? 0);
        updated.calculatedRisk = (bal * rPct) / 100;
        return updated;
      }),
    );
  };

  const removeAccountPlan = (planId: string) => {
    setAccountPlans(accountPlans.filter((p) => p.id !== planId));
  };

  // Focus Task methods
  const addTask = () => {
    const trimmed = newTaskInput.trim();
    if (!trimmed) return;
    const task: FocusTask = {
      id: "task_" + Date.now(),
      text: trimmed,
      completed: false,
    };
    setFocusTasks([...focusTasks, task]);
    setNewTaskInput("");
  };

  const toggleTask = (taskId: string) => {
    setFocusTasks(focusTasks.map((t) => (t.id === taskId ? { ...t, completed: !t.completed } : t)));
  };

  const removeTask = (taskId: string) => {
    setFocusTasks(focusTasks.filter((t) => t.id !== taskId));
  };

  // Tag toggle
  const toggleTag = (tagName: string) => {
    if (tags.includes(tagName)) {
      setTags(tags.filter((t) => t !== tagName));
    } else {
      setTags([...tags, tagName]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSave({
      ...(initialData?.id ? { id: initialData.id } : {}),
      date,
      title: title.trim() || "Daily Session",
      gratitude,
      mood,
      affirmation,
      tags,
      accountPlans,
      focusTasks,
      additionalNotes,
    });
  };

  return (
    <div
      className="modal-back"
      onMouseDown={(e) => e.target === e.currentTarget && handleClose()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-day-title"
    >
      <div className="modal modal-large new-day-modal">
        {/* Modal Header */}
        <div className="modal-head new-day-head">
          <div className="new-day-head-left">
            <div className="stat-ic flame" style={{ width: 38, height: 38 }}>
              <BookOpen size={20} />
            </div>
            <div>
              <h3 id="new-day-title">{initialData ? "Edit Day" : "New Day"}</h3>
              <p className="faint" style={{ fontSize: 13, marginTop: 2 }}>
                Log your daily trading journey.
              </p>
            </div>
          </div>
          <div className="new-day-head-right">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={handleSubmit}
              disabled={isSaving}
            >
              <Check size={14} /> {isSaving ? "Saving…" : "Save Day"}
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={handleClose}
              aria-label="Close dialog"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Modal Form Body — Two Column Layout */}
        <form onSubmit={handleSubmit} className="new-day-body-grid">
          {/* Left Column */}
          <div className="new-day-col">
            {/* Day Details Card */}
            <div className="panel form-sub-card">
              <div className="card-mini-title">Day Details</div>
              <div className="form-grid" style={{ marginTop: 12 }}>
                <div className="field">
                  <label>Title</label>
                  <input
                    type="text"
                    className="dfx-input"
                    placeholder="Day title..."
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                  />
                </div>
                <div className="field">
                  <label>Date</label>
                  <input
                    type="date"
                    className="dfx-input"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    required
                  />
                </div>
              </div>
            </div>

            {/* Gratitude Card */}
            <div className="panel form-sub-card">
              <div className="card-mini-title">
                <Heart size={15} className="flame-icon" /> Gratitude
              </div>
              <p className="faint" style={{ fontSize: 12.5, margin: "4px 0 10px" }}>
                What fills your heart with gratitude today...
              </p>
              <textarea
                className="dfx-input"
                rows={3}
                placeholder="What fills your heart with gratitude today..."
                value={gratitude}
                onChange={(e) => setGratitude(e.target.value)}
              />
            </div>

            {/* Daily Battle Plan Card */}
            <div className="panel form-sub-card">
              <div className="battle-plan-header">
                <div>
                  <div className="card-mini-title">
                    <Target size={15} className="flame-icon" /> Daily Battle Plan
                  </div>
                  <p className="faint" style={{ fontSize: 12.5, marginTop: 2 }}>
                    Set your targets before the session.
                  </p>
                </div>
                <button type="button" className="btn btn-ghost btn-xs" onClick={addAccountPlan}>
                  <Plus size={13} /> Add Account
                </button>
              </div>

              {accountPlans.length === 0 ? (
                <div className="empty-plan-box faint">
                  <p>No trading account planned for today.</p>
                  <button
                    type="button"
                    className="btn btn-ghost btn-xs"
                    onClick={addAccountPlan}
                    style={{ marginTop: 8 }}
                  >
                    + Add Trading Account
                  </button>
                </div>
              ) : (
                <div className="account-plans-list">
                  {accountPlans.map((plan) => (
                    <div key={plan.id} className="account-plan-box">
                      <div className="account-plan-top">
                        <select
                          className="dfx-input"
                          value={plan.accountId}
                          onChange={(e) => updateAccountPlan(plan.id, "accountId", e.target.value)}
                          style={{ flex: 1, maxWidth: 220 }}
                        >
                          {accounts.length === 0 ? (
                            <option value="">Default Account</option>
                          ) : (
                            accounts.map((a: any) => (
                              <option key={a.id} value={a.id}>
                                {a.name} ({a.currency ?? "USD"})
                              </option>
                            ))
                          )}
                        </select>
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => removeAccountPlan(plan.id)}
                          title="Remove Account Plan"
                          aria-label="Remove Account Plan"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>

                      <div className="account-plan-grid">
                        <div className="field">
                          <label>Account Balance ($)</label>
                          <input
                            type="number"
                            className="dfx-input mono"
                            value={plan.balance}
                            onChange={(e) =>
                              updateAccountPlan(plan.id, "balance", Number(e.target.value))
                            }
                          />
                        </div>
                        <div className="field">
                          <label>No. of Trades</label>
                          <input
                            type="text"
                            className="dfx-input mono"
                            placeholder="2–3"
                            value={plan.tradesTarget}
                            onChange={(e) =>
                              updateAccountPlan(plan.id, "tradesTarget", e.target.value)
                            }
                          />
                        </div>
                        <div className="field">
                          <label>Pips Target</label>
                          <input
                            type="text"
                            className="dfx-input mono"
                            placeholder="50"
                            value={plan.pipsTarget}
                            onChange={(e) =>
                              updateAccountPlan(plan.id, "pipsTarget", e.target.value)
                            }
                          />
                        </div>
                        <div className="field">
                          <label>Risk %</label>
                          <input
                            type="number"
                            step="0.1"
                            min="0"
                            max="100"
                            className="dfx-input mono"
                            placeholder="1"
                            value={plan.riskPercent}
                            onChange={(e) =>
                              updateAccountPlan(plan.id, "riskPercent", Number(e.target.value))
                            }
                          />
                        </div>
                      </div>

                      <div className="plan-risk-calc-row">
                        <span className="faint" style={{ fontSize: 12 }}>
                          Calculated Risk:
                        </span>
                        <span className="mono plan-risk-val">
                          {money(plan.calculatedRisk, false)}
                        </span>
                        <span className="faint" style={{ fontSize: 11 }}>
                          ({plan.riskPercent}% of {money(plan.balance, false)})
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Focus Tasks Card */}
            <div className="panel form-sub-card">
              <div className="card-mini-title">
                <CheckSquare size={15} className="flame-icon" /> Focus Tasks
              </div>
              <div className="task-add-row" style={{ marginTop: 10 }}>
                <input
                  type="text"
                  className="dfx-input"
                  placeholder="Add a focus task..."
                  value={newTaskInput}
                  onChange={(e) => setNewTaskInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addTask();
                    }
                  }}
                />
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={addTask}
                  disabled={!newTaskInput.trim()}
                >
                  <Plus size={14} /> Add
                </button>
              </div>

              {focusTasks.length === 0 ? (
                <p className="faint" style={{ fontSize: 12.5, marginTop: 12 }}>
                  No focus tasks added for today.
                </p>
              ) : (
                <div className="task-list-items" style={{ marginTop: 12 }}>
                  {focusTasks.map((t) => (
                    <div key={t.id} className="task-row-item">
                      <label className="task-check-label">
                        <input
                          type="checkbox"
                          checked={t.completed}
                          onChange={() => toggleTask(t.id)}
                          className="task-checkbox"
                        />
                        <span className={`task-text ${t.completed ? "task-completed faint" : ""}`}>
                          {t.text}
                        </span>
                      </label>
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => removeTask(t.id)}
                        aria-label="Remove task"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Column */}
          <div className="new-day-col">
            {/* Mood Selector Card */}
            <div className="panel form-sub-card">
              <div className="card-mini-title">How are you feeling?</div>
              <div className="mood-options-grid" style={{ marginTop: 10 }}>
                {MOODS.map((m) => {
                  const isSelected = mood === m.type;
                  return (
                    <button
                      key={m.type}
                      type="button"
                      className={`mood-tile-btn ${isSelected ? "active" : ""}`}
                      onClick={() => setMood(m.type)}
                    >
                      <span className="mood-emoji">{m.emoji}</span>
                      <span className="mood-name">{m.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Today's Affirmation Card */}
            <div className="panel form-sub-card">
              <div className="card-mini-title">
                <Sparkles size={15} className="flame-icon" /> Today's Affirmation
              </div>
              <p className="faint" style={{ fontSize: 12.5, margin: "4px 0 10px" }}>
                Keep yourself focused on your edge and mindset.
              </p>
              <textarea
                className="dfx-input"
                rows={3}
                placeholder="I am disciplined, patient, and profitable..."
                value={affirmation}
                onChange={(e) => setAffirmation(e.target.value)}
              />
            </div>

            {/* Tags Card */}
            <div className="panel form-sub-card">
              <div className="card-mini-title">
                <Tag size={15} className="flame-icon" /> Tags
              </div>
              <div className="tag-pills-wrap" style={{ marginTop: 10 }}>
                {PREDEFINED_TAGS.map((tagName) => {
                  const isSelected = tags.includes(tagName);
                  return (
                    <button
                      key={tagName}
                      type="button"
                      className={`journal-tag-pill ${isSelected ? "active" : ""}`}
                      onClick={() => toggleTag(tagName)}
                    >
                      {tagName}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Additional Notes Card */}
            <div className="panel form-sub-card">
              <div className="card-mini-title">
                <PenLine size={15} className="flame-icon" /> Additional Notes
              </div>
              <p className="faint" style={{ fontSize: 12.5, margin: "4px 0 10px" }}>
                Any additional thoughts, observations, or market insights...
              </p>
              <textarea
                className="dfx-input"
                rows={4}
                placeholder="Any additional thoughts, observations, or market insights..."
                value={additionalNotes}
                onChange={(e) => setAdditionalNotes(e.target.value)}
              />
            </div>
          </div>
        </form>

        {/* Modal Footer */}
        <div className="modal-foot new-day-foot">
          {initialData?.id && onDelete && (
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={() => {
                if (window.confirm("Are you sure you want to delete this journal entry?")) {
                  onDelete(initialData.id);
                  onClose();
                }
              }}
              style={{ marginRight: "auto" }}
            >
              <Trash2 size={14} /> Delete Entry
            </button>
          )}
          <button type="button" className="btn btn-ghost btn-sm" onClick={handleClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={handleSubmit}
            disabled={isSaving}
          >
            <Check size={14} /> {isSaving ? "Saving…" : "Save Day"}
          </button>
        </div>
      </div>
    </div>
  );
}
