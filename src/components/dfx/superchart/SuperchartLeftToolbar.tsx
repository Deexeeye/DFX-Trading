import { useState } from "react";
import { ChevronRight, Eye, EyeOff, Lock, Trash2 } from "lucide-react";
import type { SuperchartDrawingTool } from "./types";
import {
  TvIconBrush,
  TvIconChannel,
  TvIconCrosshair,
  TvIconFib,
  TvIconMagnet,
  TvIconObjectTree,
  TvIconPattern,
  TvIconPosition,
  TvIconRuler,
  TvIconShapes,
  TvIconText,
  TvIconTrendline,
} from "./SuperchartIcons";

export interface ToolCategoryGroup {
  id: string;
  label: string;
  defaultTool: SuperchartDrawingTool;
  icon: typeof TvIconCrosshair;
  items: { id: SuperchartDrawingTool; label: string }[];
}

export const DRAWING_GROUPS: ToolCategoryGroup[] = [
  {
    id: "cursor",
    label: "Cursor Tools",
    defaultTool: "crosshair",
    icon: TvIconCrosshair,
    items: [
      { id: "crosshair", label: "Crosshair" },
      { id: "dot", label: "Dot Cursor" },
      { id: "arrowCursor", label: "Arrow Cursor" },
      { id: "eraser", label: "Eraser (Click Drawing to Delete)" },
    ],
  },
  {
    id: "trend",
    label: "Trend Line Tools",
    defaultTool: "trendline",
    icon: TvIconTrendline,
    items: [
      { id: "trendline", label: "Trend Line" },
      { id: "ray", label: "Ray" },
      { id: "extendedLine", label: "Extended Line" },
      { id: "horizontal", label: "Horizontal Line" },
      { id: "horizontalRay", label: "Horizontal Ray" },
      { id: "vertical", label: "Vertical Line" },
      { id: "infoLine", label: "Info Line" },
      { id: "trendAngle", label: "Trend Angle" },
    ],
  },
  {
    id: "channel",
    label: "Channel Tools",
    defaultTool: "parallelChannel",
    icon: TvIconChannel,
    items: [
      { id: "parallelChannel", label: "Parallel Channel" },
      { id: "regressionTrend", label: "Regression Trend" },
      { id: "flatTopBottom", label: "Flat Top/Bottom" },
      { id: "disjointChannel", label: "Disjoint Channel" },
    ],
  },
  {
    id: "fibGann",
    label: "Fibonacci & Gann Tools",
    defaultTool: "fibRetracement",
    icon: TvIconFib,
    items: [
      { id: "fibRetracement", label: "Fibonacci Retracement" },
      { id: "fibExtension", label: "Trend-Based Fib Extension" },
      { id: "fibChannel", label: "Fib Channel" },
      { id: "fibTimeZone", label: "Fib Time Zone" },
      { id: "fibFan", label: "Fib Speed Resistance Fan" },
      { id: "fibArc", label: "Fib Circles / Arc" },
      { id: "fibSpiral", label: "Fib Spiral" },
      { id: "gannBox", label: "Gann Box" },
      { id: "gannFan", label: "Gann Fan" },
      { id: "gannSquare", label: "Gann Square" },
    ],
  },
  {
    id: "pattern",
    label: "Pattern Tools",
    defaultTool: "xabcd",
    icon: TvIconPattern,
    items: [
      { id: "xabcd", label: "XABCD Pattern" },
      { id: "abcd", label: "ABCD Pattern" },
      { id: "threeDrives", label: "Three Drives Pattern" },
      { id: "headAndShoulders", label: "Head and Shoulders" },
      { id: "elliottImpulse", label: "Elliott Impulse Wave (12345)" },
      { id: "elliottCorrection", label: "Elliott Correction Wave (ABC)" },
    ],
  },
  {
    id: "prediction",
    label: "Prediction & Measurement",
    defaultTool: "longPosition",
    icon: TvIconPosition,
    items: [
      { id: "longPosition", label: "Long Position" },
      { id: "shortPosition", label: "Short Position" },
      { id: "priceRange", label: "Price Range" },
      { id: "dateRange", label: "Date Range" },
      { id: "datePriceRange", label: "Date and Price Range" },
      { id: "forecast", label: "Forecast" },
      { id: "barsPattern", label: "Bars Pattern" },
    ],
  },
  {
    id: "shapes",
    label: "Geometric Shapes",
    defaultTool: "rectangle",
    icon: TvIconShapes,
    items: [
      { id: "rectangle", label: "Rectangle" },
      { id: "circle", label: "Circle" },
      { id: "triangle", label: "Triangle" },
      { id: "polyline", label: "Polyline" },
      { id: "curve", label: "Curve" },
      { id: "arc", label: "Arc" },
      { id: "path", label: "Path" },
      { id: "brush", label: "Brush" },
      { id: "highlighter", label: "Highlighter" },
    ],
  },
  {
    id: "annotation",
    label: "Annotation Tools",
    defaultTool: "text",
    icon: TvIconText,
    items: [
      { id: "text", label: "Text" },
      { id: "note", label: "Note" },
      { id: "callout", label: "Callout" },
      { id: "priceLabel", label: "Price Label" },
      { id: "flag", label: "Flag Mark" },
      { id: "arrowMarker", label: "Arrow Marker" },
    ],
  },
];

interface SuperchartLeftToolbarProps {
  activeTool: SuperchartDrawingTool;
  onSelectTool: (tool: SuperchartDrawingTool) => void;
  magnetMode: boolean;
  onToggleMagnet: () => void;
  stayInDrawingMode: boolean;
  onToggleStayInMode: () => void;
  lockAll: boolean;
  onToggleLockAll: () => void;
  hideAll: boolean;
  onToggleHideAll: () => void;
  onRemoveAllDrawings: () => void;
  onOpenObjectTree: () => void;
}

