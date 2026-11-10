import { useState, useMemo, useEffect } from "react";
import {
  X,
  Check,
  Plus,
  CheckSquare,
  Sparkles,
  Link as LinkIcon,
  Upload,
  AlertCircle,
  Eye,
  TrendingUp,
  TrendingDown,
  DollarSign,
  Shield,
  Layers,
  Heart,
  BarChart2,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useRows, useSave } from "@/lib/data";
import {
  calcPnl,
  calcRR,
  outcomeOf,
  money,
  getLocalDateString,
  type Trade,
  type Outcome,
} from "@/lib/trading";
import {
  DEFAULT_CHECKLIST,
  DEFAULT_CHECKLIST_ITEMS,
  PSYCHOLOGY_EMOTIONS,
  calcTradeGrade,
  generateTradeNo,
  parseTradeSnapshot,
  serializeTradeSnapshot,
  parseChecklistFromNote,
  type CustomChecklist,
  type PsychologyEmotion,
  type TradeGrade,
  type TradeChecklistSnapshot,
} from "@/lib/trade-checklist";
import { CustomChecklistModal } from "./CustomChecklistModal";

interface TradeFormModalProps {
  trade?: Trade | null;
  onClose: () => void;
  totalExistingTrades?: number;
}

const COMMON_SYMBOLS = [
  "EURUSD",
  "GBPUSD",
  "USDJPY",
  "XAUUSD",
  "DXY",
  "BTCUSD",
  "US30",
  "NAS100",
  "AUDUSD",
  "USDCAD",
];

const SESSIONS = ["Asian", "London", "New York", "London/New York overlap", "Sydney", "Custom"];

