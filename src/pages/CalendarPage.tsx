import { useCallback, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Plus,
  Trash2,
  Calendar,
  Edit2,
  Sun,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { useSchedule } from "@/hooks/useSchedule";
import { notifications } from "@/lib/notifications";
import {
  localDateString,
  localDateStringFromISO,
  formatTime,
  formatDayLabel,
} from "@/lib/utils";
import { cn } from "@/lib/utils";
import { pushBlock, googleEventForPlannarId } from "@/lib/googleCalendar";

const WEEK = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function monthYear(d: Date) {
  return d.toLocaleDateString([], { month: "long", year: "numeric" });
}

function blocksOnDay(blocks: any[], day: string) {
  return blocks
    .filter((b) => localDateStringFromISO(b.start) === day)
    .sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime());
}

function startOfDayMS(day: string) {
  const [y, m, dd] = day.split("-").map(Number);
  return new Date(y, m - 1, dd).getTime();
}

export function CalendarPage() {
  const { blocks, loading, addBlock, deleteBlock, updateBlock } = useSchedule();
  const [viewDate, setViewDate] = useState(new Date());
  const [selectedDay, setSelectedDay] = useState(localDateString());
  const [editId, setEditId] = useState<string | null>(null);
  const [edit, setEdit] = useState<{
    title: string;
    time: string;
    color: string;
    allDay: boolean;
  } | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const firstDay = new Date(year, month, 1);
  const startOffset = firstDay.getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const totalCells = 42; // 6 weeks x 7
  const today = localDateString();
  const selectedBlocks = selectedDay ? blocksOnDay(blocks, selectedDay) : [];

  const goMonth = (delta: number) => {
    setViewDate((d) => new Date(d.getFullYear(), d.getMonth() + delta, 1));
    setStatus(null);
  };

  const pickDay = (day: string) => {
    setSelectedDay(day);
    setEditId(null);
    setEdit(null);
    setStatus(null);
  };

  const blockTime = (b: any) => {
    if (b.allDay) return "All day";
    return formatTime(new Date(b.start));
  };

  const isEditing = editId != null && edit != null;

  const beginEdit = (block: any) => {
    const time = block.allDay
      ? ""
      : new Date(block.start).toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }).slice(0, 5);
    setEditId(block.id);
    setEdit({ title: block.title, time, color: block.color ?? "accent", allDay: Boolean(block.allDay) });
    setStatus(null);
  };

  const clearEdit = () => {
    setEditId(null);
    setEdit(null);
    setStatus(null);
  };

  const autoPushEnabled = () => {
    try {
      return localStorage.getItem("plannar-gcal-autopush") === "1";
    } catch {
      return false;
    }
  };

  const scheduleNotification = useCallback(
    (blockId: string, startMS: number, allDay: boolean, title: string) => {
      if (allDay) return;
      const now = Date.now();
      if (startMS <= now) return;
      notifications.schedule({
        id: `schedule-${blockId}`,
        kind: "schedule",
        title: `Upcoming: ${title}`,
        body: "Your time block starts in 10 minutes.",
        at: startMS,
        refId: blockId,
        leadMinutes: 10,
      });
    },
    []
  );

  const rescheduleNotification = useCallback(
    (blockId: string, startMS: number, allDay: boolean, title: string) => {
      notifications.cancel(`schedule-${blockId}`);
      scheduleNotification(blockId, startMS, allDay, title);
    },
    [scheduleNotification]
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDay || !edit) return;
    if (!edit.title.trim()) return;

    const start = new Date(startOfDayMS(selectedDay));
    if (!edit.allDay && edit.time) {
      const [h, m] = edit.time.split(":").map(Number);
      if (!Number.isNaN(h)) start.setHours(h, Number.isNaN(m) ? 0 : m, 0, 0);
    }
    const end = new Date(
      start.getTime() + (edit.allDay ? 23 * 60 + 59 : 60) * 60 * 1000
    );

    const payload = {
      title: edit.title.trim(),
      start: start.toISOString(),
      end: end.toISOString(),
      color: edit.color,
      allDay: edit.allDay,
    };

    if (isEditing && editId) {
      const ok = await updateBlock(editId, payload);
      if (!ok) {
        setStatus("Couldn't save changes.");
        return;
      }
      rescheduleNotification(editId, start.getTime(), edit.allDay, edit.title);
      if (autoPushEnabled() && googleEventForPlannarId(editId)) {
        void pushBlock({
          id: editId,
          title: payload.title,
          start: payload.start,
          end: payload.end,
        });
      }
      clearEdit();
    } else {
      const id = await addBlock(payload);
      if (!id) {
        setStatus("Couldn't add the block.");
        return;
      }
      scheduleNotification(id, start.getTime(), edit.allDay, edit.title);
      if (autoPushEnabled()) {
        void pushBlock({ id, title: payload.title, start: payload.start, end: payload.end });
      }
    }
    setEdit(null);
    setEditId(null);
    setStatus(null);
  };

  const handleDelete = async (id: string, title: string) => {
    if (!window.confirm(`Delete "${title}"?`)) return;
    void notifications.cancelForRef("schedule", id);
    await deleteBlock(id);
    setStatus(null);
  };

  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center py-24">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[color:var(--pl-border)] border-t-[color:var(--pl-accent)]" />
      </div>
    );
  }

  const prevMonthDays = new Date(year, month, 0).getDate();

  return (
    <div className="flex flex-1 flex-col">
      <div className="border-b border-border bg-surface sticky top-0 z-20 px-5 pt-4 pb-3 backdrop-blur">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => goMonth(-1)} aria-label="Previous month" className="icon-btn">
              <ArrowLeft className="h-5 w-5" />
            </button>
            <h2 className="font-semibold text-ink">{monthYear(viewDate)}</h2>
            <button type="button" onClick={() => goMonth(1)} aria-label="Next month" className="icon-btn">
              <ArrowRight className="h-5 w-5" />
            </button>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              onClick={() => {
                setViewDate(new Date());
                setSelectedDay(today);
                setStatus(null);
              }}
            >
              <Calendar className="h-4 w-4" /> Today
            </Button>
            {status && (
              <span className="text-[11px] font-medium text-success">{status}</span>
            )}
          </div>
        </div>
      </div>

      <main className="flex-1 overflow-auto p-4 sm:p-5 lg:px-10 lg:py-5">
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_25rem]">
        {/* Calendar grid column - compact so the day panel fits beside it */}
        <div className="min-w-0">
        <div className="grid grid-cols-7 gap-1 text-[11px] font-semibold text-muted mb-2">
          {WEEK.map((day) => (
            <div key={day} className="text-center">
              {day}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1">
          {Array.from({ length: startOffset }).map((_, i) => {
            const d = prevMonthDays - startOffset + i + 1;
            return (
              <div key={`prev-${i}`} className="panel flex flex-col min-h-[52px] sm:min-h-[60px] text-muted">
                <div className="px-2 py-1 text-center text-xs opacity-50">
                  {d}
                </div>
              </div>
            );
          })}
          {Array.from({ length: daysInMonth }, (_, i) => {
            const d = i + 1;
            const day = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
            const active = selectedDay === day;
            const isToday = day === today;
            const dayBlocks = blocksOnDay(blocks, day);
            return (
              <div
                key={day}
                onClick={() => pickDay(day)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter") pickDay(day);
                }}
                className={cn(
                  "panel panel-hover flex flex-col min-h-[60px] sm:min-h-[72px] cursor-pointer rounded-xl border p-1.5 sm:p-2",
                  active &&
                    "ring-2 ring-accent bg-[color-mix(in_srgb,var(--pl-accent)_8%,transparent)]",
                  isToday && !active && "border-border bg-surface"
                )}
                aria-label={day}
              >
                <div className="flex items-center justify-between mb-1">
                  <span
                    className={cn(
                      "text-sm font-semibold",
                      active
                        ? "text-accent"
                        : isToday
                        ? "text-ink"
                        : "text-muted"
                    )}
                  >
                    {d}
                  </span>
                  {isToday && <Sun className="h-3 w-3 text-accent" />}
                </div>
                <div className="flex-1 space-y-0.5">
                  {dayBlocks.slice(0, 3).map((b) => (
                    <div
                      key={b.id}
                      className="truncate text-[10px] leading-none"
                      title={b.title}
                    >
                      <span
                        className="h-1.5 w-1.5 shrink-0 rounded-full inline-block mr-1.5 shadow-sm"
                        style={{ backgroundColor: "var(--pl-accent)" }}
                      />
                      {b.title.length > 18 ? b.title.slice(0, 18) + "…" : b.title}
                    </div>
                  ))}
                  {dayBlocks.length > 3 && (
                    <div className="text-[10px] text-muted">
                      +{dayBlocks.length - 3} more
                    </div>
                  )}
                </div>
              </div>
            );
          })}
          {Array.from({ length: totalCells - startOffset - daysInMonth }).map((_, i) => {
            const d = i + 1;
            return (
              <div key={`next-${i}`} className="panel flex flex-col min-h-[52px] sm:min-h-[60px] text-muted">
                <div className="px-2 py-1 text-center text-xs opacity-50">
                  {d}
                </div>
              </div>
            );
          })}
        </div>
        </div>

        {/* Day panel column - sticky on wide screens so it stays in view */}
        <aside className="min-w-0 space-y-3 lg:sticky lg:top-24">
        {selectedDay && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="font-semibold text-ink">
                  {formatDayLabel(selectedDay)}
                  {selectedDay === today && " (today)"}
                </h3>
                <p className="text-xs text-muted">
                  {selectedBlocks.length} block{selectedBlocks.length === 1 ? "" : "s"}
                </p>
              </div>
              <Button
                type="button"
                onClick={() => {
                  setEditId(null);
                  setEdit({ title: "", time: "", color: "accent", allDay: false });
                  setStatus(null);
                }}
              >
                <Plus className="h-4 w-4" strokeWidth={2.5} /> Add block
              </Button>
            </div>

            <form onSubmit={handleSave} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="min-w-0 sm:col-span-2">
                  <Input
                    aria-label="Block title"
                    placeholder="e.g. Deep work"
                    value={edit?.title ?? ""}
                    onChange={(ev) =>
                      setEdit((prev) =>
                        prev ? { ...prev, title: ev.target.value } : null
                      )
                    }
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <label className="block text-[11px] font-semibold text-muted uppercase tracking-[0.12em] mb-1">
                    Start time
                  </label>
                  <div className="relative inline-block w-full">
                    <input
                      type="time"
                      aria-label="Start time"
                      value={edit?.time ?? ""}
                      onChange={(ev) =>
                        setEdit((prev) =>
                          prev ? { ...prev, time: ev.target.value } : null
                        )
                      }
                      disabled={edit?.allDay}
                      className={cn(
                        "input",
                        edit?.allDay && "opacity-60 pointer-events-none"
                      )}
                    />
                  </div>
                </div>
                <div className="flex items-end gap-2">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={edit?.allDay}
                    onClick={() =>
                      setEdit((e) => (e ? { ...e, allDay: !e.allDay } : null))
                    }
                    className={cn("motion-switch", edit?.allDay && "motion-switch-on")}
                  >
                    <span className="motion-switch-knob" />
                  </button>
                  <span className="text-[11px] text-muted shrink-0">All day</span>
                </div>
                <div className="flex items-end gap-2 sm:col-span-2">
                  <span className="text-[11px] font-semibold text-muted">Color</span>
                  {["accent", "success", "danger", "muted"].map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setEdit((e) => (e ? { ...e, color: c } : null))}
                      aria-label={`Color ${c}`}
                      className={cn(
                        "h-8 w-8 shrink-0 rounded-full border border-border shadow-sm ring-2 ring-transparent transition-all",
                        edit?.color === c &&
                          "ring-accent ring-offset-2",
                        {
                          accent: "bg-[var(--pl-accent)]",
                          success: "bg-[var(--pl-success)]",
                          danger: "bg-[var(--pl-danger)]",
                          muted: "bg-[var(--pl-border)]",
                        }[c]
                      )}
                    />
                  ))}
                </div>
              </div>

              <div className="flex gap-2 pt-1">
                <Button type="submit" variant="primary">
                  {isEditing ? "Save changes" : "Add block"}
                </Button>
                {isEditing && (
                  <Button type="button" variant="ghost" onClick={clearEdit}>
                    Cancel
                  </Button>
                )}
              </div>
            </form>

            {selectedBlocks.length > 0 && (
              <div className="border-t border-border pt-3 space-y-1">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted">
                    Today on {formatDayLabel(selectedDay)}
                  </span>
                </div>
                {selectedBlocks.map((b) => (
                  <div
                    key={b.id}
                    className="panel panel-hover flex items-center gap-3 p-2.5 pr-3 cursor-pointer"
                    onClick={(ev) => {
                      ev.stopPropagation();
                      beginEdit(b);
                    }}
                  >
                    <span
                      className="h-7 w-1.5 shrink-0 rounded-full shadow-sm"
                      style={{ backgroundColor: "var(--pl-accent)" }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-[4.5rem] shrink-0 font-mono text-[11px] font-medium text-muted"
                        >
                          {blockTime(b)}
                        </span>
                        <span className="truncate text-sm font-medium leading-5 text-ink">
                          {b.title}
                        </span>
                      </div>
                    </div>
                    <div className="flex shrink-0 gap-1">
                      <button
                        type="button"
                        onClick={(ev) => {
                          ev.stopPropagation();
                          beginEdit(b);
                        }}
                        aria-label={`Edit "${b.title}"`}
                        title="Edit"
                        className="icon-ghost-btn text-accent -mr-1"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(ev) => {
                          ev.stopPropagation();
                          handleDelete(b.id, b.title);
                        }}
                        aria-label={`Delete "${b.title}"`}
                        title="Delete block"
                        className="icon-ghost-btn text-danger -mr-1"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            {selectedBlocks.length === 0 && !isEditing && (
              <div className="panel flex flex-col items-center gap-1.5 px-4 py-6 text-center text-muted">
                <span className="icon-tile icon-tile-soft !h-9 !w-9 !rounded-xl">
                  <Sun className="h-4 w-4" />
                </span>
                <p className="text-sm text-ink">No blocks yet</p>
                <p className="text-xs">
                  Add your first block for {formatDayLabel(selectedDay)}.
                </p>
              </div>
            )}
          </div>
        )}
        </aside>
        </div>
      </main>
    </div>
  );
}
