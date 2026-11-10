import React, { useState, useRef, useEffect, useCallback, useMemo } from "react";
import {
  ArrowLeft,
  Pin,
  Trash2,
  Plus,
  StickyNote,
  Image as ImageIcon,
  Undo2,
  Redo2,
  Move,
  Maximize2,
  Minimize2,
  Download,
  Crosshair,
  ZoomIn,
  ZoomOut,
  Check,
  Smile,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Bold,
  Italic,
  Shapes,
  Sparkles,
} from "lucide-react";
import type { MindMap, MindMapNode, MindMapEdge, NodeShape, NodeFontSize, NodeTextAlign } from "./types";
import { toast } from "sonner";
import "./mindmap.css";

const DFX_PALETTE = [
  { label: "Flame", value: "#FF6A00" },
  { label: "Pink", value: "#FF0055" },
  { label: "Cyan", value: "#00C6FF" },
  { label: "Emerald", value: "#16A34A" },
  { label: "Purple", value: "#7F00FF" },
  { label: "Amber", value: "#F59E0B" },
  { label: "Slate", value: "#475569" },
];

const EMOJI_OPTIONS = ["📈", "📉", "🎯", "⚡", "💎", "🧠", "🛡️", "🚀", "💡", "⚠️", "✅", "❌", "📊", "🔥"];

interface MindMapEditorProps {
  initialMap: MindMap;
  onSave: (updatedMap: MindMap) => void;
  onDelete: (mapId: string) => void;
  onBack: () => void;
}

