import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import {
  BookOpen,
  Plus,
  Flame,
  Calendar,
  Smile,
  Search,
  CheckSquare,
  Sparkles,
  Pencil,
  Trash2,
} from "lucide-react";
import { DashShell } from "@/components/dfx/DashShell";
import { NewDayModal } from "@/components/dfx/NewDayModal";
import { JournalCalendar } from "@/components/dfx/JournalCalendar";
import { MoodThisMonth } from "@/components/dfx/MoodThisMonth";
import { QuickStats } from "@/components/dfx/QuickStats";
import { useRemove, useRows, useSave } from "@/lib/data";
import { getLocalDateString } from "@/lib/trading";
import { ProGate } from "@/components/dfx/ProGate";
import {
  parseJournalEntry,
  serializeJournalEntry,
  calcJournalStreak,
  calcThisWeekEntries,
  MOODS,
  PREDEFINED_TAGS,
  type ParsedJournal,
  type MoodType,
  type AccountPlan,
  type FocusTask,
} from "@/lib/journal";

export const Route = createFileRoute("/_authenticated/journal")({
  head: () => ({
    meta: [
      { title: "Daily Journal — DFX" },
      {
        name: "description",
        content: "Capture routines, daily tasks, and the context of your day.",
      },
    ],
  }),
  component: JournalPage,
});