export function SuperchartLeftToolbar({
  activeTool,
  onSelectTool,
  magnetMode,
  onToggleMagnet,
  stayInDrawingMode,
  onToggleStayInMode,
  lockAll,
  onToggleLockAll,
  hideAll,
  onToggleHideAll,
  onRemoveAllDrawings,
  onOpenObjectTree,
}: SuperchartLeftToolbarProps) {
  const [groupActive, setGroupActive] = useState<Record<string, SuperchartDrawingTool>>({});
  const [openFlyout, setOpenFlyout] = useState<{
    group: ToolCategoryGroup;
    top: number;
    left: number;
  } | null>(null);

  return (
    <aside className="tvsc-left-rail" aria-label="Drawing Tools">
      {DRAWING_GROUPS.map((grp) => {
        const currentInGroup = groupActive[grp.id] || grp.defaultTool;
        const isGroupActive = grp.items.some((item) => item.id === activeTool);
        const Icon = grp.icon;
        return (
          <div key={grp.id} className="tvsc-tool-slot">
            <button
              type="button"
              className={`tvsc-tool-main ${isGroupActive ? "active" : ""}`}
              onClick={() => onSelectTool(currentInGroup)}
              title={`${grp.label}: ${grp.items.find((i) => i.id === currentInGroup)?.label}`}
            >
              <Icon size={17} />
            </button>
            <button
              type="button"
              className="tvsc-tool-caret"
              onClick={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                setOpenFlyout(
                  openFlyout?.group.id === grp.id
                    ? null
                    : { group: grp, top: Math.min(window.innerHeight - 280, r.top), left: r.right + 6 },
                );
              }}
              title={`Open ${grp.label}`}
            >
              <ChevronRight size={9} />
            </button>
          </div>
        );
      })}

      {/* Quick Brush & Measure shortcuts directly on rail */}
      <div className="tvsc-tool-slot">
        <button
          type="button"
          className={`tvsc-tool-main ${activeTool === "brush" ? "active" : ""}`}
          onClick={() => onSelectTool("brush")}
          title="Brush"
        >
          <TvIconBrush size={16} />
        </button>
      </div>
      <div className="tvsc-tool-slot">
        <button
          type="button"
          className={`tvsc-tool-main ${activeTool === "datePriceRange" ? "active" : ""}`}
          onClick={() => onSelectTool("datePriceRange")}
          title="Measure (Date & Price Range)"
        >
          <TvIconRuler size={16} />
        </button>
      </div>

      <div style={{ width: 26, height: 1, background: "var(--tv-border)", margin: "4px 0" }} />

      <div className="tvsc-tool-slot">
        <button
          type="button"
          className={`tvsc-tool-main ${magnetMode ? "active" : ""}`}
          onClick={onToggleMagnet}
          title={magnetMode ? "Magnet Mode ON (OHLC Snap)" : "Magnet Mode"}
        >
          <TvIconMagnet size={16} />
        </button>
      </div>

      <div className="tvsc-tool-slot">
        <button
          type="button"
          className={`tvsc-tool-main ${stayInDrawingMode ? "active" : ""}`}
          onClick={onToggleStayInMode}
          title="Stay in Drawing Mode"
        >
          <Lock size={15} />
        </button>
      </div>

      <div className="tvsc-tool-slot">
        <button
          type="button"
          className={`tvsc-tool-main ${lockAll ? "active" : ""}`}
          onClick={onToggleLockAll}
          title="Lock All Drawing Tools"
        >
          <Lock size={15} />
        </button>
      </div>

      <div className="tvsc-tool-slot">
        <button
          type="button"
          className={`tvsc-tool-main ${hideAll ? "active" : ""}`}
          onClick={onToggleHideAll}
          title="Hide All Drawings"
        >
          {hideAll ? <EyeOff size={15} /> : <Eye size={15} />}
        </button>
      </div>

      <div className="tvsc-tool-slot">
        <button
          type="button"
          className="tvsc-tool-main"
          onClick={onOpenObjectTree}
          title="Object Tree & Layers"
        >
          <TvIconObjectTree size={16} />
        </button>
      </div>

      <div className="tvsc-tool-slot">
        <button
          type="button"
          className="tvsc-tool-main"
          onClick={() => {
            if (window.confirm("Remove all drawings on this symbol?")) {
              onRemoveAllDrawings();
            }
          }}
          title="Remove All Drawings"
          style={{ color: "#f23645" }}
        >
          <Trash2 size={15} />
        </button>
      </div>

      {/* Category Flyout */}
      {openFlyout && (
        <>
          <div
            onClick={() => setOpenFlyout(null)}
            style={{ position: "fixed", inset: 0, zIndex: 9998 }}
          />
          <div className="tvsc-flyout" style={{ top: openFlyout.top, left: openFlyout.left }}>
            <div style={{ padding: "4px 8px", fontSize: 10.5, color: "var(--tv-text-muted)", fontWeight: 600 }}>
              {openFlyout.group.label}
            </div>
            {openFlyout.group.items.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`tvsc-btn ${activeTool === item.id ? "active" : ""}`}
                style={{ width: "100%", justifyContent: "flex-start" }}
                onClick={() => {
                  setGroupActive((prev) => ({ ...prev, [openFlyout.group.id]: item.id }));
                  onSelectTool(item.id);
                  setOpenFlyout(null);
                }}
              >
                {item.label}
              </button>
            ))}
          </div>
        </>
      )}
    </aside>
  );
}
