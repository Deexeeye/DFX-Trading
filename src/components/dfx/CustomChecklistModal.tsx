import { useState, useMemo } from "react";
import { X, CheckSquare, Plus, Trash2, Edit3, Check, Sparkles, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { useRows, useSave, useRemove } from "@/lib/data";
import {
  DEFAULT_CHECKLIST_ITEMS,
  parseChecklistFromNote,
  type CustomChecklist,
} from "@/lib/trade-checklist";

interface CustomChecklistModalProps {
  onClose: () => void;
  onSelectChecklist: (checklist: CustomChecklist) => void;
  currentChecklistId?: string;
}

export function CustomChecklistModal({
  onClose,
  onSelectChecklist,
  currentChecklistId,
}: CustomChecklistModalProps) {
  const { data: allNotes = [], isLoading } = useRows("notes");
  const saveNote = useSave("notes");
  const removeNote = useRemove("notes");

  // Filter notes that belong to category "Checklist"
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

  // Form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [rules, setRules] = useState<string[]>([...DEFAULT_CHECKLIST_ITEMS]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Update a single rule
  const handleRuleChange = (index: number, val: string) => {
    setRules((prev) => {
      const next = [...prev];
      next[index] = val;
      return next;
    });
  };

  // Start editing an existing checklist
  const handleStartEdit = (cl: CustomChecklist) => {
    setEditingId(cl.id);
    setName(cl.name);
    setRules(
      cl.items.length === 5 ? [...cl.items] : [...cl.items, ...DEFAULT_CHECKLIST_ITEMS].slice(0, 5),
    );
    // Scroll form into view
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Cancel edit mode
  const handleCancelEdit = () => {
    setEditingId(null);
    setName("");
    setRules([...DEFAULT_CHECKLIST_ITEMS]);
  };

  // Submit / Save checklist
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();

    const trimmedName = name.trim();
    if (!trimmedName) {
      toast.error("Please enter a checklist name.");
      return;
    }

    // Check empty rules
    for (let i = 0; i < 5; i++) {
      if (!rules[i]?.trim()) {
        toast.error(`Checklist rule #${i + 1} cannot be empty.`);
        return;
      }
    }

    // Duplicate name validation (case-insensitive)
    const duplicate = customChecklists.find(
      (cl: CustomChecklist) => cl.name.toLowerCase() === trimmedName.toLowerCase() && cl.id !== editingId,
    );
    if (duplicate) {
      toast.error(`A checklist named "${trimmedName}" already exists.`);
      return;
    }

    setIsSubmitting(true);
    try {
      const cleanedRules = rules.map((r) => r.trim());
      const payload = {
        ...(editingId ? { id: editingId } : {}),
        title: trimmedName,
        category: "Checklist",
        content: JSON.stringify(cleanedRules),
      };

      await saveNote.mutateAsync(payload);
      toast.success(editingId ? "Checklist updated successfully!" : "New checklist saved!");

      const savedChecklist: CustomChecklist = {
        id: editingId ?? "cl_" + Date.now(),
        name: trimmedName,
        items: cleanedRules,
      };

      // Select it immediately
      onSelectChecklist(savedChecklist);

      // Reset form
      handleCancelEdit();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to save checklist.";
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Delete checklist
  const handleDelete = async (cl: CustomChecklist) => {
    if (
      !window.confirm(
        `Are you sure you want to delete checklist "${cl.name}"? Previous trades using this checklist will keep their original snapshots.`,
      )
    ) {
      return;
    }

    try {
      await removeNote.mutateAsync(cl.id);
      toast.success(`Checklist "${cl.name}" deleted.`);
      if (editingId === cl.id) {
        handleCancelEdit();
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to delete checklist.";
      toast.error(msg);
    }
  };

  return (
    <div
      className="modal-back custom-checklist-backdrop"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="custom-checklist-title"
      style={{ zIndex: 160 }}
    >
      <div className="modal checklist-modal-card">
        {/* Header */}
        <div className="modal-head" style={{ marginBottom: 16 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div className="stat-ic tech" style={{ width: 36, height: 36 }}>
              <CheckSquare size={18} />
            </div>
            <div>
              <h3 id="custom-checklist-title" style={{ fontSize: 19 }}>
                Custom Checklist Settings
              </h3>
              <p className="faint" style={{ fontSize: 12.5, marginTop: 2 }}>
                Configure, manage, and customize your institutional trade execution rules.
              </p>
            </div>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close checklist settings"
          >
            <X size={18} />
          </button>
        </div>

        {/* Content Body */}
        <div
          className="checklist-modal-body"
          style={{ maxHeight: "72vh", overflowY: "auto", paddingRight: 4 }}
        >
          {/* Create / Edit Form Card */}
          <div className="panel" style={{ padding: "18px 20px", marginBottom: 20 }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 14,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <Sparkles size={16} className="flame-icon" />
                <span
                  style={{
                    fontSize: 14,
                    fontWeight: 700,
                    textTransform: "uppercase",
                    letterSpacing: 0.5,
                  }}
                >
                  {editingId ? "Edit Checklist" : "Create New Checklist"}
                </span>
              </div>
              {editingId && (
                <button type="button" className="btn btn-ghost btn-xs" onClick={handleCancelEdit}>
                  Cancel Edit
                </button>
              )}
            </div>

            <form onSubmit={handleSave}>
              {/* Checklist Name */}
              <div className="field" style={{ marginBottom: 16 }}>
                <label
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    letterSpacing: 0.8,
                    textTransform: "uppercase",
                  }}
                >
                  Checklist Name
                </label>
                <input
                  type="text"
                  className="dfx-input"
                  placeholder="e.g., London Session A+ Confluence"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>

              {/* Checklist Items Label & Helper */}
              <div style={{ marginBottom: 10 }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    fontSize: 11,
                    fontWeight: 700,
                    letterSpacing: 0.8,
                    textTransform: "uppercase",
                    color: "var(--text-2)",
                  }}
                >
                  <span>Checklist Items (5 Items)</span>
                  <span className="mono" style={{ color: "var(--flame-1)" }}>
                    Rule 1 to 5
                  </span>
                </div>
                <p className="faint" style={{ fontSize: 12, marginTop: 4 }}>
                  Write each rule the same way you want it to appear inside the trade checklist.
                </p>
              </div>

              {/* 5 Rules Inputs */}
              <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 18 }}>
                {rules.map((rule, idx) => (
                  <div key={idx} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <div
                      className="mono"
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: "50%",
                        background: "rgba(255, 255, 255, 0.05)",
                        border: "1px solid var(--border)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: 12,
                        fontWeight: 700,
                        color: "var(--text-2)",
                        flexShrink: 0,
                      }}
                    >
                      {idx + 1}
                    </div>
                    <input
                      type="text"
                      className="dfx-input"
                      placeholder={`Rule ${idx + 1} description...`}
                      value={rule}
                      onChange={(e) => handleRuleChange(idx, e.target.value)}
                      required
                      style={{ flex: 1 }}
                    />
                  </div>
                ))}
              </div>

              {/* Save Button */}
              <button
                type="submit"
                className="btn btn-primary"
                style={{ width: "100%", justifyContent: "center" }}
                disabled={isSubmitting}
              >
                <Check size={16} />
                {isSubmitting
                  ? "Saving Checklist…"
                  : editingId
                    ? "Update Checklist"
                    : "Save Checklist"}
              </button>
            </form>
          </div>

          {/* Your Custom Checklists Section */}
          <div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: 12,
              }}
            >
              <h4 style={{ fontSize: 15, fontWeight: 700 }}>Your Custom Checklists</h4>
              <span className="faint mono" style={{ fontSize: 12 }}>
                {customChecklists.length} Saved
              </span>
            </div>

            {isLoading ? (
              <p className="faint" style={{ fontSize: 13 }}>
                Loading custom checklists…
              </p>
            ) : customChecklists.length === 0 ? (
              <div
                className="panel faint"
                style={{
                  padding: "24px",
                  textAlign: "center",
                  borderRadius: "var(--radius-md)",
                  border: "1px dashed var(--border)",
                }}
              >
                <AlertCircle size={22} style={{ margin: "0 auto 8px", opacity: 0.6 }} />
                <p style={{ fontSize: 13.5 }}>No custom checklists created yet.</p>
                <p style={{ fontSize: 12, marginTop: 4 }}>
                  Fill out the form above to save your first custom institutional checklist.
                </p>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {customChecklists.map((cl: CustomChecklist) => {
                  const isCurrent = currentChecklistId === cl.id;
                  return (
                    <div
                      key={cl.id}
                      className="panel"
                      style={{
                        padding: "16px 18px",
                        borderRadius: "var(--radius-md)",
                        border: isCurrent ? "1px solid var(--flame-1)" : "1px solid var(--border)",
                        background: isCurrent ? "rgba(255, 122, 24, 0.05)" : undefined,
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          marginBottom: 10,
                          flexWrap: "wrap",
                          gap: 8,
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <span style={{ fontWeight: 700, fontSize: 14 }}>{cl.name}</span>
                          <span
                            className="chip"
                            style={{
                              fontSize: 11,
                              padding: "2px 8px",
                              background: "rgba(255,255,255,0.06)",
                            }}
                          >
                            5 items
                          </span>
                          {isCurrent && (
                            <span
                              className="chip"
                              style={{
                                fontSize: 11,
                                padding: "2px 8px",
                                background: "rgba(255, 122, 24, 0.15)",
                                color: "var(--flame-1)",
                                fontWeight: 600,
                              }}
                            >
                              Active
                            </span>
                          )}
                        </div>

                        {/* Action buttons */}
                        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          <button
                            type="button"
                            className="btn btn-ghost btn-xs"
                            onClick={() => {
                              onSelectChecklist(cl);
                              onClose();
                            }}
                            title="Select and use this checklist"
                          >
                            <Check size={13} /> Use
                          </button>
                          <button
                            type="button"
                            className="icon-btn"
                            onClick={() => handleStartEdit(cl)}
                            title="Edit checklist"
                            aria-label={`Edit ${cl.name}`}
                          >
                            <Edit3 size={14} />
                          </button>
                          <button
                            type="button"
                            className="icon-btn"
                            onClick={() => handleDelete(cl)}
                            title="Delete checklist"
                            aria-label={`Delete ${cl.name}`}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>

                      {/* Rule items preview */}
                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          gap: 4,
                          paddingLeft: 4,
                        }}
                      >
                        {cl.items.map((it: string, idx: number) => (
                          <div
                            key={idx}
                            className="faint"
                            style={{
                              fontSize: 12,
                              display: "flex",
                              alignItems: "flex-start",
                              gap: 6,
                            }}
                          >
                            <span className="mono" style={{ color: "var(--text-3)", fontSize: 11 }}>
                              {idx + 1}.
                            </span>
                            <span>{it}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="modal-foot" style={{ marginTop: 16 }}>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
