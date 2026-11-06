import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo, useRef, useEffect } from "react";
import {
  BookOpen,
  Plus,
  Trash2,
  Pin,
  Search,
  ArrowLeft,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  List,
  ListOrdered,
  Quote,
  Code,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Heading1,
  Heading2,
  Heading3,
  GitBranch,
  Sparkles,
  Check,
  Calendar,
  Layers,
} from "lucide-react";
import { DashShell } from "@/components/dfx/DashShell";
import { ProGate } from "@/components/dfx/ProGate";
import { useRemove, useRows, useSave } from "@/lib/data";
import type { Note } from "@/lib/trading";
import { toast } from "sonner";
import { MindMapOverview } from "@/components/dfx/mindmap/MindMapOverview";
import { MindMapEditor } from "@/components/dfx/mindmap/MindMapEditor";
import type { MindMap } from "@/components/dfx/mindmap/types";

export const Route = createFileRoute("/_authenticated/notebook")({
  head: () => ({
    meta: [
      { title: "Trader Notebook & Workspaces — DFX" },
      { name: "description", content: "Trading playbook, confluence rules, and visual mind maps." },
    ],
  }),
  component: NotebookWorkspacePage,
});

const NOTE_COLORS = [
  { label: "Flame", value: "#FF7A18" },
  { label: "Cyan", value: "#00C6FF" },
  { label: "Emerald", value: "#10B981" },
  { label: "Purple", value: "#7F00FF" },
  { label: "Amber", value: "#F59E0B" },
  { label: "Rose", value: "#EC4899" },
];

const CATEGORIES = ["All", "Rules", "Checklist", "Lessons", "Strategy", "Ideas"];

interface NoteMeta {
  color?: string;
  pinned?: boolean;
}

function parseNoteContent(rawContent: string | null | undefined): {
  meta: NoteMeta;
  html: string;
  text: string;
} {
  if (!rawContent) return { meta: {}, html: "", text: "" };
  let meta: NoteMeta = {};
  let body = rawContent;

  const match = rawContent.match(/^<!--dfx-note:(.*?)-->/);
  if (match && match[1]) {
    try {
      meta = JSON.parse(match[1]);
      body = rawContent.slice(match[0].length);
    } catch {
      // keep fallback
    }
  }

  // Strip HTML for clean text previews
  const temp = document.createElement("div");
  temp.innerHTML = body;
  const text = temp.textContent || temp.innerText || "";

  return { meta, html: body, text: text.trim() };
}

function serializeNoteContent(meta: NoteMeta, html: string): string {
  const metaComment = `<!--dfx-note:${JSON.stringify(meta)}-->`;
  return `${metaComment}${html}`;
}