export function MindMapEditor({ initialMap, onSave, onDelete, onBack }: MindMapEditorProps) {
  // Map Metadata
  const [mapId] = useState(initialMap.id);
  const [title, setTitle] = useState(initialMap.title || "New Mind Map");
  const [mapColor, setMapColor] = useState(initialMap.color || "#FF6A00");
  const [isPinned, setIsPinned] = useState(Boolean(initialMap.pinned));
  const [saveStatus, setSaveStatus] = useState<"saved" | "saving">("saved");

  // Canvas State: Pan & Zoom
  const [zoom, setZoom] = useState(initialMap.zoom || 1);
  const [pan, setPan] = useState(initialMap.pan || { x: 200, y: 150 });
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isHandTool, setIsHandTool] = useState(false);

  // Nodes & Edges
  const [nodes, setNodes] = useState<MindMapNode[]>(initialMap.nodes || []);
  const [edges, setEdges] = useState<MindMapEdge[]>(initialMap.edges || []);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [editingNodeId, setEditingNodeId] = useState<string | null>(null);

  // Undo/Redo History Stack
  const [history, setHistory] = useState<Array<{ nodes: MindMapNode[]; edges: MindMapEdge[] }>>([]);
  const [future, setFuture] = useState<Array<{ nodes: MindMapNode[]; edges: MindMapEdge[] }>>([]);

  // UI Popovers
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showColorPicker, setShowColorPicker] = useState(false);

  // References
  const containerRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const isDraggingCanvasRef = useRef(false);
  const dragStartRef = useRef({ x: 0, y: 0 });
  const panStartRef = useRef({ x: 0, y: 0 });

  const isDraggingNodeRef = useRef(false);
  const draggingNodeIdRef = useRef<string | null>(null);
  const nodeDragStartRef = useRef({ x: 0, y: 0, initialNodeX: 0, initialNodeY: 0 });

  // Record history snapshot before mutating
  const pushHistory = useCallback(() => {
    setHistory((prev) => [...prev.slice(-30), { nodes: JSON.parse(JSON.stringify(nodes)), edges: JSON.parse(JSON.stringify(edges)) }]);
    setFuture([]);
    setSaveStatus("saving");
  }, [nodes, edges]);

  // Autosave when nodes/edges/metadata change
  useEffect(() => {
    const timer = setTimeout(() => {
      onSave({
        id: mapId,
        title: title.trim() || "Untitled Mind Map",
        color: mapColor,
        pinned: isPinned,
        createdAt: initialMap.createdAt,
        updatedAt: new Date().toISOString(),
        nodes,
        edges,
        zoom,
        pan,
      });
      setSaveStatus("saved");
    }, 600);
    return () => clearTimeout(timer);
  }, [nodes, edges, title, mapColor, isPinned, zoom, pan, mapId, initialMap.createdAt, onSave]);

  // Selected Node reference
  const selectedNode = useMemo(() => {
    return nodes.find((n) => n.id === selectedNodeId) || null;
  }, [nodes, selectedNodeId]);

  // Undo Action
  const handleUndo = useCallback(() => {
    if (history.length === 0) return;
    const previous = history[history.length - 1]!;
    setFuture((prev) => [{ nodes: JSON.parse(JSON.stringify(nodes)), edges: JSON.parse(JSON.stringify(edges)) }, ...prev]);
    setHistory((prev) => prev.slice(0, prev.length - 1));
    setNodes(previous.nodes);
    setEdges(previous.edges);
    toast.info("Undo");
  }, [history, nodes, edges]);

  // Redo Action
  const handleRedo = useCallback(() => {
    if (future.length === 0) return;
    const next = future[0]!;
    setHistory((prev) => [...prev, { nodes: JSON.parse(JSON.stringify(nodes)), edges: JSON.parse(JSON.stringify(edges)) }]);
    setFuture((prev) => prev.slice(1));
    setNodes(next.nodes);
    setEdges(next.edges);
    toast.info("Redo");
  }, [future, nodes, edges]);

  // Keyboard Shortcuts: Delete, Undo, Redo
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (editingNodeId) return; // Typing inside node
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        if (e.shiftKey) {
          e.preventDefault();
          handleRedo();
        } else {
          e.preventDefault();
          handleUndo();
        }
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        handleRedo();
      } else if ((e.key === "Delete" || e.key === "Backspace") && selectedNodeId) {
        // Prevent deleting root node if only 1 node remains
        if (selectedNode?.type === "topic" && nodes.length === 1) {
          toast.error("Cannot delete root topic");
          return;
        }
        e.preventDefault();
        handleDeleteNode(selectedNodeId);
      } else if (e.key === "Escape") {
        setSelectedNodeId(null);
        setEditingNodeId(null);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [editingNodeId, selectedNodeId, selectedNode, nodes.length, handleUndo, handleRedo]);

  // Add Child Topic to selected node or root
  const handleAddTopic = () => {
    pushHistory();
    const parent = selectedNode || nodes[0] || null;
    const newId = `node_${Date.now()}`;
    const parentX = parent ? parent.x : 400;
    const parentY = parent ? parent.y : 300;

    // Position horizontally next to parent or stacked
    const siblingCount = parent ? edges.filter((e) => e.from === parent.id).length : 0;
    const offsetX = parent ? (parent.type === "topic" ? 220 : 180) : 0;
    const offsetY = siblingCount * 70 - 70;

    const newNode: MindMapNode = {
      id: newId,
      type: "subtopic",
      text: "New Topic",
      x: parentX + offsetX,
      y: parentY + offsetY,
      color: parent?.color || mapColor,
      shape: "rounded",
      fontSize: "md",
      textAlign: "center",
      parentId: parent ? parent.id : null,
    };

    const newNodes = [...nodes, newNode];
    let newEdges = [...edges];

    if (parent) {
      newEdges.push({
        id: `edge_${Date.now()}`,
        from: parent.id,
        to: newId,
        color: parent.color || mapColor,
      });
    }

    setNodes(newNodes);
    setEdges(newEdges);
    setSelectedNodeId(newId);
    setEditingNodeId(newId);
    toast.success("Topic added");
  };

  // Add Note node
  const handleAddNote = () => {
    pushHistory();
    const newId = `note_${Date.now()}`;
    const centerX = -pan.x + 350;
    const centerY = -pan.y + 250;

    const newNoteNode: MindMapNode = {
      id: newId,
      type: "note",
      text: "Trading Rule: Wait for 15M candle close before entry trigger.",
      x: centerX,
      y: centerY,
      color: "#F59E0B",
      shape: "rectangle",
      fontSize: "sm",
      textAlign: "left",
    };

    setNodes((prev) => [...prev, newNoteNode]);
    setSelectedNodeId(newId);
    setEditingNodeId(newId);
    toast.success("Note added");
  };

  // Add Image node
  const handleAddImage = () => {
    const url = window.prompt("Enter screenshot or chart image URL:");
    if (!url?.trim()) return;

    pushHistory();
    const newId = `img_${Date.now()}`;
    const centerX = -pan.x + 350;
    const centerY = -pan.y + 250;

    const newImageNode: MindMapNode = {
      id: newId,
      type: "image",
      text: "Setup Chart Reference",
      imageUrl: url.trim(),
      x: centerX,
      y: centerY,
      color: mapColor,
      shape: "rounded",
    };

    setNodes((prev) => [...prev, newImageNode]);
    setSelectedNodeId(newId);
    toast.success("Image added to canvas");
  };

  // Delete node and its orphan edges
  const handleDeleteNode = (id: string) => {
    pushHistory();
    setNodes((prev) => prev.filter((n) => n.id !== id));
    setEdges((prev) => prev.filter((e) => e.from !== id && e.to !== id));
    if (selectedNodeId === id) setSelectedNodeId(null);
    if (editingNodeId === id) setEditingNodeId(null);
    toast.success("Node deleted");
  };

  // Update selected node property
  const updateSelectedNode = (updates: Partial<MindMapNode>) => {
    if (!selectedNodeId) return;
    pushHistory();
    setNodes((prev) =>
      prev.map((n) => {
        if (n.id === selectedNodeId) {
          return { ...n, ...updates };
        }
        return n;
      }),
    );
  };

  // Auto Layout algorithm: Arranges nodes in a balanced tree
  const handleAutoLayout = () => {
    if (nodes.length <= 1) return;
    pushHistory();

    const root = nodes.find((n) => n.type === "topic") || nodes[0]!;
    const childrenMap = new Map<string, MindMapNode[]>();

    edges.forEach((e) => {
      const target = nodes.find((n) => n.id === e.to);
      if (target) {
        const list = childrenMap.get(e.from) || [];
        list.push(target);
        childrenMap.set(e.from, list);
      }
    });

    const rootX = 400;
    const rootY = 320;
    const updated = new Map<string, { x: number; y: number }>();
    updated.set(root.id, { x: rootX, y: rootY });

    const layoutSubtree = (parentId: string, startX: number, startY: number) => {
      const children = childrenMap.get(parentId) || [];
      if (children.length === 0) return;
      const totalHeight = (children.length - 1) * 85;
      children.forEach((child, idx) => {
        const childX = startX + 240;
        const childY = startY - totalHeight / 2 + idx * 85;
        updated.set(child.id, { x: childX, y: childY });
        layoutSubtree(child.id, childX, childY);
      });
    };

    layoutSubtree(root.id, rootX, rootY);

    setNodes((prev) =>
      prev.map((n) => {
        const pos = updated.get(n.id);
        if (pos) {
          return { ...n, x: pos.x, y: pos.y };
        }
        return n;
      }),
    );

    handleCenterCanvas();
    toast.success("Canvas layout organized");
  };

  // Center Canvas
  const handleCenterCanvas = () => {
    if (!viewportRef.current || nodes.length === 0) return;
    const rect = viewportRef.current.getBoundingClientRect();
    const root = nodes.find((n) => n.type === "topic") || nodes[0]!;
    setZoom(1);
    setPan({
      x: rect.width / 2 - root.x - 70,
      y: rect.height / 2 - root.y - 25,
    });
  };

  // Export as JSON backup or copy
  const handleExport = () => {
    const payload = {
      title,
      color: mapColor,
      pinned: isPinned,
      nodes,
      edges,
      exportedAt: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${title.toLowerCase().replace(/[^a-z0-9]/g, "-")}-mindmap.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Mind Map exported to JSON file");
  };

  // Canvas Mouse Down: Pan canvas or deselect
  const handleCanvasMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    if (isHandTool || e.target === viewportRef.current || (e.target as HTMLElement).tagName === "svg") {
      isDraggingCanvasRef.current = true;
      dragStartRef.current = { x: e.clientX, y: e.clientY };
      panStartRef.current = { ...pan };
      setSelectedNodeId(null);
      setEditingNodeId(null);
      setShowEmojiPicker(false);
      setShowColorPicker(false);
    }
  };

  // Global Mouse Move for Pan & Node Dragging
  const handleMouseMove = (e: React.MouseEvent) => {
    if (isDraggingCanvasRef.current) {
      const dx = e.clientX - dragStartRef.current.x;
      const dy = e.clientY - dragStartRef.current.y;
      setPan({
        x: panStartRef.current.x + dx,
        y: panStartRef.current.y + dy,
      });
    } else if (isDraggingNodeRef.current && draggingNodeIdRef.current) {
      const dx = (e.clientX - nodeDragStartRef.current.x) / zoom;
      const dy = (e.clientY - nodeDragStartRef.current.y) / zoom;
      const targetId = draggingNodeIdRef.current;

      setNodes((prev) =>
        prev.map((n) => {
          if (n.id === targetId) {
            return {
              ...n,
              x: Math.round(nodeDragStartRef.current.initialNodeX + dx),
              y: Math.round(nodeDragStartRef.current.initialNodeY + dy),
            };
          }
          return n;
        }),
      );
    }
  };

  // Global Mouse Up: stop dragging
  const handleMouseUp = () => {
    if (isDraggingCanvasRef.current) {
      isDraggingCanvasRef.current = false;
    }
    if (isDraggingNodeRef.current) {
      isDraggingNodeRef.current = false;
      draggingNodeIdRef.current = null;
    }
  };

  // Node Mouse Down: Select and start node drag
  const handleNodeMouseDown = (e: React.MouseEvent, node: MindMapNode) => {
    e.stopPropagation();
    if (isHandTool) return;
    setSelectedNodeId(node.id);
    isDraggingNodeRef.current = true;
    draggingNodeIdRef.current = node.id;
    nodeDragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      initialNodeX: node.x,
      initialNodeY: node.y,
    };
  };

  // Mouse Wheel Zoom
  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const zoomFactor = e.deltaY < 0 ? 1.08 : 0.92;
    setZoom((prev) => Math.min(Math.max(prev * zoomFactor, 0.4), 2.2));
  };

  // Generate smooth cubic Bézier SVG path between two nodes
  const renderEdge = (edge: MindMapEdge) => {
    const fromNode = nodes.find((n) => n.id === edge.from);
    const toNode = nodes.find((n) => n.id === edge.to);
    if (!fromNode || !toNode) return null;

    const fromWidth = fromNode.width || (fromNode.type === "topic" ? 180 : 130);
    const toWidth = toNode.width || (toNode.type === "topic" ? 180 : 130);
    const fromHeight = 44;
    const toHeight = 44;

    // Anchor points: Right edge of parent to Left edge of child, or based on relative position
    const isRightOfParent = toNode.x > fromNode.x;
    const x1 = isRightOfParent ? fromNode.x + fromWidth : fromNode.x;
    const y1 = fromNode.y + fromHeight / 2;
    const x2 = isRightOfParent ? toNode.x : toNode.x + toWidth;
    const y2 = toNode.y + toHeight / 2;

    const dx = Math.abs(x2 - x1) * 0.5;
    const pathD = `M ${x1} ${y1} C ${x1 + (isRightOfParent ? dx : -dx)} ${y1}, ${x2 - (isRightOfParent ? dx : -dx)} ${y2}, ${x2} ${y2}`;
    const isSelected = selectedNodeId === edge.from || selectedNodeId === edge.to;

    return (
      <path
        key={edge.id}
        d={pathD}
        className={`mm-edge-path ${isSelected ? "highlighted" : ""}`}
        style={{
          stroke: isSelected ? "var(--hover-primary)" : edge.color || fromNode.color || "var(--flame-1)",
        }}
      />
    );
  };

  return (
    <div
      ref={containerRef}
      className={`mm-editor-container ${isFullscreen ? "is-fullscreen" : ""}`}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
    >
      {/* =========================================================================
          1. EDITOR HEADER BAR (Exact Screenshot 2 Match)
         ========================================================================= */}
      <div className="mm-editor-header">
        <div className="mm-editor-title-wrap">
          <button
            type="button"
            className="btn btn-ghost btn-xs"
            onClick={onBack}
            style={{ gap: 6 }}
          >
            <ArrowLeft size={14} />
            <span>Back</span>
          </button>

          <input
            type="text"
            className="mm-editor-title-input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Untitled Mind Map"
          />

          <span className="faint" style={{ fontSize: 11, display: "flex", alignItems: "center", gap: 4 }}>
            {saveStatus === "saved" ? (
              <>
                <Check size={12} style={{ color: "var(--win)" }} /> Saved
              </>
            ) : (
              "Saving…"
            )}
          </span>
        </div>

        {/* Color Palette, Pin & Delete Actions */}
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div className="mm-color-swatches">
            {DFX_PALETTE.map((c) => (
              <div
                key={c.value}
                className={`mm-swatch-dot ${mapColor === c.value ? "active" : ""}`}
                style={{ background: c.value }}
                onClick={() => setMapColor(c.value)}
                title={c.label}
              />
            ))}
          </div>

          <button
            type="button"
            className={`icon-btn ${isPinned ? "active" : ""}`}
            onClick={() => {
              setIsPinned(!isPinned);
              toast.success(isPinned ? "Unpinned map" : "Pinned map");
            }}
            title={isPinned ? "Unpin map" : "Pin map"}
            style={{
              color: isPinned ? "var(--flame-1)" : "var(--text-2)",
              background: isPinned ? "rgba(255, 106, 0, 0.14)" : "transparent",
            }}
          >
            <Pin size={15} style={{ fill: isPinned ? "var(--flame-1)" : "none" }} />
          </button>

          <button
            type="button"
            className="icon-btn"
            onClick={() => {
              if (window.confirm("Delete this entire Mind Map?")) {
                onDelete(mapId);
              }
            }}
            title="Delete map"
            style={{ color: "var(--loss)" }}
          >
            <Trash2 size={15} />
          </button>
        </div>
      </div>

      {/* =========================================================================
          2. FLOATING CANVAS TOOLBAR (Exact Screenshot 2 Match)
         ========================================================================= */}
      <div className="mm-floating-toolbar">
        <button
          type="button"
          className="mm-toolbar-btn"
          onClick={handleAddTopic}
          title="Add Child Topic Node (+)"
        >
          <Plus size={14} style={{ color: "var(--flame-1)" }} />
          <span>Add Topic</span>
        </button>

        <button
          type="button"
          className="mm-toolbar-btn"
          onClick={handleAddNote}
          title="Add Sticky Note"
        >
          <StickyNote size={14} style={{ color: "var(--warning)" }} />
          <span>Add Note</span>
        </button>

        <button
          type="button"
          className="mm-toolbar-btn"
          onClick={handleAddImage}
          title="Insert Chart Screenshot"
        >
          <ImageIcon size={14} style={{ color: "var(--tech-2)" }} />
          <span>Add Image</span>
        </button>

        <div className="mm-toolbar-sep" />

        <button
          type="button"
          className="mm-toolbar-btn"
          onClick={handleUndo}
          disabled={history.length === 0}
          style={{ opacity: history.length === 0 ? 0.45 : 1 }}
          title="Undo (Ctrl+Z)"
        >
          <Undo2 size={14} />
        </button>

        <button
          type="button"
          className="mm-toolbar-btn"
          onClick={handleRedo}
          disabled={future.length === 0}
          style={{ opacity: future.length === 0 ? 0.45 : 1 }}
          title="Redo (Ctrl+Y)"
        >
          <Redo2 size={14} />
        </button>

        <div className="mm-toolbar-sep" />

        <button
          type="button"
          className={`mm-toolbar-btn ${isHandTool ? "active" : ""}`}
          onClick={() => setIsHandTool(!isHandTool)}
          title="Pan / Move Tool"
        >
          <Move size={14} />
        </button>

        <button
          type="button"
          className="mm-toolbar-btn"
          onClick={handleAutoLayout}
          title="Auto Organize Tree Layout"
        >
          <Sparkles size={14} style={{ color: "var(--flame-1)" }} />
          <span>Layout</span>
        </button>

        <button
          type="button"
          className="mm-toolbar-btn"
          onClick={handleCenterCanvas}
          title="Center Canvas"
        >
          <Crosshair size={14} />
        </button>

        <button
          type="button"
          className="mm-toolbar-btn"
          onClick={() => setIsFullscreen(!isFullscreen)}
          title={isFullscreen ? "Exit Fullscreen" : "Fullscreen Canvas"}
        >
          {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
        </button>

        <button
          type="button"
          className="mm-toolbar-btn"
          onClick={handleExport}
          title="Export JSON / Image"
        >
          <Download size={14} />
          <span>Export</span>
        </button>
      </div>

      {/* =========================================================================
          3. DOTTED CANVAS WORKSPACE WITH INTERACTIVE NODES & CONNECTIONS
         ========================================================================= */}
      <div
        ref={viewportRef}
        className={`mm-canvas-viewport ${isDraggingCanvasRef.current ? "is-dragging-canvas" : ""}`}
        onMouseDown={handleCanvasMouseDown}
        onWheel={handleWheel}
      >
        <div
          className="mm-canvas-plane"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          }}
        >
          {/* SVG Connection Lines */}
          <svg className="mm-svg-layer">
            {edges.map((edge) => renderEdge(edge))}
          </svg>

          {/* Canvas Nodes */}
          {nodes.map((node) => {
            const isSelected = selectedNodeId === node.id;
            const isEditing = editingNodeId === node.id;
            const isRoot = node.type === "topic";
            const shape = node.shape || "rounded";

            return (
              <div
                key={node.id}
                className={`mm-node node-${node.type} ${isSelected ? "is-selected" : ""}`}
                style={{
                  transform: `translate(${node.x}px, ${node.y}px)`,
                }}
                onMouseDown={(e) => handleNodeMouseDown(e, node)}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  setEditingNodeId(node.id);
                }}
              >
                {/* Node Box */}
                <div
                  className={`mm-node-body shape-${shape}`}
                  style={{
                    backgroundColor: node.color ? `${node.color}14` : undefined,
                    borderColor: node.color || "var(--border)",
                    fontSize:
                      node.fontSize === "xl"
                        ? "17px"
                        : node.fontSize === "lg"
                          ? "15px"
                          : node.fontSize === "sm"
                            ? "12px"
                            : "13.5px",
                    fontWeight: node.bold || isRoot ? 700 : 500,
                    fontStyle: node.italic ? "italic" : "normal",
                    textAlign: node.textAlign || "center",
                  }}
                >
                  {node.emoji && <span style={{ fontSize: 16 }}>{node.emoji}</span>}

                  {node.type === "image" && node.imageUrl && (
                    <img
                      src={node.imageUrl}
                      alt={node.text}
                      style={{
                        maxWidth: 160,
                        maxHeight: 100,
                        borderRadius: 6,
                        objectFit: "cover",
                        marginBottom: 4,
                      }}
                    />
                  )}

                  {isEditing ? (
                    <input
                      type="text"
                      autoFocus
                      defaultValue={node.text}
                      onBlur={(e) => {
                        updateSelectedNode({ text: e.target.value.trim() || "Topic" });
                        setEditingNodeId(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          updateSelectedNode({ text: e.currentTarget.value.trim() || "Topic" });
                          setEditingNodeId(null);
                        }
                      }}
                      style={{
                        background: "transparent",
                        border: "none",
                        outline: "none",
                        color: "inherit",
                        font: "inherit",
                        width: "100%",
                        minWidth: 90,
                        textAlign: "inherit",
                      }}
                    />
                  ) : (
                    <span>{node.text}</span>
                  )}
                </div>

                {/* Quick Add Child Topic (+) Button */}
                {isSelected && (
                  <button
                    type="button"
                    className="mm-add-child-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleAddTopic();
                    }}
                    title="Add child topic (+)"
                  >
                    <Plus size={13} strokeWidth={2.5} />
                  </button>
                )}

                {/* 4 Corner Resize Handles */}
                {isSelected && (
                  <>
                    <div className="mm-resize-handle mm-resize-tl" />
                    <div className="mm-resize-handle mm-resize-tr" />
                    <div className="mm-resize-handle mm-resize-bl" />
                    <div className="mm-resize-handle mm-resize-br" />
                  </>
                )}

                {/* =========================================================================
                    4. FLOATING NODE FORMATTING TOOLBAR (Exact Screenshot 2 Match)
                   ========================================================================= */}
                {isSelected && (
                  <div
                    className="mm-node-toolbar"
                    onMouseDown={(e) => e.stopPropagation()}
                  >
                    {/* Color Swatch Button */}
                    <div style={{ position: "relative" }}>
                      <button
                        type="button"
                        className="mm-node-toolbar-btn"
                        onClick={() => setShowColorPicker(!showColorPicker)}
                        title="Node color"
                      >
                        <div
                          style={{
                            width: 13,
                            height: 13,
                            borderRadius: "50%",
                            background: node.color || mapColor,
                            border: "1px solid rgba(255,255,255,0.4)",
                          }}
                        />
                      </button>

                      {showColorPicker && (
                        <div
                          style={{
                            position: "absolute",
                            bottom: "calc(100% + 6px)",
                            left: 0,
                            background: "var(--bg-950)",
                            border: "1px solid var(--border)",
                            borderRadius: 8,
                            padding: 6,
                            display: "flex",
                            gap: 5,
                            boxShadow: "0 6px 20px rgba(0,0,0,0.5)",
                            zIndex: 40,
                          }}
                        >
                          {DFX_PALETTE.map((c) => (
                            <div
                              key={c.value}
                              className="mm-swatch-dot"
                              style={{ background: c.value, width: 15, height: 15 }}
                              onClick={() => {
                                updateSelectedNode({ color: c.value });
                                setShowColorPicker(false);
                              }}
                            />
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Font Size Selector */}
                    <button
                      type="button"
                      className="mm-node-toolbar-btn"
                      onClick={() => {
                        const sizes: NodeFontSize[] = ["sm", "md", "lg", "xl"];
                        const nextIdx = ((sizes.indexOf(node.fontSize || "md") + 1) % sizes.length);
                        updateSelectedNode({ fontSize: sizes[nextIdx] ?? "md" });
                      }}
                      title="Font Size"
                    >
                      <span style={{ fontSize: 11 }}>{(node.fontSize || "md").toUpperCase()}</span>
                    </button>

                    {/* Shape Selector */}
                    <button
                      type="button"
                      className="mm-node-toolbar-btn"
                      onClick={() => {
                        const shapes: NodeShape[] = ["rounded", "rectangle", "pill", "diamond"];
                        const nextIdx = ((shapes.indexOf(node.shape || "rounded") + 1) % shapes.length);
                        updateSelectedNode({ shape: shapes[nextIdx] ?? "rounded" });
                      }}
                      title="Node Shape"
                    >
                      <Shapes size={13} />
                    </button>

                    {/* Text Alignment */}
                    <button
                      type="button"
                      className="mm-node-toolbar-btn"
                      onClick={() => {
                        const aligns: NodeTextAlign[] = ["left", "center", "right"];
                        const nextIdx = ((aligns.indexOf(node.textAlign || "center") + 1) % aligns.length);
                        updateSelectedNode({ textAlign: aligns[nextIdx] ?? "center" });
                      }}
                      title="Align text"
                    >
                      {node.textAlign === "left" ? (
                        <AlignLeft size={13} />
                      ) : node.textAlign === "right" ? (
                        <AlignRight size={13} />
                      ) : (
                        <AlignCenter size={13} />
                      )}
                    </button>

                    {/* Bold & Italic */}
                    <button
                      type="button"
                      className={`mm-node-toolbar-btn ${node.bold ? "active" : ""}`}
                      onClick={() => updateSelectedNode({ bold: !node.bold })}
                      title="Bold"
                    >
                      <Bold size={13} />
                    </button>

                    <button
                      type="button"
                      className={`mm-node-toolbar-btn ${node.italic ? "active" : ""}`}
                      onClick={() => updateSelectedNode({ italic: !node.italic })}
                      title="Italic"
                    >
                      <Italic size={13} />
                    </button>

                    {/* Emoji Selector */}
                    <div style={{ position: "relative" }}>
                      <button
                        type="button"
                        className="mm-node-toolbar-btn"
                        onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                        title="Add Emoji"
                      >
                        <Smile size={13} />
                      </button>

                      {showEmojiPicker && (
                        <div
                          style={{
                            position: "absolute",
                            bottom: "calc(100% + 6px)",
                            left: -40,
                            background: "var(--bg-950)",
                            border: "1px solid var(--border)",
                            borderRadius: 10,
                            padding: 8,
                            display: "grid",
                            gridTemplateColumns: "repeat(7, 1fr)",
                            gap: 4,
                            boxShadow: "0 8px 24px rgba(0,0,0,0.5)",
                            zIndex: 40,
                          }}
                        >
                          {EMOJI_OPTIONS.map((em) => (
                            <button
                              key={em}
                              type="button"
                              onClick={() => {
                                updateSelectedNode({ emoji: em });
                                setShowEmojiPicker(false);
                              }}
                              style={{
                                background: "transparent",
                                border: "none",
                                fontSize: 16,
                                cursor: "pointer",
                                padding: 2,
                              }}
                            >
                              {em}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="mm-toolbar-sep" style={{ height: 14 }} />

                    {/* Add Child Node */}
                    <button
                      type="button"
                      className="mm-node-toolbar-btn"
                      onClick={handleAddTopic}
                      title="Add child topic"
                    >
                      <Plus size={13} style={{ color: "var(--flame-1)" }} />
                    </button>

                    {/* Delete Node */}
                    <button
                      type="button"
                      className="mm-node-toolbar-btn"
                      onClick={() => handleDeleteNode(node.id)}
                      title="Delete Node"
                      style={{ color: "var(--loss)" }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* =========================================================================
          5. CANVAS CONTROLS (Zoom Bottom-Left & Interactive Minimap Bottom-Right)
         ========================================================================= */}
      <div className="mm-canvas-controls-left">
        <button
          type="button"
          className="icon-btn"
          onClick={() => setZoom((prev) => Math.max(prev - 0.1, 0.4))}
          title="Zoom out"
          style={{ padding: 4 }}
        >
          <ZoomOut size={14} />
        </button>

        <span
          className="mm-zoom-label"
          onClick={() => setZoom(1)}
          title="Reset Zoom to 100%"
        >
          {Math.round(zoom * 100)}%
        </span>

        <button
          type="button"
          className="icon-btn"
          onClick={() => setZoom((prev) => Math.min(prev + 0.1, 2.2))}
          title="Zoom in"
          style={{ padding: 4 }}
        >
          <ZoomIn size={14} />
        </button>
      </div>

      {/* Interactive Minimap */}
      <div className="mm-minimap">
        <div style={{ position: "relative", width: "100%", height: "100%" }}>
          {/* Scaled node dots */}
          {nodes.map((n) => {
            const mx = (n.x / 1400) * 150 + 10;
            const my = (n.y / 1000) * 90 + 10;
            return (
              <div
                key={n.id}
                className={`mm-minimap-dot ${n.type === "topic" ? "is-root" : ""}`}
                style={{
                  left: Math.max(Math.min(mx, 160), 4),
                  top: Math.max(Math.min(my, 100), 4),
                  backgroundColor: n.color || mapColor,
                }}
              />
            );
          })}

          {/* Viewport indicator box */}
          <div
            className="mm-minimap-viewport"
            style={{
              left: Math.max(Math.min((-pan.x / 1400) * 150 + 10, 120), 4),
              top: Math.max(Math.min((-pan.y / 1000) * 90 + 10, 70), 4),
              width: Math.max(60 / zoom, 25),
              height: Math.max(40 / zoom, 20),
            }}
          />
        </div>
      </div>
    </div>
  );
}

