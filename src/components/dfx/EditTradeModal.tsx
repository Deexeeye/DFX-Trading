import { useState, useMemo } from "react";
import {
  X,
  Bookmark,
  Check,
  Link as LinkIcon,
  Upload,
  AlertCircle,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useSave, useRows } from "@/lib/data";
import {
  parseTradeSnapshot,
  serializeTradeSnapshot,
  type TradeChecklistSnapshot,
  type OutcomeDetail,
} from "@/lib/trade-checklist";
import {
  getLocalDateString,
  type Trade,
} from "@/lib/trading";

function getCurrentTimeString(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export interface EditTradeModalProps {
  trade: Trade;
  onClose: () => void;
}

export function EditTradeModal({ trade, onClose }: EditTradeModalProps) {
  const saveTrade = useSave("trades");
  const { data: accounts = [] } = useRows("accounts");

  const existingSnapshot: TradeChecklistSnapshot | null = useMemo(
    () => parseTradeSnapshot(trade.notes),
    [trade.notes],
  );

  // 1. OUTCOME STATUS STATE (TP Hit, SL Hit, Break Even, Closed Manually, Cancelled)
  const [outcomeStatus, setOutcomeStatus] = useState<OutcomeDetail>(() => {
    if (existingSnapshot?.outcomeDetailed) return existingSnapshot.outcomeDetailed;
    if (trade.outcome === "Win") return "TP Hit";
    if (trade.outcome === "Loss") return "SL Hit";
    if (trade.outcome === "Breakeven") return "Break Even";
    if (trade.outcome === "Cancelled") return "Cancelled";
    return "TP Hit";
  });

  // 2. CLOSING DETAILS STATE
  const [exitPrice, setExitPrice] = useState<string>(() =>
    trade.exit_price != null ? String(trade.exit_price) : "",
  );

  const [pnl, setPnl] = useState<string>(() =>
    trade.pnl != null ? String(trade.pnl) : "0",
  );

  // Parse existing closing date & time
  const [closingDate, setClosingDate] = useState<string>(() => {
    if (existingSnapshot?.closedAt) {
      const parts = existingSnapshot.closedAt.split(" ");
      if (parts[0] && parts[0].includes("-")) return parts[0];
    }
    if (trade.exit_time && trade.exit_time.includes("-")) {
      return trade.exit_time.split(" ")[0];
    }
    return getLocalDateString();
  });

  const [closingTime, setClosingTime] = useState<string>(() => {
    if (existingSnapshot?.closedAt) {
      const parts = existingSnapshot.closedAt.split(" ");
      if (parts[1]) return parts[1];
    }
    if (trade.exit_time) {
      const parts = trade.exit_time.split(" ");
      return parts.length > 1 ? parts[1] : parts[0];
    }
    return getCurrentTimeString();
  });

  // 3. REALIZED R:R
  const [realizedRR, setRealizedRR] = useState<string>(() => {
    if (existingSnapshot?.actualRR != null) return String(existingSnapshot.actualRR);
    if (trade.risk_reward_ratio != null) return String(trade.risk_reward_ratio);
    return "";
  });

  // 4. POST-TRADE REVIEW & LESSONS
  const [reviewNotes, setReviewNotes] = useState<string>(
    () => existingSnapshot?.reviewNotes || "",
  );

  // 5. POST-TRADE CHART SCREENSHOT (AFTER)
  const [afterScreenshots, setAfterScreenshots] = useState<string[]>(() => {
    if (existingSnapshot?.screenshotsAfter && existingSnapshot.screenshotsAfter.length > 0) {
      return existingSnapshot.screenshotsAfter;
    }
    if (existingSnapshot?.screenshotAfter) return [existingSnapshot.screenshotAfter];
    return [];
  });

  const [afterUrlInput, setAfterUrlInput] = useState<string>("");
  const [urlError, setUrlError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Account for P&L % calculations
  const linkedAccount = useMemo(() => {
    return accounts.find((a: any) => a.id === trade.account_id);
  }, [accounts, trade.account_id]);

  // Handle outcome preset selection
  const handleSelectOutcome = (status: OutcomeDetail) => {
    setOutcomeStatus(status);
    if (status === "Break Even" || status === "Cancelled") {
      setPnl("0");
    } else if (status === "TP Hit") {
      const current = parseFloat(pnl);
      if (isNaN(current) || current <= 0) {
        if (trade.reward_amount && Number(trade.reward_amount) > 0) {
          setPnl(String(trade.reward_amount));
        }
      }
    } else if (status === "SL Hit") {
      const current = parseFloat(pnl);
      if (isNaN(current) || current >= 0) {
        if (trade.risk_amount && Number(trade.risk_amount) > 0) {
          setPnl(String(-Math.abs(Number(trade.risk_amount))));
        }
      }
    }
  };

  // Validate image URL
  const validateImageUrl = (url: string): boolean => {
    if (!url) return false;
    try {
      const parsed = new URL(url);
      if (!["http:", "https:"].includes(parsed.protocol)) return false;
      const lower = url.toLowerCase();
      const hasImageExt = /\.(png|jpe?g|gif|webp)(\?.*)?$/i.test(lower);
      const isKnownChartHost =
        lower.includes("tradingview.com") ||
        lower.includes("imgur.com") ||
        lower.includes("postimg.cc") ||
        lower.includes("supabase.co");
      return hasImageExt || isKnownChartHost;
    } catch {
      return false;
    }
  };

  const handleApplyAfterUrl = () => {
    const trimmed = afterUrlInput.trim();
    setUrlError(null);
    if (!trimmed) {
      setUrlError("Please enter a screenshot link URL.");
      toast.error("Please enter a screenshot link URL.");
      return;
    }

    if (!validateImageUrl(trimmed)) {
      setUrlError("Invalid image link. Please enter a valid image URL or TradingView chart link.");
      toast.error("Please enter a valid chart image link (.png, .jpg, .webp or TradingView link).");
      return;
    }

    setAfterScreenshots((prev) => [...prev, trimmed]);
    setAfterUrlInput("");
    toast.success("Post-trade screenshot applied!");
  };

  const handleRemoveAfterScreenshot = (idx: number) => {
    setAfterScreenshots((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleUploadDeviceFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please select a valid image file (PNG, JPG, WEBP).");
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      const data = ev.target?.result as string;
      if (data) {
        setAfterScreenshots((prev) => [...prev, data]);
        toast.success("Screenshot loaded from device.");
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  // Helper to upload images if base64
  const uploadImages = async (images: string[], label: string): Promise<string[]> => {
    const results: string[] = [];
    for (let i = 0; i < images.length; i++) {
      const item = images[i];
      if (item.startsWith("data:image/")) {
        try {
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
          // fallback to raw item
        }
      }
      results.push(item);
    }
    return results;
  };

  // SAVE / UPDATE EXISTING TRADE
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const finalAfterImages = await uploadImages(afterScreenshots, "after");

      const effectivePnl = parseFloat(pnl) || 0;
      let dbOutcome = "Open";
      if (outcomeStatus === "TP Hit") dbOutcome = "Win";
      else if (outcomeStatus === "SL Hit") dbOutcome = "Loss";
      else if (outcomeStatus === "Break Even") dbOutcome = "Breakeven";
      else if (outcomeStatus === "Cancelled") dbOutcome = "Cancelled";
      else if (outcomeStatus === "Closed Manually") {
        dbOutcome = effectivePnl > 0 ? "Win" : effectivePnl < 0 ? "Loss" : "Breakeven";
      }

      const numExit = exitPrice ? parseFloat(exitPrice) : null;
      const finalRR = realizedRR ? parseFloat(realizedRR) : trade.risk_reward_ratio;

      const startingBal = linkedAccount
        ? Number(linkedAccount.starting_balance || linkedAccount.current_balance || 0)
        : 0;
      const pnlPct =
        startingBal > 0 ? (effectivePnl / startingBal) * 100 : trade.pnl_percentage;

      // Update snapshot strictly preserving all original trade-entry details
      const updatedSnapshot: TradeChecklistSnapshot = {
        v: 2,
        tradeNo: existingSnapshot?.tradeNo || `TR-${trade.id.slice(0, 5).toUpperCase()}`,
        grade: existingSnapshot?.grade || "A",
        checklistId: existingSnapshot?.checklistId || "default",
        checklistName: existingSnapshot?.checklistName || "Checklist",
        checklistItems: existingSnapshot?.checklistItems || [],
        checkedCount: existingSnapshot?.checkedCount || 0,
        totalRules: existingSnapshot?.totalRules || 5,
        missingRules: existingSnapshot?.missingRules || 0,
        psychology: existingSnapshot?.psychology || [],
        mindset: existingSnapshot?.mindset,
        riskPercent: existingSnapshot?.riskPercent,
        slPips: existingSnapshot?.slPips,
        tpPips: existingSnapshot?.tpPips,
        session: existingSnapshot?.session || trade.session || undefined,
        notes: existingSnapshot?.notes,
        screenshotBefore:
          existingSnapshot?.screenshotBefore || trade.screenshot_url || undefined,
        screenshotsBefore:
          existingSnapshot?.screenshotsBefore ||
          (trade.screenshot_url ? [trade.screenshot_url] : []),
        // Updated outcome fields:
        screenshotAfter: finalAfterImages[0] || undefined,
        screenshotsAfter: finalAfterImages,
        outcomeDetailed: outcomeStatus,
        closedAt: `${closingDate} ${closingTime}`,
        actualRR: finalRR != null ? Number(finalRR) : undefined,
        reviewNotes: reviewNotes.trim() || undefined,
      };

      const serializedSnapshot = serializeTradeSnapshot(updatedSnapshot);

      const tradePayload = {
        id: trade.id,
        exit_price: numExit,
        exit_time: `${closingDate} ${closingTime}`,
        pnl: effectivePnl,
        pnl_percentage: pnlPct != null ? Number(pnlPct.toFixed(2)) : null,
        outcome: dbOutcome,
        risk_reward_ratio: finalRR != null ? Number(finalRR) : null,
        notes: serializedSnapshot,
        tags: Array.from(
          new Set([...(trade.tags || []), outcomeStatus, dbOutcome].filter(Boolean)),
        ) as string[],
      };

      await saveTrade.mutateAsync(tradePayload);
      toast.success("Trade outcome updated successfully!");
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to update trade outcome.";
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const tradeTitle = `${trade.symbol || "Trade"} · ${
    trade.direction === "Short" || trade.direction === "Sell" ? "SELL (Short)" : "BUY (Long)"
  }`;

  return (
    <div
      className="modal-back edit-trade-modal-backdrop"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-trade-title"
      style={{ zIndex: 120 }}
    >
      <div className="modal edit-trade-modal" style={{ maxWidth: 560 }}>
        {/* Header matching reference design */}
        <div
          className="modal-head"
          style={{
            paddingBottom: 14,
            borderBottom: "1px solid var(--border)",
            marginBottom: 16,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {/* Green Bookmark Icon */}
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: 9,
                background: "rgba(16, 185, 129, 0.15)",
                color: "#10B981",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                border: "1px solid rgba(16, 185, 129, 0.3)",
              }}
            >
              <Bookmark size={18} />
            </div>

            <div>
              <h3
                id="edit-trade-title"
                style={{
                  fontSize: 17,
                  fontWeight: 800,
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                Trade Outcome &amp; Execution Review
              </h3>
              <p className="faint" style={{ fontSize: 12, marginTop: 1 }}>
                {tradeTitle} · Log final results, exit metrics &amp; lessons
              </p>
            </div>
          </div>

          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close dialog"
            style={{ width: 32, height: 32, borderRadius: "50%" }}
          >
            <X size={17} />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form
          onSubmit={handleSave}
          style={{
            maxHeight: "76vh",
            overflowY: "auto",
            paddingRight: 4,
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {/* 1. OUTCOME STATUS SECTION */}
            <div>
              <label className="edit-trade-field-label">Outcome Status</label>
              <div className="outcome-btn-grid-row1">
                <button
                  type="button"
                  className={`outcome-select-btn ${
                    outcomeStatus === "TP Hit" ? "active" : ""
                  }`}
                  onClick={() => handleSelectOutcome("TP Hit")}
                >
                  <Check size={14} strokeWidth={2.5} />
                  <span>TP Hit (Win)</span>
                </button>

                <button
                  type="button"
                  className={`outcome-select-btn ${
                    outcomeStatus === "SL Hit" ? "active" : ""
                  }`}
                  onClick={() => handleSelectOutcome("SL Hit")}
                >
                  <X size={14} strokeWidth={2.5} />
                  <span>SL Hit (Loss)</span>
                </button>

                <button
                  type="button"
                  className={`outcome-select-btn ${
                    outcomeStatus === "Break Even" ? "active" : ""
                  }`}
                  onClick={() => handleSelectOutcome("Break Even")}
                >
                  <span>Break Even</span>
                </button>
              </div>

              <div className="outcome-btn-grid-row2">
                <button
                  type="button"
                  className={`outcome-select-btn ${
                    outcomeStatus === "Closed Manually" ? "active" : ""
                  }`}
                  onClick={() => handleSelectOutcome("Closed Manually")}
                >
                  <span>Closed Manually</span>
                </button>

                <button
                  type="button"
                  className={`outcome-select-btn ${
                    outcomeStatus === "Cancelled" ? "active" : ""
                  }`}
                  onClick={() => handleSelectOutcome("Cancelled")}
                >
                  <span>Cancelled</span>
                </button>
              </div>
            </div>

            {/* 2. THREE-COLUMN CLOSING ROW: EXIT PRICE | FINAL P&L ($) | CLOSING DATE & TIME */}
            <div className="edit-trade-closing-grid">
              <div>
                <label className="edit-trade-field-label">Exit Price</label>
                <input
                  type="number"
                  step="any"
                  className="dfx-input mono"
                  placeholder="e.g. 1.08950"
                  value={exitPrice}
                  onChange={(e) => setExitPrice(e.target.value)}
                />
              </div>

              <div>
                <label className="edit-trade-field-label">Final P&amp;L ($)</label>
                <input
                  type="number"
                  step="any"
                  className="dfx-input mono"
                  placeholder="0"
                  value={pnl}
                  onChange={(e) => setPnl(e.target.value)}
                  style={{
                    fontWeight: 700,
                    color:
                      parseFloat(pnl) > 0
                        ? "var(--win)"
                        : parseFloat(pnl) < 0
                          ? "var(--loss)"
                          : "inherit",
                  }}
                />
              </div>

              <div>
                <label className="edit-trade-field-label">Closing Date &amp; Time</label>
                <div style={{ display: "flex", gap: 4 }}>
                  <input
                    type="date"
                    className="dfx-input"
                    value={closingDate}
                    onChange={(e) => setClosingDate(e.target.value)}
                    required
                    style={{ flex: 1.4, fontSize: 12.5 }}
                  />
                  <input
                    type="time"
                    className="dfx-input"
                    value={closingTime}
                    onChange={(e) => setClosingTime(e.target.value)}
                    style={{ flex: 1, fontSize: 12.5 }}
                  />
                </div>
              </div>
            </div>

            {/* 3. REALIZED R:R */}
            <div>
              <label className="edit-trade-field-label">Realized R:R</label>
              <input
                type="number"
                step="0.01"
                className="dfx-input mono"
                placeholder="3"
                value={realizedRR}
                onChange={(e) => setRealizedRR(e.target.value)}
                style={{ maxWidth: 220 }}
              />
            </div>

            {/* 4. POST-TRADE REVIEW & LESSONS */}
            <div>
              <label className="edit-trade-field-label">
                Post-Trade Review &amp; Lessons
              </label>
              <textarea
                className="dfx-input"
                rows={4}
                placeholder="Execution observations, emotional discipline, lessons learned..."
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                style={{
                  width: "100%",
                  resize: "vertical",
                  lineHeight: 1.5,
                  fontSize: 13,
                }}
              />
            </div>

            {/* 5. POST-TRADE CHART SCREENSHOT (AFTER) */}
            <div>
              <label className="edit-trade-field-label">
                Post-Trade Chart Screenshot (After)
              </label>

              {/* URL Input with Link Icon and Apply button matching screenshot */}
              <div className="screenshot-url-input-wrap">
                <div style={{ position: "relative", flex: 1 }}>
                  <LinkIcon
                    size={15}
                    style={{
                      position: "absolute",
                      left: 12,
                      top: "50%",
                      transform: "translateY(-50%)",
                      color: "var(--text-3)",
                      pointerEvents: "none",
                    }}
                  />
                  <input
                    type="url"
                    className="dfx-input"
                    placeholder="https://www.tradingview.com/x/... (After exit)"
                    value={afterUrlInput}
                    onChange={(e) => {
                      setAfterUrlInput(e.target.value);
                      setUrlError(null);
                    }}
                    style={{ paddingLeft: 34, fontSize: 12.5 }}
                  />
                </div>

                <button
                  type="button"
                  className="btn"
                  onClick={handleApplyAfterUrl}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "9px 16px",
                    borderRadius: 10,
                    fontSize: 13,
                    fontWeight: 700,
                    border: "1px solid var(--border)",
                    background: "rgba(255, 255, 255, 0.04)",
                    color: "var(--text-1)",
                    cursor: "pointer",
                    whiteSpace: "nowrap",
                  }}
                >
                  <LinkIcon size={14} /> Apply
                </button>
              </div>

              {urlError && (
                <div
                  style={{
                    fontSize: 12,
                    color: "var(--loss)",
                    display: "flex",
                    alignItems: "center",
                    gap: 4,
                    marginTop: 6,
                  }}
                >
                  <AlertCircle size={13} />
                  <span>{urlError}</span>
                </div>
              )}

              {/* Upload screenshot from device option */}
              <div style={{ marginTop: 8 }}>
                <label
                  className="btn btn-ghost btn-sm"
                  style={{
                    width: "100%",
                    justifyContent: "center",
                    cursor: "pointer",
                    borderStyle: "dashed",
                    fontSize: 12,
                  }}
                >
                  <Upload size={14} /> Upload Screenshot From Device
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/jpg,image/webp,image/gif"
                    style={{ display: "none" }}
                    onChange={handleUploadDeviceFile}
                  />
                </label>
              </div>

              {/* Previews of applied after screenshots */}
              {afterScreenshots.length > 0 && (
                <div className="screenshot-grid-preview" style={{ marginTop: 10 }}>
                  {afterScreenshots.map((url, idx) => (
                    <div key={idx} className="screenshot-thumb-item">
                      <img src={url} alt={`After Trade ${idx + 1}`} />
                      <button
                        type="button"
                        className="screenshot-thumb-remove-btn"
                        onClick={() => handleRemoveAfterScreenshot(idx)}
                        aria-label="Remove screenshot"
                        title="Remove image"
                      >
                        <X size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 6. ACTION BUTTONS WITH DFX DESIGN GRADIENT */}
            <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 8 }}>
              <button
                type="submit"
                disabled={isSubmitting}
                style={{
                  width: "100%",
                  padding: "13px 24px",
                  borderRadius: 12,
                  fontSize: 14.5,
                  fontWeight: 800,
                  textTransform: "uppercase",
                  letterSpacing: "0.03em",
                  background: "linear-gradient(110deg, #FF3D00 0%, #FF006E 100%)",
                  color: "#ffffff",
                  border: "none",
                  boxShadow: "0 4px 18px rgba(255, 61, 0, 0.4)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                  cursor: isSubmitting ? "not-allowed" : "pointer",
                  transition: "transform 0.18s ease, box-shadow 0.18s ease",
                }}
              >
                <Check size={18} strokeWidth={3} />
                <span>{isSubmitting ? "Updating Trade…" : "UPDATE TRADE"}</span>
              </button>

              <button
                type="button"
                className="btn btn-ghost"
                onClick={onClose}
                style={{
                  width: "100%",
                  padding: "11px 20px",
                  borderRadius: 12,
                  fontSize: 13.5,
                  fontWeight: 600,
                  color: "var(--text-3)",
                  justifyContent: "center",
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
