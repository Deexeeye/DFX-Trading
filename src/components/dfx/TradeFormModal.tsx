import { useState, useMemo, useEffect } from "react";
import {
  X,
  Check,
  Plus,
  CheckSquare,
  Sparkles,
  Link as LinkIcon,
  Upload,
  Eye,
  TrendingUp,
  TrendingDown,
  Layers,
  Heart,
  BarChart2,
  Award,
  Calendar,
  Clock,
  DollarSign,
  AlertCircle,
  ExternalLink,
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
  calcPipDistance,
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
  type OutcomeDetail,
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
  "BTCUSD",
  "ETHUSD",
  "US30",
  "NAS100",
  "SPX500",
  "AUDUSD",
  "USDCAD",
  "NZDUSD",
  "EURJPY",
  "GBPJPY",
];

const SESSIONS = [
  "Asian",
  "London",
  "New York",
  "London/New York Overlap",
  "Sydney",
  "Custom",
];

// Helper to get current HH:MM string in local time
function getCurrentTimeString(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export function TradeFormModal({
  trade,
  onClose,
  totalExistingTrades = 0,
}: TradeFormModalProps) {
  const isEditing = Boolean(trade?.id);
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

  // Track dirty form
  const [isDirty, setIsDirty] = useState(false);
  const markDirty = () => setIsDirty(true);

  // --------------------------------------------------------------------------
  // SECTION A: TRADE DETAILS STATE
  // --------------------------------------------------------------------------
  const [tradeNo] = useState<string>(() => {
    return (
      existingSnapshot?.tradeNo ||
      (trade?.id
        ? `TR-${trade.id.slice(0, 5).toUpperCase()}`
        : generateTradeNo(totalExistingTrades))
    );
  });

  const [tradeDate, setTradeDate] = useState<string>(
    () => trade?.trade_date ?? getLocalDateString(),
  );

  const [entryTime, setEntryTime] = useState<string>(
    () => trade?.entry_time ?? getCurrentTimeString(),
  );

  const [session, setSession] = useState<string>(
    () => trade?.session ?? existingSnapshot?.session ?? "London",
  );

  const [symbol, setSymbol] = useState<string>(() => trade?.symbol ?? "EURUSD");
  const [customSymbolInput, setCustomSymbolInput] = useState<string>("");
  const [showCustomSymbolInput, setShowCustomSymbolInput] = useState<boolean>(() => {
    return trade?.symbol ? !COMMON_SYMBOLS.includes(trade.symbol) : false;
  });

  const [direction, setDirection] = useState<"Buy" | "Sell">(() => {
    if (trade?.direction === "Short" || trade?.direction === "Sell") return "Sell";
    return "Buy";
  });

  const [riskPercent, setRiskPercent] = useState<string>(() => {
    if (existingSnapshot?.riskPercent != null) return String(existingSnapshot.riskPercent);
    if (trade?.risk_amount) return "1.0";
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

  const [quantity, setQuantity] = useState<string>(() =>
    trade?.quantity != null ? String(trade.quantity) : "1.0",
  );

  const [entryPrice, setEntryPrice] = useState<string>(() =>
    trade?.entry_price != null ? String(trade.entry_price) : "",
  );

  const [stopLossPrice, setStopLossPrice] = useState<string>(() =>
    trade?.stop_loss != null ? String(trade.stop_loss) : "",
  );

  const [takeProfitPrice, setTakeProfitPrice] = useState<string>(() =>
    trade?.take_profit != null ? String(trade.take_profit) : "",
  );

  // Auto-calculate suggested SL & TP prices when Entry Price or Pips change
  const calcPriceFromPips = (
    entry: number,
    pips: number,
    dir: "Buy" | "Sell",
    isTp: boolean,
  ): number => {
    const sym = (customSymbolInput.trim() || symbol).toUpperCase();
    let mult = 0.0001;
    if (sym.includes("JPY")) mult = 0.01;
    else if (sym.includes("XAU") || sym.includes("GOLD")) mult = 0.1;
    else if (sym.includes("BTC") || sym.includes("US30") || sym.includes("NAS100")) mult = 1.0;

    const diff = pips * mult;
    if (isTp) {
      return dir === "Buy" ? entry + diff : entry - diff;
    } else {
      return dir === "Buy" ? entry - diff : entry + diff;
    }
  };

  const handleApplyCalculatedPrices = () => {
    const e = parseFloat(entryPrice);
    if (isNaN(e) || e <= 0) {
      toast.error("Please enter a valid Entry Price first.");
      return;
    }
    const sl = parseFloat(slPips) || 0;
    const tp = parseFloat(tpPips) || 0;
    if (sl > 0) {
      const calcSl = calcPriceFromPips(e, sl, direction, false);
      setStopLossPrice(String(Number(calcSl.toFixed(5))));
    }
    if (tp > 0) {
      const calcTp = calcPriceFromPips(e, tp, direction, true);
      setTakeProfitPrice(String(Number(calcTp.toFixed(5))));
    }
    markDirty();
    toast.success("Calculated SL and TP prices from pips.");
  };

  // Planned Risk : Reward
  const plannedRR = useMemo(() => {
    const sl = parseFloat(slPips);
    const tp = parseFloat(tpPips);
    if (sl > 0 && tp > 0) {
      return Number((tp / sl).toFixed(2));
    }
    return null;
  }, [slPips, tpPips]);

  // --------------------------------------------------------------------------
  // SECTION B: CONFIRMATION CHECKLIST STATE
  // --------------------------------------------------------------------------
  const [selectedChecklistId, setSelectedChecklistId] = useState<string>(() => {
    return existingSnapshot?.checklistId ?? DEFAULT_CHECKLIST.id;
  });

  const activeChecklist = useMemo(() => {
    return (
      availableChecklists.find((c) => c.id === selectedChecklistId) ?? DEFAULT_CHECKLIST
    );
  }, [availableChecklists, selectedChecklistId]);

  const [checkedRules, setCheckedRules] = useState<boolean[]>(() => {
    if (existingSnapshot?.checklistItems) {
      return existingSnapshot.checklistItems.map((it) => it.checked);
    }
    return [false, false, false, false, false];
  });

  useEffect(() => {
    setCheckedRules((prev) => {
      const next = [...prev];
      while (next.length < 5) next.push(false);
      return next.slice(0, 5);
    });
  }, [selectedChecklistId]);

  const toggleRule = (index: number) => {
    markDirty();
    setCheckedRules((prev) => {
      const copy = [...prev];
      copy[index] = !copy[index];
      return copy;
    });
  };

  const totalRules = 5;
  const checkedCount = checkedRules.filter(Boolean).length;
  const missingRules = totalRules - checkedCount;
  const tradeGrade: TradeGrade = calcTradeGrade(checkedCount, totalRules);

  const [showChecklistModal, setShowChecklistModal] = useState(false);

  // --------------------------------------------------------------------------
  // SECTION C: PSYCHOLOGY (BEFORE ENTRY) STATE
  // --------------------------------------------------------------------------
  const [selectedEmotions, setSelectedEmotions] = useState<PsychologyEmotion[]>(() => {
    if (existingSnapshot?.psychology) return existingSnapshot.psychology;
    if (trade?.emotions) {
      const split = trade.emotions.split(",").map((s) => s.trim());
      return split.filter((s): s is PsychologyEmotion =>
        PSYCHOLOGY_EMOTIONS.includes(s as PsychologyEmotion),
      );
    }
    return ["Focused", "Calm"];
  });

  const toggleEmotion = (emotion: PsychologyEmotion) => {
    markDirty();
    setSelectedEmotions((prev) =>
      prev.includes(emotion) ? prev.filter((e) => e !== emotion) : [...prev, emotion],
    );
  };

  // --------------------------------------------------------------------------
  // SECTION D: PRE-ENTRY PROOF / CHART SNAPSHOTS STATE
  // --------------------------------------------------------------------------
  const [beforeScreenshots, setBeforeScreenshots] = useState<string[]>(() => {
    if (existingSnapshot?.screenshotsBefore && existingSnapshot.screenshotsBefore.length > 0) {
      return existingSnapshot.screenshotsBefore;
    }
    const single = existingSnapshot?.screenshotBefore ?? trade?.screenshot_url;
    return single ? [single] : [];
  });
  const [beforeUrlInput, setBeforeUrlInput] = useState<string>("");

  const handleAddBeforeUrl = () => {
    const trimmed = beforeUrlInput.trim();
    if (!trimmed) {
      toast.error("Please enter a valid chart image URL.");
      return;
    }
    setBeforeScreenshots((prev) => [...prev, trimmed]);
    setBeforeUrlInput("");
    markDirty();
    toast.success("Pre-trade chart screenshot added!");
  };

  const handleRemoveBeforeScreenshot = (idx: number) => {
    markDirty();
    setBeforeScreenshots((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleUploadBeforeFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please select a valid image file (PNG, JPG, WebP).");
      return;
    }
    markDirty();
    const reader = new FileReader();
    reader.onload = (ev) => {
      const data = ev.target?.result as string;
      if (data) {
        setBeforeScreenshots((prev) => [...prev, data]);
        toast.success("Screenshot preview loaded.");
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  // --------------------------------------------------------------------------
  // SECTION E: LINKED ACCOUNTS STATE
  // --------------------------------------------------------------------------
  const [accountId, setAccountId] = useState<string>(() => trade?.account_id ?? "");

  const selectedAccount = useMemo(() => {
    return accounts.find((a: any) => a.id === accountId);
  }, [accounts, accountId]);

  const riskDollarAmount = useMemo(() => {
    if (!selectedAccount) return null;
    const bal = Number(selectedAccount.starting_balance || selectedAccount.current_balance || 0);
    const pct = parseFloat(riskPercent);
    if (bal > 0 && pct > 0) {
      return (bal * (pct / 100)).toFixed(2);
    }
    return null;
  }, [selectedAccount, riskPercent]);

  // --------------------------------------------------------------------------
  // SECTION G: TRADE OUTCOME & POST-TRADE UPDATE STATE (CRITICAL)
  // --------------------------------------------------------------------------
  // Toggle to show post-trade fields when logging a new trade that's already closed
  const [showOutcomeSection, setShowOutcomeSection] = useState<boolean>(() => {
    return isEditing || (trade?.outcome && trade.outcome !== "Open") || false;
  });

  const [outcomeStatus, setOutcomeStatus] = useState<OutcomeDetail>(() => {
    if (existingSnapshot?.outcomeDetailed) return existingSnapshot.outcomeDetailed;
    if (trade?.outcome === "Win") return "TP Hit";
    if (trade?.outcome === "Loss") return "SL Hit";
    if (trade?.outcome === "Breakeven") return "Break Even";
    if (trade?.outcome === "Cancelled") return "Cancelled";
    return isEditing ? "Closed Manually" : "Open";
  });

  const [exitPrice, setExitPrice] = useState<string>(() =>
    trade?.exit_price != null ? String(trade.exit_price) : "",
  );

  const [exitDate, setExitDate] = useState<string>(
    () => trade?.trade_date ?? getLocalDateString(),
  );

  const [exitTime, setExitTime] = useState<string>(
    () => trade?.exit_time ?? getCurrentTimeString(),
  );

  const [pnlInput, setPnlInput] = useState<string>(() =>
    trade?.pnl != null ? String(trade.pnl) : "",
  );

  const [actualRRInput, setActualRRInput] = useState<string>(() => {
    if (existingSnapshot?.actualRR != null) return String(existingSnapshot.actualRR);
    if (trade?.risk_reward_ratio != null) return String(trade.risk_reward_ratio);
    return "";
  });

  const [reviewNotes, setReviewNotes] = useState<string>(() => {
    if (existingSnapshot?.reviewNotes) return existingSnapshot.reviewNotes;
    if (trade?.lessons) return trade.lessons;
    return "";
  });

  // Post-trade screenshots (After)
  const [afterScreenshots, setAfterScreenshots] = useState<string[]>(() => {
    if (existingSnapshot?.screenshotsAfter && existingSnapshot.screenshotsAfter.length > 0) {
      return existingSnapshot.screenshotsAfter;
    }
    const single = existingSnapshot?.screenshotAfter;
    return single ? [single] : [];
  });
  const [afterUrlInput, setAfterUrlInput] = useState<string>("");

  const handleAddAfterUrl = () => {
    const trimmed = afterUrlInput.trim();
    if (!trimmed) {
      toast.error("Please enter a valid chart image URL.");
      return;
    }
    setAfterScreenshots((prev) => [...prev, trimmed]);
    setAfterUrlInput("");
    markDirty();
    toast.success("Post-trade chart screenshot added!");
  };

  const handleRemoveAfterScreenshot = (idx: number) => {
    markDirty();
    setAfterScreenshots((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleUploadAfterFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please select a valid image file (PNG, JPG, WebP).");
      return;
    }
    markDirty();
    const reader = new FileReader();
    reader.onload = (ev) => {
      const data = ev.target?.result as string;
      if (data) {
        setAfterScreenshots((prev) => [...prev, data]);
        toast.success("After screenshot preview loaded.");
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  // Pre-Trade Notes
  const [userNotes, setUserNotes] = useState<string>(() => {
    if (existingSnapshot?.notes) return existingSnapshot.notes;
    if (trade?.notes && !trade.notes.trim().startsWith("{")) return trade.notes;
    return "";
  });

  // Calculate auto-pnl if exit price and entry price are given
  const numEntry = entryPrice ? parseFloat(entryPrice) : null;
  const numExit = exitPrice ? parseFloat(exitPrice) : null;
  const numQty = quantity ? parseFloat(quantity) : null;

  const autoCalculatedPnl = useMemo(() => {
    return calcPnl({
      direction: direction === "Sell" ? "Short" : "Long",
      entry_price: numEntry,
      exit_price: numExit,
      quantity: numQty,
    });
  }, [direction, numEntry, numExit, numQty]);

  // Realized RR calculation
  const autoCalculatedActualRR = useMemo(() => {
    if (numEntry && numExit && stopLossPrice) {
      const numSl = parseFloat(stopLossPrice);
      const riskDist = Math.abs(numEntry - numSl);
      const gainDist = direction === "Buy" ? numExit - numEntry : numEntry - numExit;
      if (riskDist > 0) {
        return Number((gainDist / riskDist).toFixed(2));
      }
    }
    return null;
  }, [numEntry, numExit, stopLossPrice, direction]);

  // Handle outcome preset clicks
  const selectOutcomePreset = (preset: OutcomeDetail) => {
    markDirty();
    setOutcomeStatus(preset);

    if (preset === "TP Hit") {
      if (takeProfitPrice && !exitPrice) {
        setExitPrice(takeProfitPrice);
      }
      if (plannedRR && riskDollarAmount) {
        const estWin = (parseFloat(riskDollarAmount) * plannedRR).toFixed(2);
        setPnlInput(estWin);
        setActualRRInput(String(plannedRR));
      } else if (plannedRR) {
        setActualRRInput(String(plannedRR));
      }
    } else if (preset === "SL Hit") {
      if (stopLossPrice && !exitPrice) {
        setExitPrice(stopLossPrice);
      }
      if (riskDollarAmount) {
        setPnlInput(`-${riskDollarAmount}`);
      }
      setActualRRInput("-1.00");
    } else if (preset === "Break Even") {
      if (entryPrice && !exitPrice) {
        setExitPrice(entryPrice);
      }
      setPnlInput("0");
      setActualRRInput("0.00");
    } else if (preset === "Cancelled") {
      setPnlInput("0");
      setActualRRInput("0.00");
    }
  };

  // Effective PnL and Outcome
  const effectivePnl = useMemo(() => {
    if (pnlInput !== "") return parseFloat(pnlInput) || 0;
    if (autoCalculatedPnl != null) return autoCalculatedPnl;
    return 0;
  }, [pnlInput, autoCalculatedPnl]);

  const pnlColor = useMemo(() => {
    if (outcomeStatus === "TP Hit" || effectivePnl > 0) return "var(--win, #10B981)";
    if (outcomeStatus === "SL Hit" || effectivePnl < 0) return "var(--loss, #EF4444)";
    return "var(--text-1)";
  }, [outcomeStatus, effectivePnl]);

  // --------------------------------------------------------------------------
  // SUBMISSION & SAVING
  // --------------------------------------------------------------------------
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleClose = () => {
    if (isDirty) {
      const confirmDiscard = window.confirm(
        "You have unsaved changes. Discard and close?",
      );
      if (!confirmDiscard) return;
    }
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const finalSymbol = (
      showCustomSymbolInput ? customSymbolInput.trim() : symbol
    ).toUpperCase();

    if (!finalSymbol) {
      toast.error("Please specify a valid Symbol / Pair.");
      return;
    }

    if (!tradeDate) {
      toast.error("Please select a Trade Date.");
      return;
    }

    setIsSubmitting(true);

    try {
      // Helper to upload images if base64/file
      const uploadImages = async (
        images: string[],
        label: string,
      ): Promise<string[]> => {
        const results: string[] = [];
        for (let i = 0; i < images.length; i++) {
          const item = images[i];
          if (item.startsWith("data:image/")) {
            try {
              // Convert base64 data to blob for upload
              const res = await fetch(item);
              const blob = await res.blob();
              const { data: u } = await supabase.auth.getUser();
              const userId = u.user?.id ?? "user";
              const filePath = `${userId}/${Date.now()}_${label}_${i}.png`;
              const { error } = await supabase.storage
                .from("trade-screenshots")
                .upload(filePath, blob, { upsert: true, contentType: "image/png" });
              if (!error) {
                results.push(filePath);
                continue;
              }
            } catch {
              // Fallback to storing as data URL
            }
          }
          results.push(item);
        }
        return results;
      };

      const finalBeforeImages = await uploadImages(beforeScreenshots, "before");
      const finalAfterImages = await uploadImages(afterScreenshots, "after");

      // Build checklist snapshot items
      const checklistItemsSnapshot = activeChecklist.items.map(
        (text: string, idx: number) => ({
          text,
          checked: Boolean(checkedRules[idx]),
        }),
      );

      // Map outcomeStatus to database outcome
      let dbOutcome: string = "Open";
      if (outcomeStatus === "TP Hit") dbOutcome = "Win";
      else if (outcomeStatus === "SL Hit") dbOutcome = "Loss";
      else if (outcomeStatus === "Break Even") dbOutcome = "Breakeven";
      else if (outcomeStatus === "Closed Manually") {
        dbOutcome = effectivePnl > 0 ? "Win" : effectivePnl < 0 ? "Loss" : "Breakeven";
      } else if (outcomeStatus === "Cancelled") dbOutcome = "Cancelled";
      else if (outcomeStatus === "Open") dbOutcome = "Open";

      const finalRR =
        actualRRInput !== ""
          ? parseFloat(actualRRInput)
          : autoCalculatedActualRR ?? plannedRR;

      // Construct rich snapshot JSON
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
        riskPercent: riskPercent ? parseFloat(riskPercent) : undefined,
        slPips: slPips ? parseFloat(slPips) : undefined,
        tpPips: tpPips ? parseFloat(tpPips) : undefined,
        session,
        notes: userNotes.trim() || undefined,
        reviewNotes: reviewNotes.trim() || undefined,
        screenshotBefore: finalBeforeImages[0] || undefined,
        screenshotAfter: finalAfterImages[0] || undefined,
        screenshotsBefore: finalBeforeImages,
        screenshotsAfter: finalAfterImages,
        outcomeDetailed: outcomeStatus,
        closedAt: showOutcomeSection ? `${exitDate} ${exitTime}` : undefined,
        actualRR: finalRR != null ? finalRR : undefined,
      };

      const serializedSnapshot = serializeTradeSnapshot(snapshot);

      // Account percentage calculation
      const startingBal = selectedAccount
        ? Number(selectedAccount.starting_balance || selectedAccount.current_balance || 0)
        : 0;
      const pnlPct = startingBal > 0 ? (effectivePnl / startingBal) * 100 : null;

      // Construct Supabase trades table payload
      const tradePayload = {
        ...(trade?.id ? { id: trade.id } : {}),
        account_id: accountId || null,
        symbol: finalSymbol,
        market: "Forex",
        direction: direction === "Sell" ? "Short" : "Long",
        entry_price: numEntry,
        entry_time: entryTime || null,
        exit_price: numExit,
        exit_time: showOutcomeSection ? exitTime || null : null,
        stop_loss: stopLossPrice ? parseFloat(stopLossPrice) : null,
        take_profit: takeProfitPrice ? parseFloat(takeProfitPrice) : null,
        quantity: numQty,
        risk_amount: riskDollarAmount ? parseFloat(riskDollarAmount) : null,
        reward_amount: null,
        risk_reward_ratio: finalRR != null ? finalRR : null,
        pnl: showOutcomeSection ? effectivePnl : 0,
        pnl_percentage: showOutcomeSection && pnlPct != null ? Number(pnlPct.toFixed(2)) : null,
        outcome: showOutcomeSection ? dbOutcome : "Open",
        setup: `${tradeGrade} Setup`,
        session,
        trade_date: tradeDate,
        screenshot_url: finalBeforeImages[0] || null,
        notes: serializedSnapshot,
        emotions: selectedEmotions.join(", "),
        tags: [tradeGrade, session, direction, outcomeStatus].filter(Boolean),
      };

      await saveTrade.mutateAsync(tradePayload);
      toast.success(isEditing ? "Trade updated successfully!" : "Trade logged successfully!");
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to record trade.";
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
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
        <div className="modal add-trade-modal">
          {/* HEADER */}
          <div
            className="modal-head"
            style={{
              paddingBottom: 16,
              borderBottom: "1px solid var(--border)",
              marginBottom: 16,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 12,
                  background: "var(--grad-flame)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#fff",
                  boxShadow: "0 4px 14px rgba(255, 61, 0, 0.4)",
                  flexShrink: 0,
                }}
              >
                <Sparkles size={22} />
              </div>
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <h3
                    id="add-trade-title"
                    style={{
                      fontSize: 20,
                      fontWeight: 800,
                      letterSpacing: "-0.02em",
                    }}
                  >
                    {isEditing ? "Edit Trade" : "Add Trade"}
                  </h3>
                  <span
                    className="chip"
                    style={{
                      fontSize: 11.5,
                      fontWeight: 700,
                      background: "rgba(255, 61, 0, 0.12)",
                      color: "var(--flame-1)",
                      border: "1px solid rgba(255, 61, 0, 0.3)",
                      padding: "2px 8px",
                      borderRadius: 6,
                    }}
                  >
                    {tradeNo}
                  </span>
                </div>
                <p className="faint" style={{ fontSize: 12.5, marginTop: 2 }}>
                  Institutional trade entry, confluence checklist, psychology, and execution review.
                </p>
              </div>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <button
                type="button"
                className="icon-btn"
                onClick={handleClose}
                aria-label="Close dialog"
                style={{ borderRadius: "50%", width: 34, height: 34 }}
              >
                <X size={18} />
              </button>
            </div>
          </div>

          {/* SCROLLABLE FORM BODY */}
          <form
            onSubmit={handleSubmit}
            style={{
              maxHeight: "75vh",
              overflowY: "auto",
              paddingRight: 6,
              display: "flex",
              flexDirection: "column",
              gap: 18,
            }}
          >
            {/* TWO-COLUMN GRID */}
            <div className="trade-form-cols">
              {/* LEFT COLUMN: Trade Details, Confirmation Checklist, Psychology */}
              <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
                {/* -------------------------------------------------------- */}
                {/* SECTION A: TRADE DETAILS */}
                {/* -------------------------------------------------------- */}
                <div className="trade-form-card">
                  <div className="trade-card-header">
                    <div className="trade-card-title">
                      <BarChart2 size={16} className="flame-icon" />
                      <span>Trade Details</span>
                    </div>
                    <span className="faint" style={{ fontSize: 11.5 }}>
                      Required setup parameters
                    </span>
                  </div>

                  <div className="form-grid" style={{ gap: 12 }}>
                    {/* Row 1: Trade No & Date */}
                    <div className="field">
                      <label>Trade Number</label>
                      <input
                        type="text"
                        className="dfx-input mono"
                        value={tradeNo}
                        readOnly
                        style={{
                          opacity: 0.9,
                          cursor: "not-allowed",
                          background: "rgba(255, 255, 255, 0.04)",
                        }}
                      />
                    </div>

                    <div className="field">
                      <label>Date &amp; Entry Time</label>
                      <div style={{ display: "flex", gap: 6 }}>
                        <input
                          type="date"
                          className="dfx-input"
                          value={tradeDate}
                          onChange={(e) => {
                            setTradeDate(e.target.value);
                            markDirty();
                          }}
                          required
                          style={{ flex: 1.4 }}
                        />
                        <input
                          type="time"
                          className="dfx-input"
                          value={entryTime}
                          onChange={(e) => {
                            setEntryTime(e.target.value);
                            markDirty();
                          }}
                          style={{ flex: 1 }}
                        />
                      </div>
                    </div>

                    {/* Row 2: Session & Symbol */}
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
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          marginBottom: 4,
                        }}
                      >
                        <label style={{ margin: 0 }}>Symbol / Pair</label>
                        <button
                          type="button"
                          className="btn-ghost"
                          onClick={() => {
                            setShowCustomSymbolInput(!showCustomSymbolInput);
                            markDirty();
                          }}
                          style={{
                            padding: "1px 6px",
                            fontSize: 11,
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 3,
                            color: "var(--flame-1)",
                            background: "transparent",
                            border: "none",
                            cursor: "pointer",
                          }}
                        >
                          <Plus size={12} />
                          {showCustomSymbolInput ? "Choose List" : "Add Custom"}
                        </button>
                      </div>

                      {showCustomSymbolInput ? (
                        <input
                          type="text"
                          className="dfx-input mono"
                          placeholder="e.g. SOLUSD, NVDA, US100"
                          value={customSymbolInput}
                          onChange={(e) => {
                            setCustomSymbolInput(e.target.value);
                            markDirty();
                          }}
                          autoFocus
                          required
                        />
                      ) : (
                        <select
                          className="dfx-input mono"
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
                        </select>
                      )}
                    </div>

                    {/* Row 3: Direction (Buy / Sell) - Prominent Dual Toggle */}
                    <div className="field span-all">
                      <label>Direction</label>
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                        <button
                          type="button"
                          className="btn"
                          onClick={() => {
                            setDirection("Buy");
                            markDirty();
                          }}
                          style={{
                            justifyContent: "center",
                            padding: "11px 16px",
                            fontWeight: 700,
                            fontSize: 13.5,
                            borderRadius: 10,
                            background:
                              direction === "Buy"
                                ? "linear-gradient(135deg, #10B981 0%, #059669 100%)"
                                : "rgba(255, 255, 255, 0.03)",
                            color: direction === "Buy" ? "#ffffff" : "var(--text-2)",
                            border:
                              direction === "Buy"
                                ? "1px solid #10B981"
                                : "1px solid var(--border)",
                            boxShadow:
                              direction === "Buy"
                                ? "0 4px 16px rgba(16, 185, 129, 0.35)"
                                : "none",
                            cursor: "pointer",
                            transition: "all 0.18s ease",
                          }}
                        >
                          <TrendingUp size={16} /> BUY (Long)
                        </button>

                        <button
                          type="button"
                          className="btn"
                          onClick={() => {
                            setDirection("Sell");
                            markDirty();
                          }}
                          style={{
                            justifyContent: "center",
                            padding: "11px 16px",
                            fontWeight: 700,
                            fontSize: 13.5,
                            borderRadius: 10,
                            background:
                              direction === "Sell"
                                ? "linear-gradient(135deg, #EF4444 0%, #DC2626 100%)"
                                : "rgba(255, 255, 255, 0.03)",
                            color: direction === "Sell" ? "#ffffff" : "var(--text-2)",
                            border:
                              direction === "Sell"
                                ? "1px solid #EF4444"
                                : "1px solid var(--border)",
                            boxShadow:
                              direction === "Sell"
                                ? "0 4px 16px rgba(239, 68, 68, 0.35)"
                                : "none",
                            cursor: "pointer",
                            transition: "all 0.18s ease",
                          }}
                        >
                          <TrendingDown size={16} /> SELL (Short)
                        </button>
                      </div>
                    </div>

                    {/* Row 4: Risk %, SL Pips, TP Pips, Position Size */}
                    <div className="field">
                      <label>Risk %</label>
                      <div className="trade-addon-input-wrap">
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
                        <span className="trade-addon-badge">%</span>
                      </div>
                    </div>

                    <div className="field">
                      <label>SL Pips</label>
                      <div className="trade-addon-input-wrap">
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
                        <span className="trade-addon-badge">pips</span>
                      </div>
                    </div>

                    <div className="field">
                      <label>TP Pips</label>
                      <div className="trade-addon-input-wrap">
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
                        <span className="trade-addon-badge">pips</span>
                      </div>
                    </div>

                    <div className="field">
                      <label>Position Size (Lots)</label>
                      <div className="trade-addon-input-wrap">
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
                        <span className="trade-addon-badge">Lots</span>
                      </div>
                    </div>

                    {/* Row 5: Price Execution Levels */}
                    <div className="field span-all" style={{ marginTop: 2 }}>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          marginBottom: 6,
                        }}
                      >
                        <span
                          className="faint"
                          style={{
                            fontSize: 11,
                            textTransform: "uppercase",
                            letterSpacing: 0.5,
                            fontWeight: 600,
                          }}
                        >
                          Price Levels (Entry, Stop Loss &amp; Take Profit)
                        </span>
                        {entryPrice && (
                          <button
                            type="button"
                            onClick={handleApplyCalculatedPrices}
                            style={{
                              background: "none",
                              border: "none",
                              color: "var(--flame-1)",
                              fontSize: 11.5,
                              fontWeight: 600,
                              cursor: "pointer",
                              textDecoration: "underline",
                              padding: 0,
                            }}
                          >
                            Calculate SL/TP from pips
                          </button>
                        )}
                      </div>

                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "repeat(3, 1fr)",
                          gap: 10,
                        }}
                      >
                        <div>
                          <label style={{ fontSize: 11 }}>Entry Price</label>
                          <input
                            type="number"
                            step="any"
                            className="dfx-input mono"
                            placeholder="e.g. 1.08500"
                            value={entryPrice}
                            onChange={(e) => {
                              setEntryPrice(e.target.value);
                              markDirty();
                            }}
                          />
                        </div>

                        <div>
                          <label style={{ fontSize: 11 }}>Stop Loss Price</label>
                          <input
                            type="number"
                            step="any"
                            className="dfx-input mono"
                            placeholder="e.g. 1.08350"
                            value={stopLossPrice}
                            onChange={(e) => {
                              setStopLossPrice(e.target.value);
                              markDirty();
                            }}
                          />
                        </div>

                        <div>
                          <label style={{ fontSize: 11 }}>Take Profit Price</label>
                          <input
                            type="number"
                            step="any"
                            className="dfx-input mono"
                            placeholder="e.g. 1.08950"
                            value={takeProfitPrice}
                            onChange={(e) => {
                              setTakeProfitPrice(e.target.value);
                              markDirty();
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* -------------------------------------------------------- */}
                {/* SECTION B: CONFIRMATION CHECKLIST */}
                {/* -------------------------------------------------------- */}
                <div className="trade-form-card">
                  <div className="trade-card-header">
                    <div className="trade-card-title">
                      <CheckSquare size={16} className="flame-icon" />
                      <span>Confirmation Checklist</span>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      {/* Counter Badge */}
                      <span
                        className="chip"
                        style={{
                          fontSize: 12,
                          fontWeight: 700,
                          padding: "4px 10px",
                          borderRadius: 100,
                          background:
                            checkedCount === 5
                              ? "rgba(16, 185, 129, 0.15)"
                              : checkedCount >= 3
                                ? "rgba(255, 61, 0, 0.15)"
                                : "rgba(255, 255, 255, 0.08)",
                          color:
                            checkedCount === 5
                              ? "var(--win)"
                              : checkedCount >= 3
                                ? "var(--flame-1)"
                                : "var(--text-2)",
                          border:
                            checkedCount === 5
                              ? "1px solid rgba(16, 185, 129, 0.3)"
                              : checkedCount >= 3
                                ? "1px solid rgba(255, 61, 0, 0.3)"
                                : "1px solid var(--border)",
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
                          background: "var(--grad-flame)",
                          color: "#ffffff",
                          border: "none",
                          fontWeight: 700,
                          borderRadius: 8,
                          padding: "5px 10px",
                          boxShadow: "0 2px 8px rgba(255, 61, 0, 0.3)",
                        }}
                      >
                        <Plus size={13} /> Create Checklist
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
                  <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
                    {activeChecklist.items.map((ruleText: string, idx: number) => {
                      const isChecked = Boolean(checkedRules[idx]);
                      return (
                        <div
                          key={idx}
                          onClick={() => toggleRule(idx)}
                          className={`checklist-item-row ${isChecked ? "active" : ""}`}
                        >
                          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                            {/* Circular Checkbox */}
                            <div
                              className={`circular-check-btn ${isChecked ? "checked" : ""}`}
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
                              }}
                            >
                              {ruleText}
                            </span>
                          </div>

                          <span
                            style={{
                              fontSize: 11,
                              fontWeight: 700,
                              color: isChecked ? "var(--win)" : "var(--text-3)",
                              textTransform: "uppercase",
                              letterSpacing: 0.5,
                            }}
                          >
                            {isChecked ? "Confirmed" : "Missing"}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* -------------------------------------------------------- */}
                {/* SECTION C: PSYCHOLOGY (BEFORE ENTRY) */}
                {/* -------------------------------------------------------- */}
                <div className="trade-form-card">
                  <div className="trade-card-header" style={{ marginBottom: 6 }}>
                    <div className="trade-card-title">
                      <Heart size={16} className="flame-icon" />
                      <span>Psychology (Before Entry)</span>
                    </div>
                  </div>
                  <p className="faint" style={{ fontSize: 12, marginBottom: 12 }}>
                    Identify your emotional state prior to executing the trade. (Select all that apply)
                  </p>

                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                    {PSYCHOLOGY_EMOTIONS.map((emotion) => {
                      const isSelected = selectedEmotions.includes(emotion);
                      return (
                        <button
                          key={emotion}
                          type="button"
                          onClick={() => toggleEmotion(emotion)}
                          className={`psych-emotion-chip ${isSelected ? "active" : ""}`}
                        >
                          {isSelected && <Check size={12} strokeWidth={3} />}
                          <span>{emotion}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* -------------------------------------------------------- */}
                {/* SECTION D: PRE-ENTRY PROOF / CHART SNAPSHOTS */}
                {/* -------------------------------------------------------- */}
                <div className="trade-form-card">
                  <div className="trade-card-header" style={{ marginBottom: 6 }}>
                    <div className="trade-card-title">
                      <Eye size={16} className="flame-icon" />
                      <span>Pre-Entry Proof / Chart Snapshots</span>
                    </div>
                  </div>
                  <p className="faint" style={{ fontSize: 12, marginBottom: 12 }}>
                    Upload or paste chart URLs taken <strong>before</strong> entering the trade.
                  </p>

                  {/* URL Input */}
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
                      onClick={handleAddBeforeUrl}
                      style={{ whiteSpace: "nowrap" }}
                    >
                      <LinkIcon size={13} /> Apply
                    </button>
                  </div>

                  {/* File Upload Button */}
                  <label
                    className="btn btn-ghost btn-sm"
                    style={{
                      width: "100%",
                      justifyContent: "center",
                      cursor: "pointer",
                      borderStyle: "dashed",
                    }}
                  >
                    <Upload size={14} /> Upload Pre-Trade Screenshot
                    <input
                      type="file"
                      accept="image/*"
                      style={{ display: "none" }}
                      onChange={handleUploadBeforeFile}
                    />
                  </label>

                  {/* Multiple Screenshot Previews */}
                  {beforeScreenshots.length > 0 ? (
                    <div className="screenshot-grid-preview">
                      {beforeScreenshots.map((url, idx) => (
                        <div key={idx} className="screenshot-thumb-item">
                          <img src={url} alt={`Pre-trade screenshot ${idx + 1}`} />
                          <button
                            type="button"
                            className="screenshot-thumb-remove-btn"
                            onClick={() => handleRemoveBeforeScreenshot(idx)}
                            aria-label="Remove screenshot"
                          >
                            <X size={12} />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div
                      className="faint"
                      style={{
                        padding: "12px",
                        textAlign: "center",
                        border: "1px dashed var(--border)",
                        borderRadius: "var(--radius-sm)",
                        fontSize: 12,
                        marginTop: 10,
                      }}
                    >
                      No pre-trade screenshots attached yet.
                    </div>
                  )}
                </div>
              </div>

              {/* RIGHT COLUMN: Linked Account, Summary Card, Trade Outcome, Review */}
              <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
                {/* -------------------------------------------------------- */}
                {/* SECTION F: TRADE SUMMARY CARD (STICKY / PROMINENT) */}
                {/* -------------------------------------------------------- */}
                <div
                  className="trade-form-card"
                  style={{
                    border: "1px solid rgba(255, 61, 0, 0.4)",
                    background:
                      "linear-gradient(135deg, rgba(255, 61, 0, 0.08), rgba(255, 0, 110, 0.04))",
                    boxShadow: "0 4px 20px rgba(255, 61, 0, 0.12)",
                  }}
                >
                  <div className="trade-card-header">
                    <div className="trade-card-title">
                      <Sparkles size={16} className="flame-icon" />
                      <span>Trade Summary</span>
                    </div>

                    {/* Trade Grade Badge */}
                    <div
                      style={{
                        padding: "4px 12px",
                        borderRadius: 100,
                        fontSize: 13,
                        fontWeight: 800,
                        fontFamily: "Space Grotesk, sans-serif",
                        letterSpacing: 0.5,
                        background:
                          tradeGrade === "A+"
                            ? "var(--grad-flame)"
                            : tradeGrade === "A"
                              ? "rgba(16, 185, 129, 0.2)"
                              : tradeGrade === "B"
                                ? "rgba(0, 198, 255, 0.2)"
                                : tradeGrade === "C"
                                  ? "rgba(245, 158, 11, 0.2)"
                                  : "rgba(239, 68, 68, 0.2)",
                        color:
                          tradeGrade === "A+"
                            ? "#ffffff"
                            : tradeGrade === "A"
                              ? "var(--win)"
                              : tradeGrade === "B"
                                ? "var(--tech-2)"
                                : tradeGrade === "C"
                                  ? "var(--warning)"
                                  : "var(--loss)",
                        border: tradeGrade === "A+" ? "none" : "1px solid currentColor",
                        boxShadow:
                          tradeGrade === "A+"
                            ? "0 0 16px rgba(255, 61, 0, 0.4)"
                            : undefined,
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
                        {(showCustomSymbolInput ? customSymbolInput : symbol || "EURUSD").toUpperCase()}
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
                        Planned R:R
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
                        {plannedRR ? `1:${plannedRR}` : "—"}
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
                        background: "rgba(16, 185, 129, 0.08)",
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
                        background: "rgba(239, 68, 68, 0.08)",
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

                {/* -------------------------------------------------------- */}
                {/* SECTION E: LINKED ACCOUNTS */}
                {/* -------------------------------------------------------- */}
                <div className="trade-form-card">
                  <div className="trade-card-header" style={{ marginBottom: 8 }}>
                    <div className="trade-card-title">
                      <Layers size={16} className="flame-icon" />
                      <span>Linked Trading Account</span>
                    </div>
                  </div>

                  {accounts.length === 0 ? (
                    <div className="faint" style={{ fontSize: 12.5 }}>
                      No connected accounts. You can link accounts anytime in Settings.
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
                            {a.name} ({a.currency ?? "USD"}) · Balance:{" "}
                            {money(Number(a.current_balance ?? a.starting_balance))}
                          </option>
                        ))}
                      </select>

                      {riskDollarAmount && (
                        <div
                          className="faint"
                          style={{
                            fontSize: 12,
                            marginTop: 6,
                            color: "var(--flame-1)",
                            fontWeight: 600,
                          }}
                        >
                          Risk Calculation: {riskPercent}% of account balance = ${riskDollarAmount}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* -------------------------------------------------------- */}
                {/* SECTION G: TRADE OUTCOME & EXECUTION REVIEW (CRITICAL) */}
                {/* -------------------------------------------------------- */}
                <div
                  className="trade-form-card"
                  style={{
                    border: isEditing
                      ? "1px solid rgba(255, 61, 0, 0.3)"
                      : undefined,
                  }}
                >
                  <div className="trade-card-header">
                    <div className="trade-card-title">
                      <Award size={16} style={{ color: "var(--win)" }} />
                      <span>Trade Outcome &amp; Post-Trade Update</span>
                    </div>

                    {!isEditing && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-xs"
                        onClick={() => setShowOutcomeSection(!showOutcomeSection)}
                        style={{ fontSize: 11 }}
                      >
                        {showOutcomeSection ? "Hide Outcome" : "+ Record as Closed"}
                      </button>
                    )}
                  </div>

                  {(isEditing || showOutcomeSection) && (
                    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                      {/* Outcome Preset Selector */}
                      <div>
                        <label style={{ fontSize: 11, marginBottom: 6, display: "block" }}>
                          Outcome Status
                        </label>
                        <div className="trade-outcome-btn-grid">
                          <button
                            type="button"
                            className={`trade-outcome-pill ${
                              outcomeStatus === "TP Hit" ? "active-tp" : ""
                            }`}
                            onClick={() => selectOutcomePreset("TP Hit")}
                          >
                            <Check size={13} /> TP Hit (Win)
                          </button>

                          <button
                            type="button"
                            className={`trade-outcome-pill ${
                              outcomeStatus === "SL Hit" ? "active-sl" : ""
                            }`}
                            onClick={() => selectOutcomePreset("SL Hit")}
                          >
                            <X size={13} /> SL Hit (Loss)
                          </button>

                          <button
                            type="button"
                            className={`trade-outcome-pill ${
                              outcomeStatus === "Break Even" ? "active-be" : ""
                            }`}
                            onClick={() => selectOutcomePreset("Break Even")}
                          >
                            Break Even
                          </button>

                          <button
                            type="button"
                            className={`trade-outcome-pill ${
                              outcomeStatus === "Closed Manually" ? "active-manual" : ""
                            }`}
                            onClick={() => selectOutcomePreset("Closed Manually")}
                          >
                            Closed Manually
                          </button>

                          <button
                            type="button"
                            className={`trade-outcome-pill ${
                              outcomeStatus === "Cancelled" ? "active-cancel" : ""
                            }`}
                            onClick={() => selectOutcomePreset("Cancelled")}
                          >
                            Cancelled
                          </button>

                          <button
                            type="button"
                            className={`trade-outcome-pill ${
                              outcomeStatus === "Open" ? "active-open" : ""
                            }`}
                            onClick={() => selectOutcomePreset("Open")}
                          >
                            Open / In Progress
                          </button>
                        </div>
                      </div>

                      {/* Exit Results Grid */}
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "1fr 1fr",
                          gap: 10,
                        }}
                      >
                        <div className="field">
                          <label>Actual Exit Price</label>
                          <input
                            type="number"
                            step="any"
                            className="dfx-input mono"
                            placeholder="e.g. 1.08950"
                            value={exitPrice}
                            onChange={(e) => {
                              setExitPrice(e.target.value);
                              markDirty();
                            }}
                          />
                        </div>

                        <div className="field">
                          <label>Final Profit / Loss ($)</label>
                          <input
                            type="number"
                            step="any"
                            className="dfx-input mono"
                            placeholder="e.g. 250.00"
                            value={pnlInput}
                            onChange={(e) => {
                              setPnlInput(e.target.value);
                              markDirty();
                            }}
                            style={{
                              color: pnlColor,
                              fontWeight: 700,
                            }}
                          />
                        </div>

                        <div className="field">
                          <label>Closing Date &amp; Time</label>
                          <div style={{ display: "flex", gap: 6 }}>
                            <input
                              type="date"
                              className="dfx-input"
                              value={exitDate}
                              onChange={(e) => {
                                setExitDate(e.target.value);
                                markDirty();
                              }}
                              style={{ flex: 1.4 }}
                            />
                            <input
                              type="time"
                              className="dfx-input"
                              value={exitTime}
                              onChange={(e) => {
                                setExitTime(e.target.value);
                                markDirty();
                              }}
                              style={{ flex: 1 }}
                            />
                          </div>
                        </div>

                        <div className="field">
                          <label>Realized R:R</label>
                          <input
                            type="number"
                            step="0.01"
                            className="dfx-input mono"
                            placeholder={
                              autoCalculatedActualRR != null
                                ? `Auto: ${autoCalculatedActualRR}R`
                                : "e.g. 2.80"
                            }
                            value={actualRRInput}
                            onChange={(e) => {
                              setActualRRInput(e.target.value);
                              markDirty();
                            }}
                          />
                        </div>
                      </div>

                      {/* Post-Trade Review Notes */}
                      <div className="field">
                        <label>Post-Trade Review &amp; Execution Notes</label>
                        <textarea
                          className="dfx-input"
                          rows={2}
                          placeholder="What went well? Any emotional hesitation or premature exit? Rules followed?"
                          value={reviewNotes}
                          onChange={(e) => {
                            setReviewNotes(e.target.value);
                            markDirty();
                          }}
                        />
                      </div>

                      {/* Post-Trade Chart Snapshots (After) */}
                      <div>
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            marginBottom: 4,
                          }}
                        >
                          <label style={{ fontSize: 11 }}>Post-Trade Chart Snapshots (After)</label>
                        </div>

                        {/* URL input */}
                        <div style={{ display: "flex", gap: 6, marginBottom: 8 }}>
                          <input
                            type="url"
                            className="dfx-input"
                            placeholder="https://www.tradingview.com/x/... (After trade exit)"
                            value={afterUrlInput}
                            onChange={(e) => setAfterUrlInput(e.target.value)}
                            style={{ flex: 1, fontSize: 12.5 }}
                          />
                          <button
                            type="button"
                            className="btn btn-ghost btn-xs"
                            onClick={handleAddAfterUrl}
                            style={{ whiteSpace: "nowrap" }}
                          >
                            <LinkIcon size={13} /> Apply
                          </button>
                        </div>

                        {/* File upload */}
                        <label
                          className="btn btn-ghost btn-sm"
                          style={{
                            width: "100%",
                            justifyContent: "center",
                            cursor: "pointer",
                            borderStyle: "dashed",
                          }}
                        >
                          <Upload size={14} /> Upload After-Trade Screenshot
                          <input
                            type="file"
                            accept="image/*"
                            style={{ display: "none" }}
                            onChange={handleUploadAfterFile}
                          />
                        </label>

                        {afterScreenshots.length > 0 && (
                          <div className="screenshot-grid-preview">
                            {afterScreenshots.map((url, idx) => (
                              <div key={idx} className="screenshot-thumb-item">
                                <img src={url} alt={`Post-trade screenshot ${idx + 1}`} />
                                <button
                                  type="button"
                                  className="screenshot-thumb-remove-btn"
                                  onClick={() => handleRemoveAfterScreenshot(idx)}
                                  aria-label="Remove screenshot"
                                >
                                  <X size={12} />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {!isEditing && !showOutcomeSection && (
                    <div className="faint" style={{ fontSize: 12 }}>
                      Trade will be saved as <strong>Open / In Progress</strong>. You can update the
                      outcome, PnL, and after-trade screenshots anytime after exit.
                    </div>
                  )}
                </div>

                {/* -------------------------------------------------------- */}
                {/* PRE-TRADE RATIONALE / OBSERVATIONS */}
                {/* -------------------------------------------------------- */}
                <div className="trade-form-card">
                  <div className="trade-card-header" style={{ marginBottom: 6 }}>
                    <div className="trade-card-title">
                      <span>Pre-Trade Thesis &amp; Confluences</span>
                    </div>
                  </div>
                  <textarea
                    className="dfx-input"
                    rows={2}
                    placeholder="HTF bias, order flow zones, key levels, or catalyst notes..."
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

          {/* MODAL FOOTER: TRADE DECISION BUTTONS */}
          <div
            className="modal-foot"
            style={{
              marginTop: 18,
              borderTop: "1px solid var(--border)",
              paddingTop: 14,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <button
              type="button"
              className="btn btn-ghost"
              onClick={handleClose}
              disabled={isSubmitting}
              style={{
                padding: "10px 22px",
                fontWeight: 600,
                fontSize: 13,
                borderRadius: 10,
              }}
            >
              CANCEL TRADE
            </button>

            <button
              type="button"
              className="btn btn-primary"
              onClick={handleSubmit}
              disabled={isSubmitting}
              style={{
                minWidth: 190,
                padding: "11px 26px",
                justifyContent: "center",
                fontWeight: 700,
                fontSize: 14,
                borderRadius: 10,
                background: "var(--grad-flame)",
                boxShadow: "0 4px 18px rgba(255, 61, 0, 0.4)",
                color: "#ffffff",
                border: "none",
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
              }}
            >
              <Check size={16} strokeWidth={2.5} />
              {isSubmitting
                ? "Recording Trade…"
                : isEditing
                  ? "UPDATE TRADE"
                  : "TAKE TRADE"}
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
