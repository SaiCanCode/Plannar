import { useState } from "react";
import { Check, CheckCircle2, CheckSquare, Clock, Plus, Trash2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { formatTime } from "@/lib/utils";
import { useTasks } from "@/hooks/useTasks";
import { notifications, localTimeMs } from "@/lib/notifications";

export interface TodoItem {
  id: string;
  title: string;
  time: string | null;
  priority: "low" | "medium" | "high";
  completed: boolean;
}

const PRIORITY_VARIANT: Record<string, "muted" | "accent" | "danger"> = {
  low: "muted",
  medium: "accent",
  high: "danger",
};

const PRIORITY_LABEL: Record<string, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
};

function prettyTime(value: string | null): string | null {
  if (!value) return null;
  const d = new Date(`2000-01-01T${value}`);
  return Number.isNaN(d.getTime()) ? value.slice(0, 5) : formatTime(d);
}

export function TodoList() {
  const { tasks, loading, addTask, toggleTask, deleteTask } = useTasks();
  const [title, setTitle] = useState("");
  const [time, setTime] = useState("");
  const [priority, setPriority] = useState<"low" | "medium" | "high">("medium");

  const header = (badge: React.ReactNode) => (
    <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0 pb-3">
      <div className="flex items-center gap-2.5">
        <span className="icon-tile icon-tile-soft">
          <CheckSquare className="h-4 w-4" />
        </span>
        <CardTitle className="text-sm">To-do today</CardTitle>
      </div>
      {badge}
    </CardHeader>
  );

  if (loading) {
    return (
      <Card className="flex h-full flex-col">
        {header(<Badge variant="muted">Loading…</Badge>)}
        <CardContent>
          <div className="flex h-40 items-center justify-center text-sm text-muted">Loading tasks…</div>
        </CardContent>
      </Card>
    );
  }

  const addTodo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const id = await addTask({
      title: title.trim(),
      dueDate: null,
      dueTime: time || null,
      priority,
      category: "",
      goalId: null,
      completed: false,
      order: 0,
      completedAt: null,
    });
    if (!id) return;

    // Remind 10 minutes before a due time that's still ahead today.
    if (time) {
      const [h, m] = time.split(":").map(Number);
      if (!Number.isNaN(h)) {
        const at = localTimeMs(h, Number.isNaN(m) ? 0 : m);
        if (at > Date.now()) {
          notifications.schedule({
            id: `task-${id}`,
            kind: "task",
            title: `Due soon: ${title.trim()}`,
            body: "Check it off when you're done.",
            at,
            refId: id,
            leadMinutes: 10,
          });
        }
      }
    }

    setTitle("");
    setTime("");
    setPriority("medium");
  };

  const handleDelete = (id: string, title: string) => {
    if (!window.confirm(`Delete the task "${title}"?\n\nThis can't be undone.`)) return;
    deleteTask(id);
  };

  const active = tasks.filter((t) => !t.completed);
  const done = tasks.filter((t) => t.completed);

  return (
    <Card className="flex h-full flex-col">
      {header(
        <Badge variant={active.length === 0 ? "success" : "accent"}>
          {active.length === 0 ? "All clear" : `${active.length} left`}
        </Badge>
      )}

      <CardContent className="flex flex-1 flex-col">
        <form onSubmit={addTodo} className="mb-4 space-y-2">
          <Input
            aria-label="Task title"
            placeholder="Add a task…"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <div className="flex gap-2">
            <input
              type="time"
              aria-label="Due time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="input min-w-0 flex-1"
            />
            <select
              aria-label="Priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as "low" | "medium" | "high")}
              className="input w-[6.75rem] shrink-0"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
            <Button
              type="submit"
              variant="primary"
              aria-label="Add task"
              className="!w-11 shrink-0 !px-0"
            >
              <Plus className="h-4 w-4" strokeWidth={2.5} />
            </Button>
          </div>
        </form>

        <div className="space-y-2">
          {active.map((todo) => (
            <div key={todo.id} className="panel panel-hover group flex items-start gap-3 p-2.5">
              <button
                type="button"
                onClick={() => toggleTask(todo.id, true)}
                aria-label={`Mark "${todo.title}" as done`}
                className="check-btn mt-0.5"
              >
                <Check
                  className="h-3 w-3 opacity-0 transition-opacity duration-150 group-hover:opacity-100"
                  strokeWidth={3.5}
                />
              </button>
              <div className="min-w-0 flex-1">
                <p className="break-words text-sm font-medium leading-5 text-ink">{todo.title}</p>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                  {todo.dueTime && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted">
                      <Clock className="h-3 w-3" />
                      {prettyTime(todo.dueTime)}
                    </span>
                  )}
                  <Badge variant={PRIORITY_VARIANT[todo.priority] ?? "muted"} className="!px-2 !py-0.5 !text-[10px]">
                    {PRIORITY_LABEL[todo.priority] ?? todo.priority}
                  </Badge>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleDelete(todo.id, todo.title)}
                aria-label={`Delete "${todo.title}"`}
                title="Delete task"
                className="icon-ghost-btn -mr-1 -mt-1"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}

          {active.length === 0 && (
            <div className="panel flex flex-col items-center gap-1.5 px-4 py-7 text-center">
              <span className="icon-tile icon-tile-soft !h-9 !w-9 !rounded-xl">
                <CheckSquare className="h-4 w-4" />
              </span>
              <p className="text-sm font-medium text-ink">Nothing scheduled today</p>
              <p className="max-w-[220px] text-xs leading-relaxed text-muted">
                You're caught up. Add something above or enjoy the quiet.
              </p>
            </div>
          )}
        </div>

        {done.length > 0 && (
          <div className="mt-4 border-t border-border pt-3.5">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted">Done</span>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-success">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {done.length} completed
              </span>
            </div>
            <div className="max-h-60 space-y-1 overflow-y-auto pr-1">
              {done.map((todo) => (
                <div
                  key={todo.id}
                  className="group flex items-center gap-1 rounded-lg pr-1 transition-colors hover:bg-[color-mix(in_srgb,var(--pl-text-muted)_9%,transparent)]"
                >
                  <button
                    type="button"
                    onClick={() => toggleTask(todo.id, false)}
                    title="Move back to to-do"
                    className="flex min-w-0 flex-1 items-center gap-2 rounded-lg px-1.5 py-1 text-left text-sm text-muted transition-colors hover:text-ink"
                  >
                    <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[color:var(--pl-success)] text-white">
                      <Check className="h-2.5 w-2.5" strokeWidth={3.5} />
                    </span>
                    <span className="truncate line-through">{todo.title}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(todo.id, todo.title)}
                    aria-label={`Delete completed task "${todo.title}"`}
                    title="Delete task"
                    className="icon-ghost-btn !h-7 !w-7"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
