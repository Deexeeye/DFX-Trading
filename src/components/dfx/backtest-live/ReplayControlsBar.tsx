import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  Scissors,
  X,
  Calendar,
} from "lucide-react";
import {
  ALL_TIMEFRAMES,
  REPLAY_SPEEDS,
  type CandleBar,
  type ReplaySpeed,
  type ReplayState,
  type Timeframe,
} from "./types";

interface ReplayControlsBarProps {
  replay: ReplayState;
  candles: CandleBar[];
  timeframe: Timeframe;
  onChangeTimeframe: (tf: Timeframe) => void;
  onToggleSelectCandle: () => void;
  onJumpToDate: (dateIso: string) => void;
  onTogglePlay: () => void;
  onStepForward: () => void;
  onStepBackward: () => void;
  onChangeSpeed: (speed: ReplaySpeed) => void;
  onResetReplay: () => void;
  onExitReplay: () => void;
}

export function ReplayControlsBar({
  replay,
  candles,
  timeframe,
  onChangeTimeframe,
  onToggleSelectCandle,
  onJumpToDate,
  onTogglePlay,
  onStepForward,
  onStepBackward,
  onChangeSpeed,
  onResetReplay,
  onExitReplay,
}: ReplayControlsBarProps) {
  if (!replay.active) return null;

  const currentCandle =
    candles.length > 0
      ? candles[Math.min(candles.length - 1, Math.max(0, replay.replayIndex))]
      : null;

  const currentIso = currentCandle
    ? new Date(currentCandle.time * 1000).toISOString().replace("T", " ").slice(0, 16) + " UTC"
    : "No data loaded";

  const minDateIso =
    candles.length > 0 ? new Date(candles[0]!.time * 1000).toISOString().slice(0, 10) : "2000-01-01";
  const maxDateIso =
    candles.length > 0
      ? new Date(candles[candles.length - 1]!.time * 1000).toISOString().slice(0, 10)
      : new Date().toISOString().slice(0, 10);

  return (
    <div className="btl-replay-bar" role="region" aria-label="Bar Replay Controls (100% Free)">
      <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
        <span
          style={{
            fontSize: 11,
            fontWeight: 800,
            padding: "3px 8px",
            borderRadius: 6,
            background: "linear-gradient(135deg, #FF3D00, #FF006E)",
            color: "#fff",
          }}
        >
          FREE BAR REPLAY
        </span>

        <button
          type="button"
          className={replay.selectingCandle ? "btl-btn-gradient" : "btl-btn-outline"}
          onClick={onToggleSelectCandle}
          title="Click any candle on the chart to start Bar Replay from there"
        >
          <Scissors size={13} />
          <span>{replay.selectingCandle ? "Click a candle..." : "Select Bar"}</span>
        </button>

        {/* Jump to Historical Date */}
        <label
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 4,
            fontSize: 11.5,
            color: "var(--text-2)",
          }}
        >
          <Calendar size={13} />
          <input
            type="date"
            min={minDateIso}
            max={maxDateIso}
            value={replay.startDate || (currentCandle ? new Date(currentCandle.time * 1000).toISOString().slice(0, 10) : "")}
            onChange={(e) => {
              if (e.target.value) onJumpToDate(e.target.value);
            }}
            className="dfx-input"
            style={{ width: "auto", height: 28, padding: "2px 6px", fontSize: 11.5 }}
            title="Select Historical Replay Start Date"
          />
        </label>

        {/* Playback Controls */}
        <div className="btl-divider-v" />

        <button
          type="button"
          className="btl-btn-outline"
          disabled={candles.length === 0 || replay.replayIndex <= 1}
          onClick={onStepBackward}
          title="Step Backward 1 Candle"
        >
          <SkipBack size={14} />
        </button>

        <button
          type="button"
          className="btl-btn-gradient"
          disabled={candles.length === 0 || replay.replayIndex >= candles.length - 1}
          onClick={onTogglePlay}
          title={replay.playing ? "Pause Replay" : "Start / Resume Replay"}
        >
          {replay.playing ? <Pause size={14} /> : <Play size={14} />}
          <span>{replay.playing ? "Pause" : "Play"}</span>
        </button>

        <button
          type="button"
          className="btl-btn-outline"
          disabled={candles.length === 0 || replay.replayIndex >= candles.length - 1}
          onClick={onStepForward}
          title="Step Forward 1 Candle"
        >
          <SkipForward size={14} />
        </button>

        {/* Speed Selector */}
        <select
          value={replay.speed}
          onChange={(e) => onChangeSpeed(Number(e.target.value) as ReplaySpeed)}
          className="dfx-input"
          style={{ width: "auto", height: 28, padding: "2px 8px", fontSize: 11.5, fontWeight: 700 }}
          aria-label="Replay speed"
        >
          {REPLAY_SPEEDS.map((sp) => (
            <option key={sp} value={sp}>
              {sp}x
            </option>
          ))}
        </select>

        {/* Timeframe switch during replay */}
        <select
          value={timeframe}
          onChange={(e) => onChangeTimeframe(e.target.value as Timeframe)}
          className="dfx-input"
          style={{ width: "auto", height: 28, padding: "2px 6px", fontSize: 11.5 }}
          aria-label="Replay timeframe"
        >
          {ALL_TIMEFRAMES.map((tf) => (
            <option key={tf.id} value={tf.id}>
              {tf.shortLabel}
            </option>
          ))}
        </select>

        <button
          type="button"
          className="btl-tool-btn"
          onClick={onResetReplay}
          title="Reset Replay to Start"
        >
          <RotateCcw size={14} />
          <span>Reset</span>
        </button>
      </div>

      {/* Right Status: Active Bar Date + Hidden Future Guarantee */}
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <div className="mono" style={{ fontSize: 11.5, color: "var(--text-1)", fontWeight: 600 }}>
          {currentIso} ({replay.replayIndex + 1}/{candles.length})
        </div>
        <button
          type="button"
          className="btl-tool-btn"
          onClick={onExitReplay}
          title="Exit Replay Mode (Show All Bars)"
        >
          <X size={15} />
        </button>
      </div>
    </div>
  );
}