function JournalPage() {
  const { data: rawJournals = [], isLoading } = useRows("daily_journals");
  const save = useSave("daily_journals");
  const remove = useRemove("daily_journals");

  // Parse all entries safely
  const entries: ParsedJournal[] = useMemo(() => {
    return rawJournals.map(parseJournalEntry).sort((a: ParsedJournal, b: ParsedJournal) => b.date.localeCompare(a.date));
  }, [rawJournals]);

  // Calendar active view (year, month)
  const [viewYear, setViewYear] = useState(() => new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState(() => new Date().getMonth());

  // Modal form state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<ParsedJournal | null>(null);
  const [selectedDateForNew, setSelectedDateForNew] = useState<string | undefined>(undefined);

  // Search & Filter state for Recent Days
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTag, setSelectedTag] = useState<string>("All");

  const todayStr = getLocalDateString();
  const todayEntry = useMemo(() => entries.find((e) => e.date === todayStr), [entries, todayStr]);

  // Four Summary Card Values
  const totalEntries = entries.length;
  const thisWeekCount = useMemo(() => calcThisWeekEntries(entries), [entries]);
  const streak = useMemo(() => calcJournalStreak(entries), [entries]);
  const todayMood = todayEntry?.mood
    ? `${MOODS.find((m) => m.type === todayEntry.mood)?.emoji ?? ""} ${todayEntry.mood}`
    : "— Not logged";

  // Filtered recent days
  const filteredEntries = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return entries.filter((e) => {
      const matchesQuery =
        !q ||
        e.title.toLowerCase().includes(q) ||
        e.gratitude.toLowerCase().includes(q) ||
        e.affirmation.toLowerCase().includes(q) ||
        e.additionalNotes.toLowerCase().includes(q) ||
        e.date.includes(q);

      const matchesTag = selectedTag === "All" || e.tags.includes(selectedTag);

      return matchesQuery && matchesTag;
    });
  }, [entries, searchQuery, selectedTag]);

  // Aggregate active Focus Tasks from today's entry or latest entries
  const focusListTasks = useMemo(() => {
    if (todayEntry && todayEntry.focusTasks.length > 0) {
      return { entryId: todayEntry.id, tasks: todayEntry.focusTasks, source: "Today's session" };
    }
    // Fallback: look for incomplete tasks in the most recent entry that has tasks
    const recentWithTasks = entries.find((e) => e.focusTasks.length > 0);
    if (recentWithTasks) {
      return {
        entryId: recentWithTasks.id,
        tasks: recentWithTasks.focusTasks,
        source: `From ${recentWithTasks.date}`,
      };
    }
    return { entryId: null, tasks: [], source: "" };
  }, [todayEntry, entries]);

  // Open modal for new entry
  const openNewDay = (dateForDay?: string) => {
    setEditingEntry(null);
    setSelectedDateForNew(dateForDay ?? getLocalDateString());
    setIsModalOpen(true);
  };

  // Open modal to edit existing entry
  const openEditDay = (entry: ParsedJournal) => {
    setEditingEntry(entry);
    setSelectedDateForNew(entry.date);
    setIsModalOpen(true);
  };

  // Save Day handler
  const handleSaveDay = async (formData: {
    id?: string | undefined;
    date: string;
    title: string;
    gratitude: string;
    mood: MoodType | null;
    affirmation: string;
    tags: string[];
    accountPlans: AccountPlan[];
    focusTasks: FocusTask[];
    additionalNotes: string;
  }) => {
    const serialized = serializeJournalEntry(formData);
    await save.mutateAsync({
      ...(formData.id ? { id: formData.id } : {}),
      ...serialized,
    });
    setIsModalOpen(false);
    setEditingEntry(null);
  };

  // Delete Day handler
  const handleDeleteDay = async (id: string) => {
    if (!window.confirm("Are you sure you want to delete this journal entry? This action cannot be undone.")) {
      return;
    }
    await remove.mutateAsync(id);
    setIsModalOpen(false);
    setEditingEntry(null);
  };

  // Toggle task completion from the Focus List panel
  const handleToggleFocusTask = async (taskId: string) => {
    if (!focusListTasks.entryId) return;
    const targetEntry = entries.find((e) => e.id === focusListTasks.entryId);
    if (!targetEntry) return;

    const updatedTasks = targetEntry.focusTasks.map((t) =>
      t.id === taskId ? { ...t, completed: !t.completed } : t,
    );

    const serialized = serializeJournalEntry({
      ...targetEntry,
      focusTasks: updatedTasks,
    });

    await save.mutateAsync({
      id: targetEntry.id,
      ...serialized,
    });
  };

  return (
    <DashShell
      title="Daily Journal"
      subtitle="Capture routines, daily tasks, and the context of your day."
    >
      <ProGate featureName="Daily Journal">
      {/* Main Page Introduction Card */}
      <div className="journal-intro-card">
        <div className="journal-intro-info">
          <div className="tag">DAILY JOURNAL</div>
          <h2>My daily journals</h2>
          <p>Track your day, A+ setups, psychology, and performance.</p>
        </div>
        <button
          type="button"
          className="btn btn-primary btn-md"
          onClick={() => openNewDay()}
          style={{ padding: "10px 22px", fontSize: 14 }}
        >
          <Plus size={16} /> New Day
        </button>
      </div>

      {/* Four Summary Cards */}
      <div className="stat-grid" style={{ marginBottom: 22 }}>
        <div className="stat-card">
          <div className="stat-top">
            <div className="stat-ic flame">
              <BookOpen size={18} />
            </div>
            <span className="badge">All time</span>
          </div>
          <div className="stat-val">{totalEntries}</div>
          <div className="stat-lbl">Total Entries</div>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <div className="stat-ic tech">
              <Calendar size={18} />
            </div>
            <span className="badge">Current week</span>
          </div>
          <div className="stat-val">{thisWeekCount}</div>
          <div className="stat-lbl">This Week</div>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <div className="stat-ic flame">
              <Flame size={18} />
            </div>
            <span className="badge">Active streak</span>
          </div>
          <div className="stat-val" style={{ color: streak > 0 ? "var(--flame-1)" : "inherit" }}>
            {streak} {streak === 1 ? "day" : "days"}
          </div>
          <div className="stat-lbl">Streak</div>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <div className="stat-ic tech">
              <Smile size={18} />
            </div>
            <span className="badge">Today</span>
          </div>
          <div className="stat-val" style={{ fontSize: 22 }}>
            {todayMood}
          </div>
          <div className="stat-lbl">Today Mood</div>
        </div>
      </div>

      {/* Two-Column Dashboard Layout */}
      <div className="journal-layout-grid">
        {/* Left Column: Recent Days & Focus List */}
        <div className="journal-col">
          {/* Recent Days Panel */}
          <div className="panel recent-days-panel">
            <div className="panel-head" style={{ marginBottom: 12 }}>
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <BookOpen size={18} className="flame-icon" />
                  <h4 style={{ margin: 0 }}>Recent Days</h4>
                </div>
                <p className="faint" style={{ fontSize: 13, marginTop: 2 }}>
                  Your latest journal records.
                </p>
              </div>
              <button type="button" className="btn btn-ghost btn-xs" onClick={() => openNewDay()}>
                <Plus size={13} /> Add Day
              </button>
            </div>

            {/* Search & Tag Filter Bar */}
            <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 14 }}>
              <div style={{ position: "relative", width: "100%" }}>
                <Search
                  size={14}
                  className="faint"
                  style={{
                    position: "absolute",
                    left: 12,
                    top: "50%",
                    transform: "translateY(-50%)",
                  }}
                />
                <input
                  type="text"
                  className="dfx-input"
                  style={{ paddingLeft: 34, fontSize: 13 }}
                  placeholder="Search days by title, notes, or gratitude..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

              {/* Tag Filter Pills */}
              <div className="tag-pills-wrap">
                <button
                  type="button"
                  className={`journal-tag-pill ${selectedTag === "All" ? "active" : ""}`}
                  onClick={() => setSelectedTag("All")}
                >
                  All
                </button>
                {PREDEFINED_TAGS.map((t) => (
                  <button
                    key={t}
                    type="button"
                    className={`journal-tag-pill ${selectedTag === t ? "active" : ""}`}
                    onClick={() => setSelectedTag(t)}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            {/* Entries List or Empty State */}
            {isLoading ? (
              <p className="faint" style={{ padding: "20px 0" }}>
                Loading journal entries…
              </p>
            ) : filteredEntries.length === 0 ? (
              <div className="empty-state" style={{ padding: "40px 16px" }}>
                <BookOpen size={40} className="flame-icon" />
                <h3>No days yet</h3>
                <p>Start logging your trading journal days to track your progress.</p>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => openNewDay()}
                  style={{ marginTop: 12 }}
                >
                  <Plus size={14} /> + New Day
                </button>
              </div>
            ) : (
              <div className="recent-days-list">
                {filteredEntries.map((j) => {
                  const moodInfo = j.mood ? MOODS.find((m) => m.type === j.mood) : null;
                  const totalTasks = j.focusTasks.length;
                  const completedTasks = j.focusTasks.filter((t) => t.completed).length;

                  return (
                    <div key={j.id} className="recent-day-card" onClick={() => openEditDay(j)}>
                      <div className="recent-day-card-top">
                        <span className="recent-day-date">{j.date}</span>
                        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          {moodInfo && (
                            <span className="chip be">
                              <span style={{ marginRight: 4 }}>{moodInfo.emoji}</span>
                              {moodInfo.label}
                            </span>
                          )}
                          <button
                            type="button"
                            className="icon-btn"
                            onClick={(e) => {
                              e.stopPropagation();
                              openEditDay(j);
                            }}
                            title="Edit Day"
                            aria-label="Edit Day"
                          >
                            <Pencil size={13} />
                          </button>
                          <button
                            type="button"
                            className="icon-btn"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (window.confirm("Delete this journal entry?")) {
                                handleDeleteDay(j.id);
                              }
                            }}
                            title="Delete Day"
                            aria-label="Delete Day"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>

                      <h4>{j.title}</h4>

                      {j.gratitude && (
                        <p className="recent-day-preview">
                          <strong style={{ color: "var(--text-1)" }}>Gratitude:</strong>{" "}
                          {j.gratitude}
                        </p>
                      )}

                      {j.additionalNotes && !j.gratitude && (
                        <p className="recent-day-preview">{j.additionalNotes}</p>
                      )}

                      {j.tags.length > 0 && (
                        <div className="recent-day-tags">
                          {j.tags.map((t) => (
                            <span key={t} className="chip tag">
                              {t}
                            </span>
                          ))}
                        </div>
                      )}

                      {totalTasks > 0 && (
                        <div className="recent-day-task-bar">
                          <span className="faint">
                            ✓ {completedTasks}/{totalTasks} tasks
                          </span>
                          <div className="task-bar-track">
                            <div
                              className="task-bar-fill"
                              style={{ width: `${(completedTasks / totalTasks) * 100}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Focus List Panel */}
          <div className="panel focus-list-panel">
            <div className="panel-head" style={{ marginBottom: 10 }}>
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <CheckSquare size={18} className="flame-icon" />
                  <h4 style={{ margin: 0 }}>Focus List</h4>
                </div>
                {focusListTasks.source && (
                  <p className="faint" style={{ fontSize: 12.5, marginTop: 2 }}>
                    {focusListTasks.source}
                  </p>
                )}
              </div>
            </div>

            {focusListTasks.tasks.length === 0 ? (
              <p className="faint" style={{ fontSize: 13, padding: "12px 0" }}>
                No active focus tasks. Add tasks when logging your New Day.
              </p>
            ) : (
              <div className="focus-list-items">
                {focusListTasks.tasks.map((t) => (
                  <div key={t.id} className="focus-list-row">
                    <label className="focus-list-check">
                      <input
                        type="checkbox"
                        checked={t.completed}
                        onChange={() => handleToggleFocusTask(t.id)}
                        className="task-checkbox"
                      />
                      <span className={`focus-list-text ${t.completed ? "done" : ""}`}>
                        {t.text}
                      </span>
                    </label>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Calendar, Mood This Month, and Quick Stats */}
        <div className="journal-col">
          {/* Monthly Journal Calendar */}
          <JournalCalendar
            entries={entries}
            viewYear={viewYear}
            viewMonth={viewMonth}
            onChangeMonth={(y, m) => {
              setViewYear(y);
              setViewMonth(m);
            }}
            onSelectDate={(dateStr, existing) => {
              if (existing) {
                openEditDay(existing);
              } else {
                openNewDay(dateStr);
              }
            }}
          />

          {/* Mood This Month */}
          <MoodThisMonth entries={entries} viewYear={viewYear} viewMonth={viewMonth} />

          {/* Quick Stats */}
          <QuickStats entries={entries} viewYear={viewYear} viewMonth={viewMonth} />
        </div>
      </div>
      </ProGate>

      {/* New Day / Edit Day Modal Form */}
      {isModalOpen && (
        <NewDayModal
          initialData={editingEntry}
          initialDate={selectedDateForNew}
          onClose={() => {
            setIsModalOpen(false);
            setEditingEntry(null);
          }}
          onSave={handleSaveDay}
          onDelete={handleDeleteDay}
          isSaving={save.isPending}
        />
      )}
    </DashShell>
  );
}
