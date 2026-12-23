import { useState } from "react";
import { CheckCircle2, Plus, Target, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { WidgetLink } from "@/components/ui/WidgetLink";
import { useGoals } from "@/hooks/useGoals";

export interface GoalItem {
  id: string;
  title: string;
  progress: number;
  status: "active" | "paused" | "completed";
}

export function GoalsGrid({ className, showLink = true }: { className?: string; showLink?: boolean }) {
  const { goals, loading, addGoal, updateProgress, deleteGoal } = useGoals();
  const [newTitle, setNewTitle] = useState("");

  const completedCount = goals.filter((g) => g.status === "completed").length;

  const handleDelete = (id: string, title: string) => {
    if (!window.confirm(`Delete the goal "${title}"?\n\nThis can't be undone.`)) return;
    deleteGoal(id);
  };

  const header = (badge: React.ReactNode) => (
    <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0 pb-3">
      <div className="flex items-center gap-2.5">
        <span className="icon-tile icon-tile-soft">
          <Target className="h-4 w-4" />
        </span>
        <div>
          <CardTitle className="text-sm">Your goals</CardTitle>
          <p className="text-[11px] text-muted">Small steps, compounding.</p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {badge}
        {showLink && <WidgetLink to="/goals" label="Open Goals page" className="-mr-1.5" />}
      </div>
    </CardHeader>
  );

  if (loading) {
    return (
      <Card className={cn("flex h-full flex-col", className)}>
        {header(<Badge variant="muted">Loading.</Badge>)}
        <CardContent>
          <div className="flex h-40 items-center justify-center text-sm text-muted">Loading goals.</div>
        </CardContent>
      </Card>
    );
  }

  const handleAddGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    addGoal({
      title: newTitle.trim(),
      description: "",
      targetDate: null,
      progress: 0,
      status: "active",
      order: 0,
    });
    setNewTitle("");
  };

  return (
    <Card className={cn("flex h-full flex-col", className)}>
      {header(
        <Badge variant={completedCount > 0 ? "success" : "muted"}>
          {completedCount} / {goals.length} done
        </Badge>
      )}

      <CardContent className="flex flex-1 flex-col">
        <form onSubmit={handleAddGoal} className="mb-4 flex gap-2">
          <Input
            aria-label="New goal title"
            placeholder="Add a goal."
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            className="min-w-0 flex-1"
          />
          <Button
            type="submit"
            variant="primary"
            aria-label="Add goal"
            className="!w-11 shrink-0 !px-0"
          >
            <Plus className="h-4 w-4" strokeWidth={2.5} />
          </Button>
        </form>

        {goals.length === 0 ? (
          <div className="panel flex flex-1 flex-col items-center justify-center gap-1.5 px-4 py-9 text-center">
            <span className="icon-tile icon-tile-soft !h-10 !w-10 !rounded-xl">
              <Target className="h-5 w-5" />
            </span>
            <p className="text-sm font-medium text-ink">No goals yet. Zero pressure.</p>
            <p className="max-w-[260px] text-xs leading-relaxed text-muted">
              Add your first goal above, then nudge it forward ten percent at a time.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {goals.map((goal) => {
              const isDone = goal.status === "completed";
              return (
                <div
                  key={goal.id}
                  className={cn(
                    "panel panel-hover flex min-w-0 flex-col gap-2.5 p-3.5",
                    isDone && "tint-success tint-success-border"
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={cn(
                        "min-w-0 break-words text-[13px] font-semibold leading-5",
                        isDone ? "text-success line-through" : "text-ink"
                      )}
                    >
                      {goal.title}
                    </span>
                    <div className="flex shrink-0 items-center gap-0.5">
                      <Badge
                        variant={isDone ? "success" : goal.status === "paused" ? "muted" : "accent"}
                        className="!px-2 !py-0.5 !text-[10px]"
                      >
                        {isDone ? "Done" : goal.status === "paused" ? "Paused" : "Active"}
                      </Badge>
                      <button
                        type="button"
                        onClick={() => handleDelete(goal.id, goal.title)}
                        aria-label={`Delete goal "${goal.title}"`}
                        title="Delete goal"
                        className="icon-ghost-btn !h-7 !w-7"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="progress-track">
                    <div
                      className={cn("progress-fill", isDone && "progress-fill-success")}
                      style={{ width: `${Math.max(0, Math.min(100, goal.progress))}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-muted">
                      {isDone && <CheckCircle2 className="h-3.5 w-3.5 text-success" />}
                      {goal.progress}%
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        aria-label={`Decrease progress for "${goal.title}"`}
                        onClick={() =>
                          updateProgress(goal.id, Math.max(0, goal.progress - 10), goal.status)
                        }
                        className="step-btn step-btn-muted"
                      >
                        -
                      </button>
                      <button
                        type="button"
                        aria-label={`Increase progress for "${goal.title}"`}
                        onClick={() =>
                          updateProgress(
                            goal.id,
                            Math.min(100, goal.progress + 10),
                            goal.progress >= 90 ? "completed" : "active"
                          )
                        }
                        className="step-btn step-btn-accent"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
