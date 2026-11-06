import React from "react";
import {
  Brain,
  Plus,
  ArrowLeft,
  Calendar,
  Pin,
  Trash2,
  GitBranch,
  Clock,
  Sparkles,
} from "lucide-react";
import type { MindMap } from "./types";
import "./mindmap.css";

interface MindMapOverviewProps {
  mindMaps: MindMap[];
  onOpenMap: (mapId: string) => void;
  onCreateNewMap: () => void;
  onDeleteMap: (mapId: string) => void;
  onTogglePin: (mapId: string) => void;
  onBackToWorkspaces: () => void;
}

export function MindMapOverview({
  mindMaps,
  onOpenMap,
  onCreateNewMap,
  onDeleteMap,
  onTogglePin,
  onBackToWorkspaces,
}: MindMapOverviewProps) {
  const pinnedCount = mindMaps.filter((m) => m.pinned).length;
  const todayFormatted = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date());

  // Sort maps: pinned first, then by updatedAt desc
  const sortedMaps = [...mindMaps].sort((a, b) => {
    if (a.pinned && !b.pinned) return -1;
    if (!a.pinned && b.pinned) return 1;
    return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
  });

  return (
    <div className="mm-overview-wrap">
      {/* 1. Top Navigation & Session Date Row */}
      <div className="mm-header-top">
        <button
          type="button"
          className="btn btn-ghost btn-xs"
          onClick={onBackToWorkspaces}
          style={{ gap: 6 }}
        >
          <ArrowLeft size={13} />
          <span>Back to Workspaces</span>
        </button>

        <div className="mm-session-date">
          <Calendar size={13} style={{ color: "var(--flame-1)" }} />
          <span>Session: {todayFormatted}</span>
        </div>
      </div>

      {/* 2. Main Title Row with Counter & Top-Right New Map Button */}
      <div className="mm-header-main">
        <div>
          <div className="mm-badge">
            <Sparkles size={11} />
            <span>Trading Notebook</span>
          </div>
          <h1 className="mm-title">Mind Maps</h1>
          <p className="mm-counter-sub">
            {mindMaps.length} {mindMaps.length === 1 ? "Map" : "Maps"} · {pinnedCount} Pinned
          </p>
        </div>

        <button
          type="button"
          className="btn btn-primary"
          onClick={onCreateNewMap}
          style={{ gap: 8, padding: "10px 20px" }}
        >
          <Plus size={16} />
          <span>New Map</span>
        </button>
      </div>

      {/* 3. Large Content Panel */}
      <div className="mm-main-panel">
        {mindMaps.length === 0 ? (
          /* Empty State exactly matching Screenshot 1 */
          <div className="mm-empty-state">
            <div className="mm-empty-brain-icon">
              <Brain size={38} strokeWidth={1.8} />
            </div>

            <h2 className="mm-empty-title">No mind maps yet — create your first one</h2>
            <p className="mm-empty-desc">
              Map out higher-timeframe order flow, multi-timeframe liquidity pathways, and
              confluence execution models with interactive visual trees.
            </p>

            <button
              type="button"
              className="btn btn-primary"
              onClick={onCreateNewMap}
              style={{ gap: 8, padding: "12px 24px" }}
            >
              <Plus size={16} />
              <span>New Map</span>
            </button>
          </div>
        ) : (
          /* Mind Maps Grid */
          <div className="mm-cards-grid">
            {sortedMaps.map((map) => (
              <div
                key={map.id}
                className="mm-map-card"
                onClick={() => onOpenMap(map.id)}
                style={{
                  borderTop: `3px solid ${map.color || "var(--flame-1)"}`,
                }}
              >
                <div>
                  <div className="mm-map-card-head">
                    <h3 className="mm-map-card-title">{map.title || "Untitled Mind Map"}</h3>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        onTogglePin(map.id);
                      }}
                      title={map.pinned ? "Unpin map" : "Pin map"}
                      style={{
                        padding: 4,
                        color: map.pinned ? "var(--flame-1)" : "var(--text-3)",
                      }}
                    >
                      <Pin size={15} style={{ fill: map.pinned ? "var(--flame-1)" : "none" }} />
                    </button>
                  </div>

                  <div className="mm-map-card-meta">
                    <GitBranch size={13} style={{ color: map.color || "var(--flame-1)" }} />
                    <span>{map.nodes?.length || 1} Topics</span>
                    <span>•</span>
                    <Clock size={12} />
                    <span>
                      {new Date(map.updatedAt).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                      })}
                    </span>
                  </div>
                </div>

                <div className="mm-map-card-foot">
                  <span
                    className="chip"
                    style={{
                      fontSize: 11,
                      color: map.color || "var(--flame-1)",
                      borderColor: `${map.color || "var(--flame-1)"}40`,
                    }}
                  >
                    Open Canvas
                  </span>

                  <button
                    type="button"
                    className="icon-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (window.confirm("Delete this Mind Map permanently?")) {
                        onDeleteMap(map.id);
                      }
                    }}
                    title="Delete Mind Map"
                    style={{ color: "var(--loss)", padding: 4 }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