export function TradeFormModal({ trade, onClose, totalExistingTrades = 0 }: TradeFormModalProps) {
  const { data: accounts = [] } = useRows("accounts");
  const { data: allNotes = [] } = useRows("notes");
  const saveTrade = useSave("trades");

  // Parse existing trade snapshot if editing
  const existingSnapshot = useMemo(() => {
    return parseTradeSnapshot(trade?.notes);
  }, [trade?.notes]);

  // Load custom checklists from Supabase notes table
  const customChecklists = useMemo(() => {
    return allNotes
      .filter((n: any) => n.category === "Checklist")
      .map((n: any) =>
        parseChecklistFromNote({
          id: n.id,
          title: n.title,
          content: n.content,
          created_at: n.created_at,
          updated_at: n.updated_at,
        }),
      );
  }, [allNotes]);

  // Available checklists: Default Checklist + user's custom checklists
  const availableChecklists = useMemo(() => {
    return [DEFAULT_CHECKLIST, ...customChecklists];
  }, [customChecklists]);

  // Form states
  const [tradeNo] = useState<string>(
    () =>
      existingSnapshot?.tradeNo ||
      (trade?.id
        ? `TR-${trade.id.slice(0, 5).toUpperCase()}`
        : generateTradeNo(totalExistingTrades)),
  );

  const [tradeDate, setTradeDate] = useState<string>(
    () => trade?.trade_date ?? getLocalDateString(),
  );

  const [session, setSession] = useState<string>(
    () => trade?.session ?? existingSnapshot?.session ?? "London",
  );

  const [symbol, setSymbol] = useState<string>(() => trade?.symbol ?? "EURUSD");
  const [customSymbol, setCustomSymbol] = useState<string>("");

  const [direction, setDirection] = useState<"Buy" | "Sell">(() => {
    if (trade?.direction === "Short" || trade?.direction === "Sell") return "Sell";
    return "Buy";
  });

  const [riskPercent, setRiskPercent] = useState<string>(() => {
    if (existingSnapshot?.riskPercent != null) return String(existingSnapshot.riskPercent);
    if (trade?.risk_amount) return "1";
    return "1.0";
  });

  const [slPips, setSlPips] = useState<string>(() => {
    if (existingSnapshot?.slPips != null) return String(existingSnapshot.slPips);
    return "15";
  });

  const [tpPips, setTpPips] = useState<string>(() => {
    if (existingSnapshot?.tpPips != null) return String(existingSnapshot.tpPips);
    return "45";
  });

  const [entryPrice, setEntryPrice] = useState<string>(() =>
    trade?.entry_price != null ? String(trade.entry_price) : "",
  );

  const [exitPrice, setExitPrice] = useState<string>(() =>
    trade?.exit_price != null ? String(trade.exit_price) : "",
  );

  const [quantity, setQuantity] = useState<string>(() =>
    trade?.quantity != null ? String(trade.quantity) : "1.0",
  );

  const [accountId, setAccountId] = useState<string>(() => trade?.account_id ?? "");

  const [pnlInput, setPnlInput] = useState<string>(() =>
    trade?.pnl != null ? String(trade.pnl) : "",
  );

  const [outcomeStatus, setOutcomeStatus] = useState<string>(() => {
    if (trade?.outcome) return trade.outcome;
    return "Open";
  });

  // PnL text color derived from outcome
  const [pnlColor, setPnlColor] = useState<string>(() => {
    const o = trade?.outcome ?? "Open";
    if (o === "Win") return "#22C55E";
    if (o === "Loss") return "#EF4444";
    return "inherit";
  });

  const [userNotes, setUserNotes] = useState<string>(() => {
    if (existingSnapshot?.notes) return existingSnapshot.notes;
    if (trade?.notes && !trade.notes.trim().startsWith("{")) return trade.notes;
    return "";
  });

  // ----- BEFORE Trade Screenshot -----
  const [beforeUrl, setBeforeUrl] = useState<string>(() => {
    // When editing, restore from snapshot.screenshotBefore or the trade's screenshot_url
    const snap = parseTradeSnapshot(trade?.notes);
    return snap?.screenshotBefore ?? trade?.screenshot_url ?? "";
  });
  const [beforeUrlInput, setBeforeUrlInput] = useState<string>("");
  const [beforeFile, setBeforeFile] = useState<File | null>(null);
  const [beforePreview, setBeforePreview] = useState<string | null>(null);

  // ----- AFTER Trade Screenshot -----
  const [afterUrl, setAfterUrl] = useState<string>(() => {
    const snap = parseTradeSnapshot(trade?.notes);
    return snap?.screenshotAfter ?? "";
  });
  const [afterUrlInput, setAfterUrlInput] = useState<string>("");
  const [afterFile, setAfterFile] = useState<File | null>(null);
  const [afterPreview, setAfterPreview] = useState<string | null>(null);

  const [isUploading, setIsUploading] = useState(false);

  // Load signed preview URLs when editing an existing trade
  useEffect(() => {
    const snap = parseTradeSnapshot(trade?.notes);
    const rawBefore = snap?.screenshotBefore ?? trade?.screenshot_url ?? null;
    const rawAfter = snap?.screenshotAfter ?? null;

    const resolve = (raw: string | null, setter: (v: string | null) => void) => {
      if (!raw) return;
      if (raw.startsWith("http") || raw.startsWith("data:")) {
        setter(raw);
      } else {
        supabase.storage
          .from("trade-screenshots")
          .createSignedUrl(raw, 3600)
          .then(({ data }) => { if (data?.signedUrl) setter(data.signedUrl); });
      }
    };
    resolve(rawBefore, setBeforePreview);
    resolve(rawAfter, setAfterPreview);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trade?.notes, trade?.screenshot_url]);

  // Active Checklist state
  const [selectedChecklistId, setSelectedChecklistId] = useState<string>(() => {
    return existingSnapshot?.checklistId ?? DEFAULT_CHECKLIST.id;
  });

  const activeChecklist = useMemo(() => {
    return availableChecklists.find((c) => c.id === selectedChecklistId) ?? DEFAULT_CHECKLIST;
  }, [availableChecklists, selectedChecklistId]);

  // Checked rules state (array of booleans corresponding to activeChecklist.items)
  const [checkedRules, setCheckedRules] = useState<boolean[]>(() => {
    if (existingSnapshot?.checklistItems) {
      return existingSnapshot.checklistItems.map((it) => it.checked);
    }
    return [false, false, false, false, false];
  });

  // When active checklist changes, adjust checkedRules array length
  useEffect(() => {
    setCheckedRules((prev) => {
      const next = [...prev];
      while (next.length < 5) next.push(false);
      return next.slice(0, 5);
    });
  }, [selectedChecklistId]);

  // Psychology Emotions state
  const [selectedEmotions, setSelectedEmotions] = useState<PsychologyEmotion[]>(() => {
    if (existingSnapshot?.psychology) return existingSnapshot.psychology;
    if (trade?.emotions) {
      const split = trade.emotions.split(",").map((s) => s.trim());
      return split.filter((s): s is PsychologyEmotion =>
        PSYCHOLOGY_EMOTIONS.includes(s as PsychologyEmotion),
      );
    }
    return ["Focused"];
  });

  // Modal open states
  const [showChecklistModal, setShowChecklistModal] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Track dirty state
  const markDirty = () => setIsDirty(true);

  // Auto-sign PnL and update color when Outcome changes
  useEffect(() => {
    if (outcomeStatus === "Breakeven") {
      setPnlInput("0");
      setPnlColor("inherit");
    } else if (outcomeStatus === "Win") {
      setPnlColor("#22C55E");
      setPnlInput((prev) => {
        if (prev === "" || prev === "0") return prev;
        const n = Number(prev);
        if (isNaN(n)) return prev;
        return n < 0 ? String(-n) : prev;
      });
    } else if (outcomeStatus === "Loss") {
      setPnlColor("#EF4444");
      setPnlInput((prev) => {
        if (prev === "" || prev === "0") return prev;
        const n = Number(prev);
        if (isNaN(n)) return prev;
        return n > 0 ? String(-n) : prev;
      });
    } else {
      // Open — preserve existing value and reset color
      setPnlColor("inherit");
    }
  }, [outcomeStatus]);

  // Toggle individual checklist rule
  const toggleRule = (index: number) => {
    markDirty();
    setCheckedRules((prev) => {
      const copy = [...prev];
      copy[index] = !copy[index];
      return copy;
    });
  };

  // Toggle individual emotion chip
  const toggleEmotion = (emotion: PsychologyEmotion) => {
    markDirty();
    setSelectedEmotions((prev) => {
      if (prev.includes(emotion)) {
        return prev.filter((e) => e !== emotion);
      } else {
        return [...prev, emotion];
      }
    });
  };

  // Summary counts
  const totalRules = 5;
  const checkedCount = checkedRules.filter(Boolean).length;
  const missingRules = totalRules - checkedCount;
  const tradeGrade: TradeGrade = calcTradeGrade(checkedCount, totalRules);

  // Price calculations
  const numEntry = entryPrice ? Number(entryPrice) : null;
  const numExit = exitPrice ? Number(exitPrice) : null;
  const numQty = quantity ? Number(quantity) : null;

  const autoPnl = useMemo(() => {
    return calcPnl({
      direction: direction === "Sell" ? "Short" : "Long",
      entry_price: numEntry,
      exit_price: numExit,
      quantity: numQty,
    });
  }, [direction, numEntry, numExit, numQty]);

  const autoRR = useMemo(() => {
    const sl = slPips ? Number(slPips) : null;
    const tp = tpPips ? Number(tpPips) : null;
    if (sl && tp && sl > 0) {
      return Number((tp / sl).toFixed(2));
    }
    return null;
  }, [slPips, tpPips]);

  // Effective PnL: user input if given, otherwise auto-calculated
  const effectivePnl = useMemo(() => {
    if (pnlInput !== "") return Number(pnlInput);
    if (autoPnl != null) return autoPnl;
    return 0;
  }, [pnlInput, autoPnl]);

  // Effective Outcome: user selected or auto determined from PnL
  const effectiveOutcome: Outcome | string = useMemo(() => {
    if (outcomeStatus && outcomeStatus !== "Open") return outcomeStatus;
    if (effectivePnl !== 0) return outcomeOf(effectivePnl);
    return outcomeStatus || "Open";
  }, [outcomeStatus, effectivePnl]);

  // Apply a URL for Before or After screenshot
  const applyUrl = (which: "before" | "after") => {
    const trimmed = (which === "before" ? beforeUrlInput : afterUrlInput).trim();
    if (!trimmed) { toast.error("Please enter a valid image URL."); return; }
    if (which === "before") { setBeforeUrl(trimmed); setBeforePreview(trimmed); }
    else { setAfterUrl(trimmed); setAfterPreview(trimmed); }
    markDirty();
    toast.success("Chart URL applied!");
  };

  // File selection handler for Before or After screenshot
  const handleFileSelect = (which: "before" | "after") =>
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (!file.type.startsWith("image/")) {
        toast.error("Please upload a valid image file (PNG, JPG, WebP).");
        return;
      }
      if (which === "before") setBeforeFile(file);
      else setAfterFile(file);
      markDirty();
      const reader = new FileReader();
      reader.onload = (ev) => {
        const data = ev.target?.result as string;
        if (which === "before") setBeforePreview(data);
        else setAfterPreview(data);
      };
      reader.readAsDataURL(file);
    };

  // Safe Close with dirty warning
  const handleClose = () => {
    if (isDirty) {
      const confirmLeave = window.confirm("You have unsaved trade details. Discard and close?");
      if (!confirmLeave) return;
    }
    onClose();
  };

  // Submit / TAKE TRADE
  const handleTakeTrade = async (e: React.FormEvent) => {
    e.preventDefault();

    const finalSymbol = (customSymbol.trim() || symbol).toUpperCase();
    if (!finalSymbol) {
      toast.error("Please select or enter a Symbol/Pair.");
      return;
    }

    if (!tradeDate) {
      toast.error("Please select a Trade Date.");
      return;
    }

    setIsSubmitting(true);

    try {
      // Helper: upload a File to Supabase Storage, return the storage path
      const uploadImg = async (file: File, label: string): Promise<string> => {
        const { data: u } = await supabase.auth.getUser();
        const userId = u.user?.id ?? "anonymous";
        const cleanName = file.name.replace(/[^\w.-]/g, "_");
        const filePath = `${userId}/${Date.now()}_${label}_${cleanName}`;
        const { error } = await supabase.storage
          .from("trade-screenshots")
          .upload(filePath, file, { upsert: true });
        if (error) throw error;
        return filePath;
      };

      setIsUploading(true);
      // Resolve final Before screenshot path/url
      let finalBefore: string | null = beforeUrl || null;
      if (beforeFile) finalBefore = await uploadImg(beforeFile, "before");

      // Resolve final After screenshot path/url
      let finalAfter: string | null = afterUrl || null;
      if (afterFile) finalAfter = await uploadImg(afterFile, "after");
      setIsUploading(false);

      // Build historical checklist snapshot
      const checklistItemsSnapshot = activeChecklist.items.map((itemText: string, idx: number) => ({
        text: itemText,
        checked: Boolean(checkedRules[idx]),
      }));

      const snapshot: TradeChecklistSnapshot = {
        v: 2,
        tradeNo,
        grade: tradeGrade,
        checklistId: activeChecklist.id,
        checklistName: activeChecklist.name,
        checklistItems: checklistItemsSnapshot,
        checkedCount,
        totalRules,
        missingRules,
        psychology: selectedEmotions,
        riskPercent: riskPercent ? Number(riskPercent) : undefined,
        slPips: slPips ? Number(slPips) : undefined,
        tpPips: tpPips ? Number(tpPips) : undefined,
        session,
        notes: userNotes.trim() || undefined,
        screenshotBefore: finalBefore ?? undefined,
        screenshotAfter: finalAfter ?? undefined,
      };

      const serializedSnapshot = serializeTradeSnapshot(snapshot);

      // Calculate account percentage if linked
      const acct = accounts.find((a: any) => a.id === accountId);
      const startingBal = acct ? Number(acct.starting_balance) : 0;
      const pnlPct = startingBal > 0 ? (effectivePnl / startingBal) * 100 : null;

      // Construct payload compatible with Supabase trades table
      const tradePayload = {
        ...(trade?.id ? { id: trade.id } : {}),
        account_id: accountId || null,
        symbol: finalSymbol,
        market: "Forex",
        direction: direction === "Sell" ? "Short" : "Long",
        entry_price: numEntry,
        exit_price: numExit,
        stop_loss:
          numEntry && slPips
            ? numEntry - Number(slPips) * (direction === "Buy" ? 0.0001 : -0.0001)
            : null,
        take_profit:
          numEntry && tpPips
            ? numEntry + Number(tpPips) * (direction === "Buy" ? 0.0001 : -0.0001)
            : null,
        quantity: numQty,
        risk_amount: riskPercent && startingBal ? (Number(riskPercent) / 100) * startingBal : null,
        reward_amount: null,
        risk_reward_ratio: autoRR,
        pnl: effectivePnl,
        pnl_percentage: pnlPct != null ? Number(pnlPct.toFixed(2)) : null,
        outcome: effectiveOutcome,
        setup: `${tradeGrade} Setup`, // Grade stored in setup for instant filter & badge compatibility
        session,
        trade_date: tradeDate,
        notes: serializedSnapshot, // 100% snapshot integrity
        emotions: selectedEmotions.join(", "),
        screenshot_url: finalBefore, // 'before' is the primary DB column for backward compat
        tags: [tradeGrade, session, direction].filter(Boolean),
      };

      await saveTrade.mutateAsync(tradePayload);
      toast.success(trade?.id ? "Trade updated successfully!" : "Trade logged successfully!");
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to record trade.";
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
      setIsUploading(false);
    }
  };

  return (
    <>
      <div
        className="modal-back add-trade-modal-backdrop"
        onMouseDown={(e) => e.target === e.currentTarget && handleClose()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-trade-title"
        style={{ zIndex: 110 }}
      >
        <div className="modal modal-large add-trade-modal">
          {/* Header */}
          <div className="modal-head" style={{ marginBottom: 16 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div className="stat-ic flame" style={{ width: 40, height: 40 }}>
                <Sparkles size={20} />
              </div>
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <h3 id="add-trade-title" style={{ fontSize: 20 }}>
                    {trade ? "Edit Trade" : "Add Trade"}
                  </h3>
                  <span
                    className="chip"
                    style={{
                      fontSize: 11,
                      background: "rgba(255, 122, 24, 0.15)",
                      color: "var(--flame-1)",
                      fontWeight: 700,
                    }}
                  >
                    {tradeNo}
                  </span>
                </div>
                <p className="faint" style={{ fontSize: 12.5, marginTop: 2 }}>
                  Log trade execution, confluence checklist, psychology, and performance.
                </p>
              </div>
            </div>
            <button
              type="button"
              className="icon-btn"
              onClick={handleClose}
              aria-label="Close dialog"
            >
              <X size={18} />
            </button>
          </div>

          {/* Form Body - Scrollable */}
          <form
            onSubmit={handleTakeTrade}
            className="add-trade-form-grid"
            style={{ maxHeight: "76vh", overflowY: "auto", paddingRight: 4 }}
          >
            {/* Top Row: Two Columns on Desktop */}
            <div className="trade-form-cols">
              {/* LEFT COLUMN: Trade Details + Confirmation Checklist */}
              <div
                className="trade-form-col-main"
                style={{ display: "flex", flexDirection: "column", gap: 18 }}
              >
                {/* SECTION A: TRADE DETAILS */}
                <div className="panel form-sub-card">
                  <div
                    className="card-mini-title"
                    style={{ marginBottom: 12, display: "flex", alignItems: "center", gap: 8 }}
                  >
                    <BarChart2 size={16} className="flame-icon" />
                    <span>Trade Details</span>
                  </div>

                  <div className="form-grid" style={{ gap: 12 }}>
                    {/* Trade No & Date */}
                    <div className="field">
                      <label>Trade No.</label>
                      <input
                        type="text"
                        className="dfx-input mono"
                        value={tradeNo}
                        readOnly
                        style={{ opacity: 0.85, cursor: "not-allowed" }}
                      />
                    </div>

                    <div className="field">
                      <label>Date</label>
                      <input
                        type="date"
                        className="dfx-input"
                        value={tradeDate}
                        onChange={(e) => {
                          setTradeDate(e.target.value);
                          markDirty();
                        }}
                        required
                      />
                    </div>

                    {/* Session & Symbol */}
                    <div className="field">
                      <label>Session</label>
                      <select
                        className="dfx-input"
                        value={session}
                        onChange={(e) => {
                          setSession(e.target.value);
                          markDirty();
                        }}
                      >
                        {SESSIONS.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="field">
                      <label>Symbol / Pair</label>
                      <select
                        className="dfx-input"
                        value={symbol}
                        onChange={(e) => {
                          setSymbol(e.target.value);
                          markDirty();
                        }}
                      >
                        {COMMON_SYMBOLS.map((sym) => (
                          <option key={sym} value={sym}>
                            {sym}
                          </option>
                        ))}
                        <option value="CUSTOM">Custom Symbol…</option>
                      </select>
                    </div>

                    {/* Custom symbol input if selected */}
                    {symbol === "CUSTOM" && (
                      <div className="field span-all">
                        <label>Custom Symbol Name</label>
                        <input
                          type="text"
                          className="dfx-input"
                          placeholder="e.g., SOLUSD, NVDA, US100"
                          value={customSymbol}
                          onChange={(e) => {
                            setCustomSymbol(e.target.value);
                            markDirty();
                          }}
                          required
                        />
                      </div>
                    )}

                    {/* Direction: Buy (Long) / Sell (Short) */}
                    <div className="field span-all">
                      <label>Direction</label>
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                        <button
                          type="button"
                          className={`btn ${direction === "Buy" ? "btn-primary" : "btn-ghost"}`}
                          style={{
                            justifyContent: "center",
                            background:
                              direction === "Buy"
                                ? "linear-gradient(135deg, #10b981, #059669)"
                                : undefined,
                            borderColor: direction === "Buy" ? "#10b981" : undefined,
                            fontWeight: 700,
                          }}
                          onClick={() => {
                            setDirection("Buy");
                            markDirty();
                          }}
                        >
                          <TrendingUp size={16} /> BUY (Long)
                        </button>
                        <button
                          type="button"
                          className={`btn ${direction === "Sell" ? "btn-primary" : "btn-ghost"}`}
                          style={{
                            justifyContent: "center",
                            background:
                              direction === "Sell"
                                ? "linear-gradient(135deg, #ef4444, #dc2626)"
                                : undefined,
                            borderColor: direction === "Sell" ? "#ef4444" : undefined,
                            fontWeight: 700,
                          }}
                          onClick={() => {
                            setDirection("Sell");
                            markDirty();
                          }}
                        >
                          <TrendingDown size={16} /> SELL (Short)
                        </button>
                      </div>
                    </div>

                    {/* Risk %, SL Pips, TP Pips */}
                    <div className="field">
                      <label>Risk %</label>
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        max="100"
                        className="dfx-input mono"
                        placeholder="1.0"
                        value={riskPercent}
                        onChange={(e) => {
                          setRiskPercent(e.target.value);
                          markDirty();
                        }}
                      />
                    </div>

                    <div className="field">
                      <label>SL Pips</label>
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        className="dfx-input mono"
                        placeholder="15"
                        value={slPips}
                        onChange={(e) => {
                          setSlPips(e.target.value);
                          markDirty();
                        }}
                      />
                    </div>

                    <div className="field">
                      <label>TP Pips</label>
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        className="dfx-input mono"
                        placeholder="45"
                        value={tpPips}
                        onChange={(e) => {
                          setTpPips(e.target.value);
                          markDirty();
                        }}
                      />
                    </div>



                    <div className="field">
                      <label>Position Size (Lots)</label>
                      <input
                        type="number"
                        step="any"
                        className="dfx-input mono"
                        placeholder="1.0"
                        value={quantity}
                        onChange={(e) => {
                          setQuantity(e.target.value);
                          markDirty();
                        }}
                      />
                    </div>

                    {/* Outcome Status & PnL */}
                    <div className="field">
                      <label>Outcome</label>
                      <select
                        className="dfx-input"
                        value={outcomeStatus}
                        onChange={(e) => {
                          setOutcomeStatus(e.target.value);
                          markDirty();
                        }}
                      >
                        <option value="Open">Open / In Progress</option>
                        <option value="Win">Win</option>
                        <option value="Loss">Loss</option>
                        <option value="Breakeven">Breakeven</option>
                      </select>
                    </div>

                    <div className="field">
                      <label>PnL ($)</label>
                      <input
                        type="number"
                        step="any"
                        className="dfx-input mono"
                        placeholder={autoPnl != null ? `Auto: ${autoPnl.toFixed(2)}` : "e.g. 250"}
                        value={pnlInput}
                        onChange={(e) => {
                          setPnlInput(e.target.value);
                          markDirty();
                        }}
                        style={{ color: pnlColor }}
                      />
                    </div>
                  </div>
                </div>

                {/* SECTION B: CONFIRMATION CHECKLIST */}
                <div className="panel form-sub-card">
                  {/* Checklist Header */}
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      flexWrap: "wrap",
                      gap: 10,
                      marginBottom: 14,
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <CheckSquare size={16} className="flame-icon" />
                      <span
                        style={{
                          fontWeight: 700,
                          fontSize: 14,
                          textTransform: "uppercase",
                          letterSpacing: 0.5,
                        }}
                      >
                        Confirmation Checklist
                      </span>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      {/* Live Counter Badge */}
                      <span
                        className="chip"
                        style={{
                          fontSize: 12,
                          fontWeight: 700,
                          padding: "4px 10px",
                          background:
                            checkedCount === 5
                              ? "rgba(52, 211, 153, 0.15)"
                              : checkedCount >= 3
                                ? "rgba(255, 122, 24, 0.15)"
                                : "rgba(255, 255, 255, 0.08)",
                          color:
                            checkedCount === 5
                              ? "var(--win)"
                              : checkedCount >= 3
                                ? "var(--flame-1)"
                                : "var(--text-2)",
                        }}
                      >
                        {checkedCount}/{totalRules} Confirmed
                      </span>

                      {/* Create Custom Checklist button */}
                      <button
                        type="button"
                        className="btn btn-xs"
                        onClick={() => setShowChecklistModal(true)}
                        style={{
                          whiteSpace: "nowrap",
                          background: "linear-gradient(135deg, #FF6A00 0%, #FF0054 100%)",
                          color: "#FFFFFF",
                          border: "none",
                        }}
                      >
                        <Plus size={13} /> Create Custom Checklist
                      </button>
                    </div>
                  </div>

                  {/* Checklist Selector Dropdown */}
                  <div className="field" style={{ marginBottom: 14 }}>
                    <label>Select Checklist Template</label>
                    <select
                      className="dfx-input"
                      value={selectedChecklistId}
                      onChange={(e) => {
                        setSelectedChecklistId(e.target.value);
                        setCheckedRules([false, false, false, false, false]);
                        markDirty();
                      }}
                    >
                      {availableChecklists.map((cl) => (
                        <option key={cl.id} value={cl.id}>
                          {cl.name} (5 rules)
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* 5 Circular Checklist Items */}
                  <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    {activeChecklist.items.map((ruleText: string, idx: number) => {
                      const isChecked = Boolean(checkedRules[idx]);
                      return (
                        <div
                          key={idx}
                          onClick={() => toggleRule(idx)}
                          className={`checklist-item-row ${isChecked ? "active" : ""}`}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 12,
                            padding: "10px 14px",
                            borderRadius: "var(--radius-sm)",
                            background: isChecked
                              ? "rgba(255, 122, 24, 0.08)"
                              : "rgba(255, 255, 255, 0.025)",
                            border: isChecked
                              ? "1px solid rgba(255, 122, 24, 0.4)"
                              : "1px solid var(--border)",
                            cursor: "pointer",
                            transition: "all 0.15s ease",
                          }}
                        >
                          {/* Circular Checkbox */}
                          <div
                            className={`circular-checkbox ${isChecked ? "checked" : ""}`}
                            style={{
                              width: 22,
                              height: 22,
                              borderRadius: "50%",
                              border: isChecked
                                ? "2px solid var(--flame-1)"
                                : "2px solid rgba(255, 255, 255, 0.25)",
                              background: isChecked ? "var(--flame-1)" : "transparent",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              flexShrink: 0,
                              transition: "all 0.15s ease",
                            }}
                          >
                            {isChecked && <Check size={13} color="#fff" strokeWidth={3} />}
                          </div>

                          {/* Rule Text */}
                          <span
                            style={{
                              fontSize: 13,
                              color: isChecked ? "var(--text-1)" : "var(--text-2)",
                              fontWeight: isChecked ? 600 : 400,
                              lineHeight: 1.4,
                              userSelect: "none",
                            }}
                          >
                            {ruleText}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* SECTION C: PSYCHOLOGY BEFORE ENTRY */}
                <div className="panel form-sub-card">
                  <div
                    className="card-mini-title"
                    style={{ marginBottom: 4, display: "flex", alignItems: "center", gap: 8 }}
                  >
                    <Heart size={16} className="flame-icon" />
                    <span>Psychology Before Entry</span>
                  </div>
                  <p className="faint" style={{ fontSize: 12.5, marginBottom: 12 }}>
                    Identify your emotional state prior to executing the trade. (Select all that
                    apply)
                  </p>

                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                    {PSYCHOLOGY_EMOTIONS.map((emotion) => {
                      const isSelected = selectedEmotions.includes(emotion);
                      return (
                        <button
                          key={emotion}
                          type="button"
                          onClick={() => toggleEmotion(emotion)}
                          className={`psych-chip ${isSelected ? "active" : ""}`}
                          style={{
                            padding: "6px 14px",
                            borderRadius: "100px",
                            border: isSelected
                              ? "1px solid var(--flame-1)"
                              : "1px solid var(--border)",
                            background: isSelected
                              ? "rgba(255, 122, 24, 0.15)"
                              : "rgba(255, 255, 255, 0.03)",
                            color: isSelected ? "var(--flame-1)" : "var(--text-2)",
                            fontWeight: isSelected ? 700 : 500,
                            fontSize: 12.5,
                            cursor: "pointer",
                            transition: "all 0.15s ease",
                            display: "flex",
                            alignItems: "center",
                            gap: 6,
                          }}
                        >
                          {isSelected && <Check size={12} strokeWidth={3} />}
                          <span>{emotion}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* RIGHT COLUMN: Proof/Snapshots, Linked Account, Trade Summary Card */}
              <div
                className="trade-form-col-side"
                style={{ display: "flex", flexDirection: "column", gap: 18 }}
              >
                {/* SECTION F: TRADE SUMMARY CARD (STICKY / PROMINENT) */}
                <div
                  className="panel form-sub-card"
                  style={{
                    border: "1px solid rgba(255, 122, 24, 0.35)",
                    background:
                      "linear-gradient(135deg, rgba(255, 122, 24, 0.06), rgba(127, 0, 255, 0.04))",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      marginBottom: 14,
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <Sparkles size={16} className="flame-icon" />
                      <span
                        style={{
                          fontWeight: 700,
                          fontSize: 14,
                          textTransform: "uppercase",
                          letterSpacing: 0.5,
                        }}
                      >
                        Trade Summary
                      </span>
                    </div>

                    {/* Trade Grade Badge */}
                    <div
                      style={{
                        padding: "4px 12px",
                        borderRadius: "100px",
                        fontSize: 13,
                        fontWeight: 800,
                        fontFamily: "Space Grotesk, sans-serif",
                        letterSpacing: 0.5,
                        background:
                          tradeGrade === "A+"
                            ? "var(--grad-flame)"
                            : tradeGrade === "A"
                              ? "rgba(52, 211, 153, 0.2)"
                              : tradeGrade === "B"
                                ? "rgba(0, 198, 255, 0.2)"
                                : "rgba(255, 255, 255, 0.1)",
                        color:
                          tradeGrade === "A+"
                            ? "#fff"
                            : tradeGrade === "A"
                              ? "var(--win)"
                              : tradeGrade === "B"
                                ? "var(--tech-2)"
                                : "var(--text-2)",
                        border: tradeGrade === "A+" ? "none" : "1px solid currentColor",
                        boxShadow:
                          tradeGrade === "A+" ? "0 0 16px rgba(255, 122, 24, 0.4)" : undefined,
                      }}
                    >
                      {tradeGrade} GRADE
                    </div>
                  </div>

                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "1fr 1fr",
                      gap: 12,
                      padding: "12px 0",
                      borderTop: "1px solid var(--border)",
                      borderBottom: "1px solid var(--border)",
                    }}
                  >
                    <div>
                      <div
                        className="faint"
                        style={{ fontSize: 11, textTransform: "uppercase", letterSpacing: 0.5 }}
                      >
                        Direction
                      </div>
                      <div
                        style={{
                          marginTop: 2,
                          fontWeight: 700,
                          fontSize: 14,
                          color: direction === "Buy" ? "var(--win)" : "var(--loss)",
                        }}
                      >
                        {direction === "Buy" ? "BUY (Long)" : "SELL (Short)"}
                      </div>
                    </div>

                    <div>
                      <div
                        className="faint"
                        style={{ fontSize: 11, textTransform: "uppercase", letterSpacing: 0.5 }}
                      >
                        Pair / Symbol
                      </div>
                      <div className="mono" style={{ marginTop: 2, fontWeight: 700, fontSize: 14 }}>
                        {(customSymbol.trim() || symbol).toUpperCase()}
                      </div>
                    </div>

                    <div>
                      <div
                        className="faint"
                        style={{ fontSize: 11, textTransform: "uppercase", letterSpacing: 0.5 }}
                      >
                        Session
                      </div>
                      <div style={{ marginTop: 2, fontWeight: 600, fontSize: 13 }}>{session}</div>
                    </div>

                    <div>
                      <div
                        className="faint"
                        style={{ fontSize: 11, textTransform: "uppercase", letterSpacing: 0.5 }}
                      >
                        Risk / Reward
                      </div>
                      <div
                        className="mono"
                        style={{
                          marginTop: 2,
                          fontWeight: 700,
                          fontSize: 13,
                          color: "var(--flame-1)",
                        }}
                      >
                        {autoRR ? `1:${autoRR}` : "—"}
                      </div>
                    </div>
                  </div>

                  {/* Rules Breakdown */}
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(3, 1fr)",
                      gap: 8,
                      marginTop: 12,
                      textAlign: "center",
                    }}
                  >
                    <div
                      style={{
                        padding: "8px",
                        background: "rgba(255,255,255,0.03)",
                        borderRadius: "var(--radius-sm)",
                      }}
                    >
                      <div className="faint" style={{ fontSize: 10, textTransform: "uppercase" }}>
                        Total Rules
                      </div>
                      <div className="mono" style={{ fontSize: 16, fontWeight: 700, marginTop: 2 }}>
                        {totalRules}
                      </div>
                    </div>

                    <div
                      style={{
                        padding: "8px",
                        background: "rgba(52, 211, 153, 0.08)",
                        borderRadius: "var(--radius-sm)",
                      }}
                    >
                      <div
                        style={{ fontSize: 10, textTransform: "uppercase", color: "var(--win)" }}
                      >
                        Checked
                      </div>
                      <div
                        className="mono"
                        style={{ fontSize: 16, fontWeight: 700, marginTop: 2, color: "var(--win)" }}
                      >
                        {checkedCount}
                      </div>
                    </div>

                    <div
                      style={{
                        padding: "8px",
                        background: "rgba(248, 113, 113, 0.08)",
                        borderRadius: "var(--radius-sm)",
                      }}
                    >
                      <div
                        style={{ fontSize: 10, textTransform: "uppercase", color: "var(--loss)" }}
                      >
                        Missing
                      </div>
                      <div
                        className="mono"
                        style={{
                          fontSize: 16,
                          fontWeight: 700,
                          marginTop: 2,
                          color: "var(--loss)",
                        }}
                      >
                        {missingRules}
                      </div>
                    </div>
                  </div>
                </div>

                {/* SECTION E: LINKED ACCOUNTS */}
                <div className="panel form-sub-card">
                  <div
                    className="card-mini-title"
                    style={{ marginBottom: 8, display: "flex", alignItems: "center", gap: 8 }}
                  >
                    <Layers size={16} className="flame-icon" />
                    <span>Linked Account</span>
                  </div>

                  {accounts.length === 0 ? (
                    <div className="faint" style={{ fontSize: 12.5, padding: "8px 0" }}>
                      No trading accounts found. You can log trades without linking an account, or
                      add accounts in Settings.
                    </div>
                  ) : (
                    <div className="field">
                      <select
                        className="dfx-input"
                        value={accountId}
                        onChange={(e) => {
                          setAccountId(e.target.value);
                          markDirty();
                        }}
                      >
                        <option value="">No account linked</option>
                        {accounts.map((a: any) => (
                          <option key={a.id} value={a.id}>
                            {a.name} ({a.currency ?? "USD"}) · {money(Number(a.current_balance))}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                {/* SECTION D: PROOF / CHART SNAPSHOTS — BEFORE */}
                <div className="panel form-sub-card">
                  <div
                    className="card-mini-title"
                    style={{ marginBottom: 4, display: "flex", alignItems: "center", gap: 8 }}
                  >
                    <Eye size={16} className="flame-icon" />
                    <span>Before Trade Screenshot</span>
                  </div>
                  <p className="faint" style={{ fontSize: 12, marginBottom: 12 }}>
                    Upload or link a chart screenshot taken <strong>before</strong> entering the trade.
                  </p>

                  {/* URL row */}
                  <div style={{ display: "flex", gap: 6, marginBottom: 10 }}>
                    <input
                      type="url"
                      className="dfx-input"
                      placeholder="https://www.tradingview.com/x/..."
                      value={beforeUrlInput}
                      onChange={(e) => setBeforeUrlInput(e.target.value)}
                      style={{ flex: 1, fontSize: 12.5 }}
                    />
                    <button
                      type="button"
                      className="btn btn-ghost btn-xs"
                      onClick={() => applyUrl("before")}
                      style={{ whiteSpace: "nowrap" }}
                    >
                      <LinkIcon size={13} /> Apply
                    </button>
                  </div>

                  {/* File upload */}
                  <div style={{ marginBottom: 10 }}>
                    <label
                      className="btn btn-ghost btn-sm"
                      style={{ width: "100%", justifyContent: "center", cursor: "pointer", borderStyle: "dashed" }}
                    >
                      <Upload size={14} /> Upload Before Screenshot
                      <input type="file" accept="image/*" style={{ display: "none" }} onChange={handleFileSelect("before")} />
                    </label>
                  </div>

                  {/* Preview */}
                  {beforePreview ? (
                    <div style={{ position: "relative" }}>
                      <img
                        src={beforePreview}
                        alt="Before Trade Chart"
                        style={{ width: "100%", maxHeight: 160, objectFit: "cover", borderRadius: "var(--radius-sm)", border: "1px solid var(--border)" }}
                      />
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => { setBeforePreview(null); setBeforeUrl(""); setBeforeFile(null); markDirty(); }}
                        style={{ position: "absolute", top: 6, right: 6, background: "rgba(0,0,0,0.7)" }}
                        aria-label="Remove before screenshot"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ) : (
                    <div className="faint" style={{ padding: "14px", textAlign: "center", border: "1px dashed var(--border)", borderRadius: "var(--radius-sm)", fontSize: 12 }}>
                      No before screenshot attached.
                    </div>
                  )}
                </div>

                {/* SECTION D2: PROOF / CHART SNAPSHOTS — AFTER */}
                <div className="panel form-sub-card">
                  <div
                    className="card-mini-title"
                    style={{ marginBottom: 4, display: "flex", alignItems: "center", gap: 8 }}
                  >
                    <Eye size={16} style={{ color: "var(--win)" }} />
                    <span>After Trade Screenshot</span>
                  </div>
                  <p className="faint" style={{ fontSize: 12, marginBottom: 12 }}>
                    Upload or link a chart screenshot taken <strong>after</strong> closing the trade.
                  </p>

                  {/* URL row */}
                  <div style={{ display: "flex", gap: 6, marginBottom: 10 }}>
                    <input
                      type="url"
                      className="dfx-input"
                      placeholder="https://www.tradingview.com/x/..."
                      value={afterUrlInput}
                      onChange={(e) => setAfterUrlInput(e.target.value)}
                      style={{ flex: 1, fontSize: 12.5 }}
                    />
                    <button
                      type="button"
                      className="btn btn-ghost btn-xs"
                      onClick={() => applyUrl("after")}
                      style={{ whiteSpace: "nowrap" }}
                    >
                      <LinkIcon size={13} /> Apply
                    </button>
                  </div>

                  {/* File upload */}
                  <div style={{ marginBottom: 10 }}>
                    <label
                      className="btn btn-ghost btn-sm"
                      style={{ width: "100%", justifyContent: "center", cursor: "pointer", borderStyle: "dashed" }}
                    >
                      <Upload size={14} /> Upload After Screenshot
                      <input type="file" accept="image/*" style={{ display: "none" }} onChange={handleFileSelect("after")} />
                    </label>
                  </div>

                  {/* Preview */}
                  {afterPreview ? (
                    <div style={{ position: "relative" }}>
                      <img
                        src={afterPreview}
                        alt="After Trade Chart"
                        style={{ width: "100%", maxHeight: 160, objectFit: "cover", borderRadius: "var(--radius-sm)", border: "1px solid var(--border)" }}
                      />
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => { setAfterPreview(null); setAfterUrl(""); setAfterFile(null); markDirty(); }}
                        style={{ position: "absolute", top: 6, right: 6, background: "rgba(0,0,0,0.7)" }}
                        aria-label="Remove after screenshot"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ) : (
                    <div className="faint" style={{ padding: "14px", textAlign: "center", border: "1px dashed var(--border)", borderRadius: "var(--radius-sm)", fontSize: 12 }}>
                      No after screenshot attached.
                    </div>
                  )}
                </div>

                {/* Notes & Comments */}
                <div className="panel form-sub-card">
                  <div className="card-mini-title" style={{ marginBottom: 8 }}>
                    Trade Notes & Review
                  </div>
                  <textarea
                    className="dfx-input"
                    rows={3}
                    placeholder="Trade execution thoughts, confluences, entry rationale, or review..."
                    value={userNotes}
                    onChange={(e) => {
                      setUserNotes(e.target.value);
                      markDirty();
                    }}
                  />
                </div>
              </div>
            </div>
          </form>

          {/* SECTION G: TRADE DECISION BUTTONS (FOOTER) */}
          <div
            className="modal-foot add-trade-foot"
            style={{ marginTop: 18, borderTop: "1px solid var(--border)", paddingTop: 14 }}
          >
            <button
              type="button"
              className="btn btn-ghost"
              onClick={handleClose}
              disabled={isSubmitting}
            >
              CANCEL TRADE
            </button>

            <button
              type="button"
              className="btn btn-primary"
              onClick={handleTakeTrade}
              disabled={isSubmitting || isUploading}
              style={{ minWidth: 160, justifyContent: "center" }}
            >
              <Check size={16} />
              {isSubmitting ? "Recording Trade…" : trade ? "UPDATE TRADE" : "TAKE TRADE"}
            </button>
          </div>
        </div>
      </div>

      {/* NESTED CUSTOM CHECKLIST MODAL */}
      {showChecklistModal && (
        <CustomChecklistModal
          currentChecklistId={selectedChecklistId}
          onClose={() => setShowChecklistModal(false)}
          onSelectChecklist={(checklist) => {
            setSelectedChecklistId(checklist.id);
            setCheckedRules([false, false, false, false, false]);
            markDirty();
          }}
        />
      )}
    </>
  );
}

// Re-export as TradeForm for backward compatibility
export const TradeForm = TradeFormModal;
