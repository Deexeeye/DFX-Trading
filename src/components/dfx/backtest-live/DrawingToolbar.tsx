import {
  Crosshair,
  TrendingUp,
  Minus,
  SeparatorVertical,
  SlidersHorizontal,
  Square,
  Circle,
  ArrowUpRight,
  Brush,
  Type,
  ArrowUpDown,
  Ruler,
  Magnet,
  Lock,
  Trash2,
  GitCommitHorizontal,
  TrendingDown,
  Repeat,
} from "lucide-react";
import type { DrawingToolType } from "./types";

interface DrawingToolbarProps {
  activeTool: DrawingToolType;
  onSelectTool: (tool: DrawingToolType) => void;
  magnetMode: boolean;
  onToggleMagnet: () => void;
  stayInDrawingMode: boolean;
  onToggleStayInMode: () => void;
  drawingsCount: number;
  selectedDrawingId: string | null;
  onDeleteSelected: () => void;
  onClearAllDrawings: () => void;
}

export const DRAWING_TOOLS_LIST: {
  id: DrawingToolType;
  label: string;
  favorite: boolean;
  icon: typeof Crosshair;
}[] = [
  { id: "crosshair", label: "Crosshair / Select", favorite: true, icon: Crosshair },
  { id: "trendline", label: "Trend Line", favorite: true, icon: TrendingUp },
  { id: "horizontal", label: "Horizontal Line", favorite: true, icon: Minus },
  { id: "vertical", label: "Vertical Line", favorite: true, icon: SeparatorVertical },
  { id: "channel", label: "Parallel Channel", favorite: true, icon: GitCommitHorizontal },
  { id: "fibonacci", label: "Fib Retracement", favorite: true, icon: SlidersHorizontal },
  { id: "rectangle", label: "Rectangle", favorite: true, icon: Square },
  { id: "circle", label: "Circle", favorite: false, icon: Circle },
  { id: "arrow", label: "Arrow", favorite: true, icon: ArrowUpRight },
  { id: "brush", label: "Brush", favorite: true, icon: Brush },
  { id: "text", label: "Text Annotation", favorite: true, icon: Type },
  { id: "priceRange", label: "Price Range", favorite: true, icon: ArrowUpDown },
  { id: "measure", label: "Measure Tool", favorite: true, icon: Ruler },
  { id: "longPosition", label: "Long Position Tool", favorite: true, icon: TrendingUp },
  { id: "shortPosition", label: "Short Position Tool", favorite: true, icon: TrendingDown },
];

export function DrawingToolbar({
  activeTool,
  onSelectTool,
  magnetMode,
  onToggleMagnet,
  stayInDrawingMode,
  onToggleStayInMode,
  drawingsCount,
  selectedDrawingId,
  onDeleteSelected,
  onClearAllDrawings,
}: DrawingToolbarProps) {
  return (
    <aside className="btl-left-rail" aria-label="Chart drawing tools">
      {DRAWING_TOOLS_LIST.map((tool) => {
        const Icon = tool.icon;
        const isPosShort = tool.id === "shortPosition";
        return (
          <button
            key={tool.id}
            type="button"
            className={`btl-rail-btn ${activeTool === tool.id ? "active" : ""}`}
            onClick={() => onSelectTool(tool.id)}
            title={tool.label}
            aria-label={tool.label}
          >
            <Icon
              size={16}
              style={
                activeTool !== tool.id && tool.id === "longPosition"
                  ? { color: "#089981" }
                  : activeTool !== tool.id && isPosShort
                    ? { color: "#F23645" }
                    : undefined
              }
            />
          </button>
        );
      })}

      <div className="btl-rail-sep" />

      <button
        type="button"
        className={`btl-rail-btn ${magnetMode ? "toggle-on" : ""}`}
        onClick={onToggleMagnet}
        title={magnetMode ? "Weak Magnet Mode: ON (Snaps to OHLC)" : "Magnet Mode: OFF"}
        aria-label="Magnet mode"
      >
        <Magnet size={16} />
      </button>

      <button
        type="button"
        className={`btl-rail-btn ${stayInDrawingMode ? "toggle-on" : ""}`}
        onClick={onToggleStayInMode}
        title={stayInDrawingMode ? "Stay in Drawing Mode: ON" : "Stay in Drawing Mode: OFF"}
        aria-label="Stay in drawing mode"
      >
        {stayInDrawingMode ? <Lock size={15} /> : <Repeat size={15} />}
      </button>

      <div className="btl-rail-sep" />

      <button
        type="button"
        className="btl-rail-btn"
        disabled={drawingsCount === 0 && !selectedDrawingId}
        onClick={() => {
          if (selectedDrawingId) {
            onDeleteSelected();
          } else if (drawingsCount > 0 && window.confirm(`Remove all ${drawingsCount} drawings on this chart?`)) {
            onClearAllDrawings();
          }
        }}
        title={selectedDrawingId ? "Delete Selected Drawing (Del)" : "Remove All Drawings"}
        aria-label="Remove drawings"
        style={{
          color: selectedDrawingId ? "#F23645" : undefined,
          opacity: drawingsCount === 0 && !selectedDrawingId ? 0.35 : 1,
        }}
      >
        <Trash2 size={16} />
      </button>
    </aside>
  );
}
