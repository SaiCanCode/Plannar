import { useState } from "react";
import { CalendarClock, Plus, Trash2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { useSchedule } from "@/hooks/useSchedule";
import { TimePicker } from "@/components/ui/TimePicker";
import { cn } from "@/lib/utils";
import { notifications } from "@/lib/notifications";
import { localDateStringFromISO, localDateString } from "@/lib/utils";
import { pushBlock } from "@/lib/googleCalendar";

export interface ScheduleBlockView {
  id: string;
  title: string;
  time: string;
  color: string;
}

function blockTime(value: unknown): string {
  if (value == null) return "--:--";
  const d = new Date(value as string);
  if (!Number.isNaN(d.getTime())) {
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }
  // Postgres `time` columns come back as "HH:MM:SS"
  return String(value).slice(0, 5);
}

const LEAD_MINUTES = 10;

export function TodaySchedule() {
  const { blocks, addBlock, deleteBlock } = useSchedule();
  const today = localDateString();
  const todayBlocks = blocks.filter(
    (b) => localDateStringFromISO(b.start) === today
  );

  const [title, setTitle] = useState("");
  const [time, setTime] = useState("");
  const [allDay, setAllDay] = useState(false);

  const handleAddBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = title.trim();
    if (!clean) return;

    const start = new Date();
    start.setHours(0, 0, 0, 0);
    if (!allDay && time) {
      const [h, m] = time.split(":").map(Number);
      if (!Number.isNaN(h)) start.setHours(h, Number.isNaN(m) ? 0 : m, 0, 0);
    }
    const end = new Date(start.getTime() + (allDay ? 23 * 60 + 59 : 60) * 60 * 1000);

    const id = await addBlock({
      title: clean,
      start: start.toISOString(),
      end: end.toISOString(),
      color: "accent",
      allDay,
    });
    if (!id) return;

    if (!allDay) {
      const startMS = start.getTime();
      const now = Date.now();
      if (startMS > now) {
        notifications.schedule({
          id: `schedule-${id}`,
          kind: "schedule",
          title: `Upcoming: ${clean}`,
          body: "Your time block starts in 10 minutes.",
          at: startMS,
          refId: id,
          leadMinutes: LEAD_MINUTES,
        });
      }
    }
    try {
      const resp = await pushBlock({
        id,
        title: clean,
        start: start.toISOString(),
        end: end.toISOString(),
      });
      if (!resp.ok) {
        // non-fatal: block exists locally even if Google Calendar couldn't be updated
      }
    } catch {
      // ignore network failures for the optional Google push
    }

    setTitle("");
    setTime("");
    setAllDay(false);
  };

  const handleDeleteBlock = (id: string, title: string) => {
    if (!window.confirm(`Delete the time block "${title}"?\n\nThis can't be undone.`)) return;
    deleteBlock(id);
  };

  const todayLabel = new Date().toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });

  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0 pb-3">
        <div className="flex items-center gap-2.5">
          <span className="icon-tile icon-tile-soft">
            <CalendarClock className="h-4 w-4" />
          </span>
          <CardTitle className="text-sm">Today's schedule</CardTitle>
        </div>
        <Badge variant={todayBlocks.length > 0 ? "accent" : "muted"}>
          {todayBlocks.length > 0
            ? `${todayBlocks.length} block${todayBlocks.length === 1 ? "" : "s"}`
            : todayLabel}
        </Badge>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col">
        <div className="space-y-2">
          {todayBlocks.map((block) => (
            <div key={block.id} className="panel panel-hover flex items-center gap-3 p-2.5 pl-3">
              <span className="h-8 w-1.5 shrink-0 rounded-full bg-[color:var(--pl-accent)] shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_3px_6px_-2px_rgba(0,0,0,0.25)]" />
              <span className="w-[4.5rem] shrink-0 font-mono text-[11px] font-medium text-muted">
                {blockTime(block.start)}
              </span>
              <span className="min-w-0 flex-1 break-words text-sm font-medium leading-5 text-ink">
                {block.title}
              </span>
              {block.allDay && (
                <Badge variant="muted" className="!text-[10px] !px-2 !py-0.5 shrink-0">
                  All day
                </Badge>
              )}
              <button
                type="button"
                onClick={() => handleDeleteBlock(block.id, block.title)}
                aria-label={`Delete time block "${block.title}"`}
                title="Delete block"
                className="icon-ghost-btn -my-1 -mr-1"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}

          {todayBlocks.length === 0 && (
            <div className="panel flex flex-col items-center gap-1.5 px-4 py-6 text-center">
              <span className="icon-tile icon-tile-soft !h-9 !w-9 !rounded-xl">
                <CalendarClock className="h-4 w-4" />
              </span>
              <p className="text-sm font-medium text-ink">Your day is wide open</p>
              <p className="max-w-[220px] text-xs leading-relaxed text-muted">
                Add your first time block below and build the shape of today.
              </p>
            </div>
          )}

          <form onSubmit={handleAddBlock} className="mt-4 space-y-2 border-t border-border pt-4">
            <Input
              aria-label="Time block title"
              placeholder="New time block — e.g. Deep work"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <div className="flex gap-2">
              <TimePicker
                label="Start time"
                value={time}
                onChange={setTime}
                placeholder="e.g. 09:30"
                leadMinutes={LEAD_MINUTES}
              />
              <div className="flex items-end gap-2">
                <button
                  type="button"
                  role="switch"
                  aria-checked={allDay}
                  onClick={() => setAllDay(!allDay)}
                  className={cn("motion-switch", allDay && "motion-switch-on")}
                >
                  <span className="motion-switch-knob" />
                </button>
                <span className="text-[11px] text-muted shrink-0">All day</span>
              </div>
              <Button type="submit" variant="primary" className="shrink-0">
                <Plus className="h-4 w-4" strokeWidth={2.5} />
                Add block
              </Button>
            </div>
          </form>
        </div>
      </CardContent>
    </Card>
  );
}