function NotebookWorkspacePage() {
  const { data: allNotes = [] } = useRows("notes");
  const saveNote = useSave("notes");
  const removeNote = useRemove("notes");

  // Filter out checklist items if stored in notes
  const notes = useMemo(() => {
    return allNotes.filter((n) => n.category !== "Checklist" && n.category !== "MindMap");
  }, [allNotes]);

  // View state: workspaces | notebook | mindmaps
  const [viewMode, setViewMode] = useState<"workspaces" | "notebook" | "mindmaps">("workspaces");

  // Selected note state
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");

  // Editor states
  const [editorTitle, setEditorTitle] = useState("");
  const [editorCategory, setEditorCategory] = useState("Rules");
  const [editorColor, setEditorColor] = useState("#FF7A18");
  const [editorPinned, setEditorPinned] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"saved" | "saving" | "unsaved">("saved");

  const editorRef = useRef<HTMLDivElement>(null);
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Mind Maps collection state (persisted to localStorage)
  const [mindMaps, setMindMaps] = useState<MindMap[]>(() => {
    const saved = localStorage.getItem("dfx-mind-maps-collection");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        return [];
      }
    }
    return [];
  });
  const [activeMindMapId, setActiveMindMapId] = useState<string | null>(null);

  const saveMindMapsCollection = (maps: MindMap[]) => {
    setMindMaps(maps);
    localStorage.setItem("dfx-mind-maps-collection", JSON.stringify(maps));
  };

  const handleCreateNewMindMap = () => {
    const newMapId = `mm_${Date.now()}`;
    const rootNodeId = `node_${Date.now()}`;
    const newMap: MindMap = {
      id: newMapId,
      title: "New Mind Map",
      color: "#FF6A00",
      pinned: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      nodes: [
        {
          id: rootNodeId,
          type: "topic",
          text: "Main Topic",
          x: 400,
          y: 280,
          color: "#FF6A00",
          shape: "rounded",
          fontSize: "lg",
          textAlign: "center",
        },
      ],
      edges: [],
      pan: { x: 100, y: 100 },
      zoom: 1,
    };

    const updated = [newMap, ...mindMaps];
    saveMindMapsCollection(updated);
    setActiveMindMapId(newMapId);
    toast.success("New Mind Map created");
  };

  const handleSaveMindMap = (updated: MindMap) => {
    const updatedList = mindMaps.map((m) => (m.id === updated.id ? updated : m));
    saveMindMapsCollection(updatedList);
  };

  const handleDeleteMindMap = (id: string) => {
    const updatedList = mindMaps.filter((m) => m.id !== id);
    saveMindMapsCollection(updatedList);
    if (activeMindMapId === id) {
      setActiveMindMapId(null);
    }
    toast.success("Mind Map deleted");
  };

  const handleTogglePinMindMap = (id: string) => {
    const updatedList = mindMaps.map((m) =>
      m.id === id ? { ...m, pinned: !m.pinned, updatedAt: new Date().toISOString() } : m,
    );
    saveMindMapsCollection(updatedList);
    const target = updatedList.find((m) => m.id === id);
    toast.success(target?.pinned ? "Mind Map pinned" : "Mind Map unpinned");
  };

  // Find currently active note
  const currentNote = useMemo(() => {
    return notes.find((n) => n.id === selectedNoteId) ?? null;
  }, [notes, selectedNoteId]);

  // When selected note changes, load its content into editor
  useEffect(() => {
    if (currentNote) {
      const { meta, html } = parseNoteContent(currentNote.content);
      setEditorTitle(currentNote.title || "");
      setEditorCategory(currentNote.category || "Rules");
      setEditorColor(meta.color || "#FF7A18");
      setEditorPinned(Boolean(meta.pinned));
      if (editorRef.current) {
        editorRef.current.innerHTML = html;
      }
      setSaveStatus("saved");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentNote?.id]);

  // Filtered & sorted notes
  const filteredNotes = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return notes
      .filter((n) => {
        if (selectedCategory !== "All" && n.category !== selectedCategory) return false;
        if (!q) return true;
        const { text } = parseNoteContent(n.content);
        return n.title.toLowerCase().includes(q) || text.toLowerCase().includes(q);
      })
      .sort((a, b) => {
        const metaA = parseNoteContent(a.content).meta;
        const metaB = parseNoteContent(b.content).meta;
        if (metaA.pinned && !metaB.pinned) return -1;
        if (!metaA.pinned && metaB.pinned) return 1;
        return (b.updated_at || b.created_at || "").localeCompare(
          a.updated_at || a.created_at || "",
        );
      });
  }, [notes, searchQuery, selectedCategory]);

  // Execute rich text command
  const execCmd = (cmd: string, value: string | undefined = undefined) => {
    document.execCommand(cmd, false, value);
    if (editorRef.current) {
      editorRef.current.focus();
    }
    triggerAutoSave();
  };

  // Debounced auto-save
  const triggerAutoSave = () => {
    setSaveStatus("unsaved");
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = setTimeout(() => {
      handleSave();
    }, 1000);
  };

  // Persist current note changes
  const handleSave = async (explicitColor?: string, explicitPinned?: boolean) => {
    if (!currentNote && !editorTitle.trim()) return;

    setSaveStatus("saving");
    const htmlContent = editorRef.current ? editorRef.current.innerHTML : "";
    const meta: NoteMeta = {
      color: explicitColor ?? editorColor,
      pinned: explicitPinned ?? editorPinned,
    };
    const fullPayload = serializeNoteContent(meta, htmlContent);

    try {
      await saveNote.mutateAsync({
        id: currentNote?.id,
        title: editorTitle.trim() || "Untitled Note",
        category: editorCategory,
        content: fullPayload,
      });
      setSaveStatus("saved");
    } catch {
      setSaveStatus("unsaved");
    }
  };

  // Create new note
  const handleNewNote = async () => {
    try {
      const defaultMeta: NoteMeta = { color: "#FF7A18", pinned: false };
      const res = await saveNote.mutateAsync({
        title: "New Playbook Note",
        category: selectedCategory === "All" ? "Rules" : selectedCategory,
        content: serializeNoteContent(
          defaultMeta,
          "<p>Write your trading rules or analysis here...</p>",
        ),
      });
      if (
        res &&
        typeof res === "object" &&
        "id" in res &&
        typeof (res as { id: string }).id === "string"
      ) {
        setSelectedNoteId((res as { id: string }).id);
      }
      toast.success("New note created");
    } catch {
      toast.error("Failed to create note");
    }
  };

  // Delete note
  const handleDeleteNote = async (id: string) => {
    if (window.confirm("Are you sure you want to delete this note permanently?")) {
      await removeNote.mutateAsync(id);
      if (selectedNoteId === id) {
        setSelectedNoteId(null);
      }
    }
  };

  return (
    <DashShell
      title="Trader Notebook"
      subtitle="Rules, checklists, playbooks, and visual mind-mapping workspaces."
    >
      <ProGate featureName="Notebook">
      {/* =========================================================================
          VIEW 1: WORKSPACE SELECTION PAGE (Matches Reference Card Layout)
         ========================================================================= */}
      {viewMode === "workspaces" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div className="notebook-workspace-grid">
            {/* Card 1: Notebook Workspace */}
            <div
              className="workspace-card"
              onClick={() => {
                setViewMode("notebook");
                if (notes.length > 0 && !selectedNoteId) {
                  setSelectedNoteId(notes[0]!.id);
                }
              }}
            >
              <div>
                <div className="workspace-card-icon notebook-ic">
                  <BookOpen size={26} />
                </div>
                <h3>Notebook</h3>
                <p>
                  Structured note-taking workspace for trade execution rules, playbook setups,
                  psychological guidelines, and post-market reviews.
                </p>
              </div>

              <div className="workspace-card-foot">
                <span className="workspace-count-badge">
                  {notes.length} {notes.length === 1 ? "Note" : "Notes"}
                </span>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  style={{ gap: 6 }}
                  onClick={(e) => {
                    e.stopPropagation();
                    setViewMode("notebook");
                    if (notes.length > 0 && !selectedNoteId) {
                      setSelectedNoteId(notes[0]!.id);
                    }
                  }}
                >
                  <span>Open Notebook</span>
                  <BookOpen size={14} />
                </button>
              </div>
            </div>

            {/* Card 2: Mind Maps Workspace */}
            <div
              className="workspace-card"
              onClick={() => {
                setViewMode("mindmaps");
                setActiveMindMapId(null);
              }}
              style={{
                borderColor: "rgba(255, 106, 0, 0.28)",
              }}
            >
              <div>
                <div className="workspace-card-icon mindmap-ic">
                  <GitBranch size={26} />
                </div>
                <h3>Mind Maps</h3>
                <p>
                  Visual mind-mapping workspace for charting higher timeframe market structure,
                  multi-timeframe liquidity paths, and trade decision trees.
                </p>
              </div>

              <div className="workspace-card-foot">
                <span className="workspace-count-badge">
                  {mindMaps.length} {mindMaps.length === 1 ? "Mind Map" : "Mind Maps"}
                </span>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{
                    gap: 6,
                    color: "var(--hover-primary)",
                    borderColor: "var(--hover-primary-border)",
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    setViewMode("mindmaps");
                    setActiveMindMapId(null);
                  }}
                >
                  <span>Open Mind Maps</span>
                  <GitBranch size={14} />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          VIEW 2: NOTEBOOK EDITOR (Matches 2-Panel Rich-Text Reference)
         ========================================================================= */}
      {viewMode === "notebook" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {/* Top Navigation Row */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: 10,
            }}
          >
            <button
              type="button"
              className="btn btn-ghost btn-xs"
              onClick={() => setViewMode("workspaces")}
              style={{ gap: 6 }}
            >
              <ArrowLeft size={13} /> Back to Workspaces
            </button>

            <button
              type="button"
              className="btn btn-primary btn-xs"
              onClick={handleNewNote}
              style={{ gap: 6 }}
            >
              <Plus size={13} /> New Note
            </button>
          </div>

          {/* Two-Panel Layout */}
          <div className="notebook-two-panel">
            {/* LEFT PANEL: NOTES LIST */}
            <div className="notebook-sidebar-panel">
              <div className="notebook-sidebar-head">
                <div style={{ position: "relative" }}>
                  <Search
                    size={14}
                    style={{
                      position: "absolute",
                      left: 10,
                      top: "50%",
                      transform: "translateY(-50%)",
                      color: "var(--text-3)",
                      pointerEvents: "none",
                    }}
                  />
                  <input
                    type="text"
                    className="dfx-input"
                    placeholder="Search notes…"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    style={{ paddingLeft: 32, fontSize: 13, height: 34 }}
                  />
                </div>

                {/* Category Filter Pills */}
                <div style={{ display: "flex", gap: 4, overflowX: "auto", paddingBottom: 2 }}>
                  {CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      className={`pill ${selectedCategory === cat ? "active" : ""}`}
                      onClick={() => setSelectedCategory(cat)}
                      style={{ fontSize: 11, padding: "3px 9px", whiteSpace: "nowrap" }}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              {/* Scrollable Notes List */}
              <div className="notebook-notes-scroll">
                {filteredNotes.length === 0 ? (
                  <div className="empty-state" style={{ padding: "32px 14px" }}>
                    <BookOpen size={24} style={{ opacity: 0.4, marginBottom: 8 }} />
                    <p style={{ fontSize: 12.5 }} className="faint">
                      {notes.length === 0 ? "No notes yet. Click New Note!" : "No matching notes."}
                    </p>
                  </div>
                ) : (
                  filteredNotes.map((note) => {
                    const { meta, text } = parseNoteContent(note.content);
                    const isSelected = note.id === selectedNoteId;
                    const noteColor = meta.color || "#FF7A18";
                    const isPinned = Boolean(meta.pinned);

                    return (
                      <div
                        key={note.id}
                        className={`notebook-note-card ${isSelected ? "active" : ""}`}
                        onClick={() => setSelectedNoteId(note.id)}
                        style={{
                          borderLeft: `3px solid ${noteColor}`,
                        }}
                      >
                        <div className="notebook-note-title">
                          <span
                            style={{
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {note.title || "Untitled Note"}
                          </span>
                          {isPinned && (
                            <Pin size={12} style={{ color: "var(--flame-1)", flexShrink: 0 }} />
                          )}
                        </div>

                        <div className="notebook-note-snippet">
                          {text || "No additional text content..."}
                        </div>

                        <div className="notebook-note-meta">
                          <span className="chip" style={{ fontSize: 10, padding: "1px 6px" }}>
                            {note.category || "Rules"}
                          </span>
                          <span>
                            {note.updated_at
                              ? new Date(note.updated_at).toLocaleDateString("en-US", {
                                  month: "short",
                                  day: "numeric",
                                })
                              : "Recent"}
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* RIGHT PANEL: NOTE EDITOR */}
            <div className="notebook-editor-panel">
              {currentNote ? (
                <>
                  {/* Editor Head */}
                  <div className="notebook-editor-head">
                    <div style={{ flex: 1, minWidth: 200 }}>
                      <input
                        type="text"
                        value={editorTitle}
                        onChange={(e) => {
                          setEditorTitle(e.target.value);
                          triggerAutoSave();
                        }}
                        placeholder="Note title..."
                        style={{
                          width: "100%",
                          fontSize: 18,
                          fontWeight: 700,
                          background: "transparent",
                          border: "none",
                          outline: "none",
                          color: "var(--text-1)",
                          fontFamily: "Space Grotesk, sans-serif",
                        }}
                      />
                    </div>

                    <div
                      style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}
                    >
                      {/* Color Palette Picker Dots */}
                      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        {NOTE_COLORS.map((c) => (
                          <div
                            key={c.value}
                            onClick={() => {
                              setEditorColor(c.value);
                              handleSave(c.value, undefined);
                            }}
                            title={c.label}
                            style={{
                              width: 16,
                              height: 16,
                              borderRadius: "50%",
                              background: c.value,
                              cursor: "pointer",
                              border:
                                editorColor === c.value
                                  ? "2px solid #fff"
                                  : "1px solid rgba(0,0,0,0.2)",
                              boxShadow: editorColor === c.value ? `0 0 8px ${c.value}` : "none",
                              transition: "all 0.15s ease",
                            }}
                          />
                        ))}
                      </div>

                      {/* Category Selector */}
                      <select
                        className="dfx-input"
                        style={{ width: "auto", fontSize: 12, height: 30, padding: "2px 8px" }}
                        value={editorCategory}
                        onChange={(e) => {
                          setEditorCategory(e.target.value);
                          triggerAutoSave();
                        }}
                      >
                        {CATEGORIES.filter((c) => c !== "All").map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>

                      {/* Pin Toggle Button */}
                      <button
                        type="button"
                        className={`icon-btn ${editorPinned ? "active" : ""}`}
                        onClick={() => {
                          const nextPin = !editorPinned;
                          setEditorPinned(nextPin);
                          handleSave(undefined, nextPin);
                          toast.success(nextPin ? "Note pinned" : "Note unpinned");
                        }}
                        title={editorPinned ? "Unpin Note" : "Pin Note"}
                        style={{
                          color: editorPinned ? "var(--flame-1)" : "var(--text-2)",
                          background: editorPinned ? "rgba(255, 122, 24, 0.12)" : "transparent",
                        }}
                      >
                        <Pin size={15} />
                      </button>

                      {/* Delete Button */}
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => handleDeleteNote(currentNote.id)}
                        title="Delete Note"
                        style={{ color: "var(--loss)" }}
                      >
                        <Trash2 size={15} />
                      </button>

                      {/* Save Status Chip */}
                      <span
                        className="faint"
                        style={{ fontSize: 11, display: "flex", alignItems: "center", gap: 4 }}
                      >
                        {saveStatus === "saved" && (
                          <>
                            <Check size={12} style={{ color: "var(--win)" }} /> Saved
                          </>
                        )}
                        {saveStatus === "saving" && "Saving…"}
                        {saveStatus === "unsaved" && "Unsaved changes"}
                      </span>
                    </div>
                  </div>

                  {/* Rich-Text Formatting Toolbar */}
                  <div className="notebook-toolbar">
                    <button
                      type="button"
                      className="toolbar-btn"
                      onClick={() => execCmd("formatBlock", "<h1>")}
                      title="Heading 1"
                    >
                      <Heading1 size={14} />
                    </button>
                    <button
                      type="button"
                      className="toolbar-btn"
                      onClick={() => execCmd("formatBlock", "<h2>")}
                      title="Heading 2"
                    >
                      <Heading2 size={14} />
                    </button>
                    <button
                      type="button"
                      className="toolbar-btn"
                      onClick={() => execCmd("formatBlock", "<h3>")}
                      title="Heading 3"
                    >
                      <Heading3 size={14} />
                    </button>
                    <button
                      type="button"
                      className="toolbar-btn"
                      onClick={() => execCmd("formatBlock", "<p>")}
                      title="Normal Paragraph"
                    >
                      P
                    </button>

                    <div className="toolbar-divider" />

                    <button
                      type="button"
                      className="toolbar-btn"
                      onClick={() => execCmd("bold")}
                      title="Bold"
                    >
                      <Bold size={14} />
                    </button>
                    <button
                      type="button"
                      className="toolbar-btn"
                      onClick={() => execCmd("italic")}
                      title="Italic"
                    >
                      <Italic size={14} />
                    </button>
                    <button
                      type="button"
                      className="toolbar-btn"
                      onClick={() => execCmd("underline")}
                      title="Underline"
                    >
                      <Underline size={14} />
                    </button>
                    <button
                      type="button"
                      className="toolbar-btn"
                      onClick={() => execCmd("strikeThrough")}
                      title="Strikethrough"
                    >
                      <Strikethrough size={14} />
                    </button>

                    <div className="toolbar-divider" />

                    <button
                      type="button"
                      className="toolbar-btn"
                      onClick={() => execCmd("insertUnorderedList")}
                      title="Bullet List"
                    >
                      <List size={14} />
                    </button>
                    <button
                      type="button"
                      className="toolbar-btn"
                      onClick={() => execCmd("insertOrderedList")}
                      title="Numbered List"
                    >
                      <ListOrdered size={14} />
                    </button>
                    <button
                      type="button"
                      className="toolbar-btn"
                      onClick={() => execCmd("formatBlock", "<blockquote>")}
                      title="Blockquote"
                    >
                      <Quote size={14} />
                    </button>
                    <button
                      type="button"
                      className="toolbar-btn"
                      onClick={() => execCmd("formatBlock", "<pre>")}
                      title="Code Block"
                    >
                      <Code size={14} />
                    </button>

                    <div className="toolbar-divider" />

                    <button
                      type="button"
                      className="toolbar-btn"
                      onClick={() => execCmd("justifyLeft")}
                      title="Align Left"
                    >
                      <AlignLeft size={14} />
                    </button>
                    <button
                      type="button"
                      className="toolbar-btn"
                      onClick={() => execCmd("justifyCenter")}
                      title="Align Center"
                    >
                      <AlignCenter size={14} />
                    </button>
                    <button
                      type="button"
                      className="toolbar-btn"
                      onClick={() => execCmd("justifyRight")}
                      title="Align Right"
                    >
                      <AlignRight size={14} />
                    </button>
                  </div>

                  {/* Editable Content Area */}
                  <div
                    ref={editorRef}
                    className="notebook-editor-body"
                    contentEditable
                    suppressContentEditableWarning
                    onInput={triggerAutoSave}
                  />
                </>
              ) : (
                <div className="empty-state" style={{ margin: "auto", padding: 32 }}>
                  <BookOpen size={36} style={{ opacity: 0.3, marginBottom: 12 }} />
                  <h4 style={{ fontSize: 16, fontWeight: 700 }}>Select a note or create one</h4>
                  <p className="faint" style={{ fontSize: 13, marginTop: 4, marginBottom: 16 }}>
                    Select an existing note from the list on the left, or create a new playbook
                    rule.
                  </p>
                  <button type="button" className="btn btn-primary btn-sm" onClick={handleNewNote}>
                    <Plus size={14} /> Create New Note
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          VIEW 3: MIND MAPS (Overview & Interactive Canvas Editor)
         ========================================================================= */}
      {viewMode === "mindmaps" && (
        activeMindMapId ? (
          (() => {
            const currentMap = mindMaps.find((m) => m.id === activeMindMapId);
            if (!currentMap) {
              return (
                <MindMapOverview
                  mindMaps={mindMaps}
                  onOpenMap={(id) => setActiveMindMapId(id)}
                  onCreateNewMap={handleCreateNewMindMap}
                  onDeleteMap={handleDeleteMindMap}
                  onTogglePin={handleTogglePinMindMap}
                  onBackToWorkspaces={() => setViewMode("workspaces")}
                />
              );
            }
            return (
              <MindMapEditor
                key={currentMap.id}
                initialMap={currentMap}
                onSave={handleSaveMindMap}
                onDelete={(id) => {
                  handleDeleteMindMap(id);
                  setActiveMindMapId(null);
                }}
                onBack={() => setActiveMindMapId(null)}
              />
            );
          })()
        ) : (
          <MindMapOverview
            mindMaps={mindMaps}
            onOpenMap={(id) => setActiveMindMapId(id)}
            onCreateNewMap={handleCreateNewMindMap}
            onDeleteMap={handleDeleteMindMap}
            onTogglePin={handleTogglePinMindMap}
            onBackToWorkspaces={() => setViewMode("workspaces")}
          />
        )
      )}
      </ProGate>
    </DashShell>
  );
}
