import { useState } from "react";
import {
  BookOpen,
  Check,
  Droplets,
  Flame,
  Moon,
  PenLine,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { WidgetLink } from "@/components/ui/WidgetLink";
import { useHabits } from "@/hooks/useHabits";
import { cn, localDateString } from "@/lib/utils";
import {
  FIXED_HABIT_KINDS,
  customHabitName,
  habitIconFor,
  isCustomHabitKind,
  type FixedHabitKind,
} from "@/lib/habitKinds";
import type { Habit } from "@/types";

const HABIT_CONFIG: Record<FixedHabitKind, { name: string; icon: React.ElementType; goal: string }> = {
  focus: { name: "Deep work", icon: BookOpen, goal: "Daily focus" },
  water: { name: "Water", icon: Droplets, goal: "8 glasses" },
  sleep: { name: "Sleep 7h+", icon: Moon, goal: "Nightly" },
  journal: { name: "Journal", icon: PenLine, goal: "Daily" },
};

interface HabitTile {
  key: string;
  kind: string;
  name: string;
  goal: string;
  icon: React.ElementType;
  custom: boolean;
  habit?: Habit;
}

export function HabitStreaks({ className, showLink = true }: { className?: string; showLink?: boolean }) {
  const { habits, loading, logHabit, resetHabit, createHabit } = useHabits();
  const [newName, setNewName] = useState("");
  const [addError, setAddError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const header = (badge: React.ReactNode) => (
    <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0 pb-3">
      <div className="flex items-center gap-2.5">
        <span className="icon-tile icon-tile-soft">
          <Flame className="h-4 w-4" />
        </span>
        <div>
          <CardTitle className="text-sm">Streaks</CardTitle>
          <p className="text-[11px] text-muted">Show up, keep the flame.</p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {badge}
        {showLink && <WidgetLink to="/habits" label="Open Habits page" className="-mr-1.5" />}
      </div>
    </CardHeader>
  );

  if (loading) {
    return (
      <Card className={cn("flex h-full flex-col", className)}>
        {header(<Badge variant="muted">Loading.</Badge>)}
        <CardContent>
          <div className="flex h-40 items-center justify-center text-sm text-muted">Loading habits.</div>
        </CardContent>
      </Card>
    );
  }

  const today = localDateString();
  const customHabits = habits
    .filter((h) => isCustomHabitKind(h.kind))
    .sort((a, b) => String(a.createdAt ?? "").localeCompare(String(b.createdAt ?? "")));

  const tiles: HabitTile[] = [
    ...FIXED_HABIT_KINDS.map((kind) => {
      const config = HABIT_CONFIG[kind];
      return {
        key: kind,
        kind,
        name: config.name,
        goal: config.goal,
        icon: config.icon,
        custom: false,
        habit: habits.find((h) => h.kind === kind),
      };
    }),
    ...customHabits.map((habit) => ({
      key: habit.id,
      kind: habit.kind,
      name: customHabitName(habit.kind),
      goal: "Daily",
      icon: habitIconFor(habit.kind),
      custom: true,
      habit,
    })),
  ];

  const totalStreaks = habits.reduce((sum, h) => sum + (h.streak ?? 0), 0);

  const handleReset = (id: string, name: string, streak: number) => {
    if (
      !window.confirm(
        `Reset "${name}"?\n\nThis clears its ${streak}-day streak and log count so you can start fresh.`
      )
    ) {
      return;
    }
    void resetHabit(id);
  };

  const handleDelete = (id: string, name: string, streak: number) => {
    if (
      !window.confirm(
        `Delete "${name}"?\n\nThis removes the habit and its ${streak}-day streak history for good.`
      )
    ) {
      return;
    }
    void resetHabit(id);
  };

  const handleAdd = async (event: React.FormEvent) => {
    event.preventDefault();
    if (adding) return;
    setAdding(true);
    const result = await createHabit(newName);
    setAdding(false);
    if (result.ok) {
      setNewName("");
      setAddError(null);
    } else {
      setAddError(result.error ?? "Couldn't create the habit.");
    }
  };

  return (
    <Card className={cn("flex h-full flex-col", className)}>
      {header(<Badge variant="accent">{totalStreaks} day streak{totalStreaks === 1 ? "" : "s"}</Badge>)}

      <CardContent className="flex flex-1 flex-col">
        <div className="grid flex-1 auto-rows-fr grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-4 xl:grid-cols-2">
          {tiles.map((tile) => {
            const Icon = tile.icon;
            const habit = tile.habit;
            // DB rows use snake_case while local optimistic updates use camelCase.
            const raw = habit as (Habit & { last_date?: string | null }) | undefined;
            const lastLogged = raw?.lastDate ?? raw?.last_date ?? null;
            const loggedToday = lastLogged === today;
            const streak = habit?.streak ?? 0;

            return (
              <div key={tile.key} className="panel flex flex-col justify-between gap-3 p-3.5">
                <div className="flex items-start gap-2.5">
                  <span className="icon-tile icon-tile-soft !h-9 !w-9 !rounded-xl">
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1 pt-0.5">
                    <div className="truncate text-[13px] font-semibold leading-4 text-ink">{tile.name}</div>
                    <div className="truncate text-[11px] text-muted">{tile.goal}</div>
                  </div>
                  {habit && (
                    <button
                      type="button"
                      onClick={() =>
                        tile.custom
                          ? handleDelete(habit.id, tile.name, streak)
                          : handleReset(habit.id, tile.name, streak)
                      }
                      aria-label={tile.custom ? `Delete ${tile.name}` : `Reset ${tile.name} streak`}
                      title={tile.custom ? "Delete habit" : streak > 0 ? "Reset streak" : "Clear habit"}
                      className="icon-ghost-btn icon-ghost-btn-edit -mr-1.5 -mt-1.5 !h-7 !w-7"
                    >
                      {tile.custom ? <Trash2 className="h-3.5 w-3.5" /> : <RotateCcw className="h-3.5 w-3.5" />}
                    </button>
                  )}
                </div>

                <div className="flex items-baseline gap-1.5">
                  <span className="font-display text-3xl font-bold leading-none text-ink">{streak}</span>
                  <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted">
                    day streak
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => void logHabit(tile.kind)}
                  disabled={loggedToday}
                  className={cn(
                    "btn btn-sm w-full",
                    loggedToday
                      ? "tint-success tint-success-border-soft cursor-default !text-success !opacity-100"
                      : "btn-soft"
                  )}
                >
                  <Check className="h-3.5 w-3.5" strokeWidth={2.8} />
                  {loggedToday ? "Logged today" : "Log today"}
                </button>
              </div>
            );
          })}
        </div>

        <form onSubmit={handleAdd} className="mt-4 border-t border-border pt-3.5">
          <div className="flex gap-2">
            <div className="min-w-0 flex-1">
              <Input
                aria-label="New habit name"
                placeholder="New habit — e.g. Morning walk"
                value={newName}
                maxLength={48}
                onChange={(e) => {
                  setNewName(e.target.value);
                  if (addError) setAddError(null);
                }}
              />
            </div>
            <Button
              type="submit"
              variant="soft"
              className="shrink-0"
              disabled={!newName.trim() || adding}
              aria-label="Add habit"
            >
              <Plus className="h-4 w-4" strokeWidth={2.4} />
              Add habit
            </Button>
          </div>
          {addError && (
            <p className="mt-2 text-xs font-medium text-danger" role="alert">
              {addError}
            </p>
          )}
          <p className="mt-2.5 text-[11px] leading-relaxed text-muted">
            Create any habit you want — log it each day and watch the streak grow. It syncs to your
            account like the built-ins, and every habit gets its own icon automatically.
          </p>
        </form>
      </CardContent>
    </Card>
  );
}
