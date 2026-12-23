import { useEffect, useState } from "react";
import {
  Activity,
  AlertCircle,
  Brain,
  CalendarDays,
  CheckCircle2,
  Crosshair,
  Dumbbell,
  Flame,
  Loader2,
  Plus,
  Save,
  Scale,
  Timer,
  Trash2,
  Wind,
} from "lucide-react";
import { PageTopBar, AppFooter, QuickThemeButton } from "@/components/layout/PageTopBar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { SetupNotice } from "@/components/ui/SetupNotice";
import {
  EXERCISES,
  EXERCISE_CATEGORIES,
  exercisesByCategory,
  type Exercise,
  type ExerciseCategoryId,
  type ExerciseIntensity,
} from "@/data/exercises";
import {
  bmiCategory,
  bmiFor,
  caloriesFor,
  formatKg,
  healthyWeightRange,
} from "@/lib/fitness";
import { useBodyProfile, useExerciseLogs } from "@/hooks/useExercise";
import { cn, formatDayLabel, formatTime, localDateString } from "@/lib/utils";
import type { ExerciseLog } from "@/types";

const CATEGORY_ICONS: Record<ExerciseCategoryId, React.ElementType> = {
  mind: Brain,
  fat: Flame,
  body: Dumbbell,
  focus: Crosshair,
  breath: Wind,
};

const SHORT_LABEL: Record<ExerciseCategoryId, string> = {
  mind: "Mind",
  fat: "Fat burn",
  body: "Body",
  focus: "Focus",
  breath: "Breath",
};

/** Tiny phones (under 400px) need a shorter label for "Fat burn" so the 5 tabs stay on one row. */
const TINY_LABEL: Record<ExerciseCategoryId, string> = {
  ...SHORT_LABEL,
  fat: "Fat",
};

const INTENSITY_VARIANT: Record<ExerciseIntensity, "muted" | "accent" | "danger"> = {
  Light: "muted",
  Moderate: "accent",
  Vigorous: "danger",
};

const DURATIONS = [5, 10, 15, 20, 30];

function parsedNumber(value: string): number | null {
  if (!value.trim()) return null;
  const n = Number(value.replace(",", "."));
  return Number.isFinite(n) ? n : NaN;
}

export function ExercisePage() {
  const { stats, saveStats, sync } = useBodyProfile();
  const { logs, loading, missing, addLog, deleteLog } = useExerciseLogs();

  const [category, setCategory] = useState<ExerciseCategoryId>("mind");
  const [minutes, setMinutes] = useState(15);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [justLoggedId, setJustLoggedId] = useState<string | null>(null);
  const [logError, setLogError] = useState<string | null>(null);

  // Body stats form
  const [height, setHeight] = useState("");
  const [weight, setWeight] = useState("");
  const [age, setAge] = useState("");
  const [savingBody, setSavingBody] = useState(false);
  const [bodyError, setBodyError] = useState<string | null>(null);
  const [bodyNotice, setBodyNotice] = useState<string | null>(null);

  useEffect(() => {
    setHeight(stats.heightCm ? String(stats.heightCm) : "");
    setWeight(stats.weightKg ? String(stats.weightKg) : "");
    setAge(stats.age ? String(stats.age) : "");
  }, [stats.heightCm, stats.weightKg, stats.age]);

  useEffect(() => {
    if (!justLoggedId) return;
    const timer = window.setTimeout(() => setJustLoggedId(null), 1800);
    return () => window.clearTimeout(timer);
  }, [justLoggedId]);

  const todayKey = localDateString();
  const todayLogs = logs.filter((log) => {
    const d = new Date(log.loggedAt);
    return !Number.isNaN(d.getTime()) && localDateString(d) === todayKey;
  });
  const todayIds = new Set(todayLogs.map((log) => log.id));
  const earlierLogs = logs.filter((log) => !todayIds.has(log.id));

  const todayMinutes = todayLogs.reduce((sum, log) => sum + (Number(log.durationMin) || 0), 0);
  const todayCalories = todayLogs.reduce((sum, log) => sum + Math.round(Number(log.calories) || 0), 0);

  const bmi = bmiFor(stats.heightCm, stats.weightKg);
  const bmiInfo = bmiCategory(bmi);
  const healthyRange = healthyWeightRange(stats.heightCm);

  const activeCategory = EXERCISE_CATEGORIES.find((c) => c.id === category) ?? EXERCISE_CATEGORIES[0];
  const ActiveIcon = CATEGORY_ICONS[category];
  const list = exercisesByCategory(category);

  const handleSaveBody = async (e: React.FormEvent) => {
    e.preventDefault();
    const h = parsedNumber(height);
    const w = parsedNumber(weight);
    const a = parsedNumber(age);

    if (h !== null && (Number.isNaN(h) || h < 80 || h > 250)) {
      setBodyError("Height should be between 80 and 250 cm.");
      return;
    }
    if (w !== null && (Number.isNaN(w) || w < 20 || w > 400)) {
      setBodyError("Weight should be between 20 and 400 kg.");
      return;
    }
    if (a !== null && (Number.isNaN(a) || a < 10 || a > 120)) {
      setBodyError("Age should be between 10 and 120.");
      return;
    }
    if (h === null && w === null && a === null) {
      setBodyError("Add at least your height or weight.");
      return;
    }

    setBodyError(null);
    setBodyNotice(null);
    setSavingBody(true);
    const result = await saveStats({
      heightCm: h,
      weightKg: w,
      age: a === null ? null : Math.round(a),
    });
    setSavingBody(false);
    setBodyNotice(result === "synced" ? "Saved to your account." : "Saved on this device.");
  };

  const handleClearBody = async () => {
    if (!window.confirm("Clear your height, weight and age?\n\nThis only removes your body stats.")) return;
    setBodyError(null);
    setBodyNotice(null);
    setSavingBody(true);
    await saveStats({ heightCm: null, weightKg: null, age: null });
    setSavingBody(false);
    setBodyNotice("Body stats cleared.");
  };

  const handleLog = async (exercise: Exercise) => {
    if (busyId) return;
    const calories = caloriesFor(exercise.met, minutes, stats.weightKg);
    setBusyId(exercise.id);
    setLogError(null);
    const result = await addLog({
      exerciseId: exercise.id,
      exerciseName: exercise.name,
      category: exercise.category,
      durationMin: minutes,
      calories,
    });
    setBusyId(null);
    if (!result.ok) {
      setLogError(result.message ?? "Couldn't log that session.");
      return;
    }
    setJustLoggedId(exercise.id);
  };

  const handleDeleteLog = (log: ExerciseLog) => {
    const mins = Number(log.durationMin) || 0;
    if (!window.confirm(`Delete the ${log.exerciseName} session (${mins} min)?\n\nThis can't be undone.`)) return;
    deleteLog(log.id);
  };

  const renderLog = (log: ExerciseLog) => {
    const Icon = CATEGORY_ICONS[log.category as ExerciseCategoryId] ?? Activity;
    const cat = EXERCISE_CATEGORIES.find((c) => c.id === log.category);
    const d = new Date(log.loggedAt);
    const validDate = !Number.isNaN(d.getTime());
    const isToday = todayIds.has(log.id);
    const when = !validDate
      ? ""
      : isToday
        ? formatTime(d)
        : `${formatDayLabel(localDateString(d))}, ${formatTime(d)}`;

    return (
      <div key={log.id} className="panel panel-hover flex items-center gap-3 p-2.5">
        <span className="icon-tile icon-tile-soft !h-9 !w-9 !rounded-xl">
          <Icon className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium leading-5 text-ink">{log.exerciseName}</p>
          <p className="truncate text-[11px] text-muted">
            {cat?.name ?? "Exercise"}
            {when ? ` · ${when}` : ""}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <div className="font-display text-sm font-bold leading-tight text-ink tabular-nums">
            {Math.round(Number(log.calories) || 0)} kcal
          </div>
          <div className="text-[11px] text-muted tabular-nums">{Number(log.durationMin) || 0} min</div>
        </div>
        <button
          type="button"
          onClick={() => handleDeleteLog(log)}
          aria-label={`Delete log for ${log.exerciseName}`}
          title="Delete session"
          className="icon-ghost-btn -my-1 -mr-1"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    );
  };

  const hasBodyStats = stats.heightCm !== null || stats.weightKg !== null || stats.age !== null;
  const weightNote = stats.weightKg
    ? `Calories are estimated with your weight (${formatKg(stats.weightKg)}).`
    : "Calories use a 65 kg baseline. Add your weight for a personal estimate.";

  return (
    <div className="flex flex-1 flex-col">
      <PageTopBar eyebrow="Move with intent" title="Exercise">
        <QuickThemeButton />
      </PageTopBar>

      <main className="mx-auto w-full max-w-6xl flex-1 px-5 pb-4 pt-5 sm:px-7 lg:px-10 lg:pt-7">
        <div className="stagger space-y-5">
          {/* ------------------------------------------------ Today + body stats */}
          <div className="grid gap-5 lg:grid-cols-12">
            <Card className="card-static lg:col-span-7">
              <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0 pb-3">
                <div className="flex items-center gap-2.5">
                  <span className="icon-tile icon-tile-soft">
                    <Activity className="h-4 w-4" />
                  </span>
                  <div>
                    <CardTitle className="text-sm">Today's movement</CardTitle>
                    <p className="text-[11px] text-muted">Every session counts.</p>
                  </div>
                </div>
                <Badge variant={todayLogs.length > 0 ? "success" : "muted"}>
                  {todayLogs.length > 0
                    ? `${todayLogs.length} session${todayLogs.length === 1 ? "" : "s"}`
                    : "Rest day"}
                </Badge>
              </CardHeader>

              <CardContent>
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="panel flex min-w-0 items-center gap-2.5 p-3">
                    <span className="icon-tile icon-tile-soft !h-9 !w-9 !rounded-xl max-[400px]:hidden">
                      <Timer className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted">Minutes</div>
                      <div className="truncate font-display text-lg font-bold leading-tight text-ink tabular-nums">
                        {todayMinutes}
                      </div>
                    </div>
                  </div>
                  <div className="panel flex min-w-0 items-center gap-2.5 p-3">
                    <span className="icon-tile icon-tile-soft !h-9 !w-9 !rounded-xl max-[400px]:hidden">
                      <Flame className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted">Energy</div>
                      <div className="truncate font-display text-lg font-bold leading-tight text-ink tabular-nums">
                        {todayCalories} kcal
                      </div>
                    </div>
                  </div>
                  <div className="panel flex min-w-0 items-center gap-2.5 p-3">
                    <span className="icon-tile icon-tile-soft !h-9 !w-9 !rounded-xl max-[400px]:hidden">
                      <Dumbbell className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted">Sessions</div>
                      <div className="truncate font-display text-lg font-bold leading-tight text-ink tabular-nums">
                        {todayLogs.length}
                      </div>
                    </div>
                  </div>
                </div>
                <p className="mt-3 text-[11px] leading-relaxed text-muted">
                  {weightNote} Estimates use the MET formula (MET × 3.5 × kg ÷ 200 per minute) with values
                  from the Adult Compendium of Physical Activities.
                </p>
              </CardContent>
            </Card>

            <Card className="card-static lg:col-span-5">
              <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0 pb-3">
                <div className="flex items-center gap-2.5">
                  <span className="icon-tile icon-tile-soft">
                    <Scale className="h-4 w-4" />
                  </span>
                  <div>
                    <CardTitle className="text-sm">Body stats</CardTitle>
                    <p className="text-[11px] text-muted">Just the basics for calorie + BMI estimates.</p>
                  </div>
                </div>
                <Badge variant="muted">Minimal</Badge>
              </CardHeader>

              <CardContent>
                <form onSubmit={handleSaveBody} noValidate className="space-y-3">
                  <div className="grid grid-cols-3 gap-2">
                    <label className="block min-w-0">
                      <span className="block text-[10px] font-bold uppercase tracking-[0.1em] text-muted">
                        Height <span className="font-medium normal-case tracking-normal">cm</span>
                      </span>
                      <input
                        type="number"
                        min={80}
                        max={250}
                        step="0.1"
                        inputMode="decimal"
                        aria-label="Height in centimetres"
                        placeholder="170"
                        value={height}
                        onChange={(e) => {
                          setHeight(e.target.value);
                          if (bodyError) setBodyError(null);
                          if (bodyNotice) setBodyNotice(null);
                        }}
                        className="input mt-1.5 !px-2.5 tabular-nums"
                      />
                    </label>
                    <label className="block min-w-0">
                      <span className="block text-[10px] font-bold uppercase tracking-[0.1em] text-muted">
                        Weight <span className="font-medium normal-case tracking-normal">kg</span>
                      </span>
                      <input
                        type="number"
                        min={20}
                        max={400}
                        step="0.1"
                        inputMode="decimal"
                        aria-label="Weight in kilograms"
                        placeholder="65"
                        value={weight}
                        onChange={(e) => {
                          setWeight(e.target.value);
                          if (bodyError) setBodyError(null);
                          if (bodyNotice) setBodyNotice(null);
                        }}
                        className="input mt-1.5 !px-2.5 tabular-nums"
                      />
                    </label>
                    <label className="block min-w-0">
                      <span className="block text-[10px] font-bold uppercase tracking-[0.1em] text-muted">
                        Age <span className="font-medium normal-case tracking-normal">opt.</span>
                      </span>
                      <input
                        type="number"
                        min={10}
                        max={120}
                        step="1"
                        inputMode="numeric"
                        aria-label="Age (optional)"
                        placeholder="25"
                        value={age}
                        onChange={(e) => {
                          setAge(e.target.value);
                          if (bodyError) setBodyError(null);
                          if (bodyNotice) setBodyNotice(null);
                        }}
                        className="input mt-1.5 !px-2.5 tabular-nums"
                      />
                    </label>
                  </div>

                  {bodyError && (
                    <p role="alert" className="text-xs font-medium leading-relaxed text-danger">
                      {bodyError}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0 flex-1 text-[11px] leading-relaxed text-muted">
                      {bodyNotice ? (
                        <span role="status" className="inline-flex items-center gap-1 font-semibold text-success">
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                          {bodyNotice}
                        </span>
                      ) : sync === "synced" ? (
                        "Synced to your account."
                      ) : (
                        "Saved on this device. Run schema.sql to sync across devices."
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {hasBodyStats && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={handleClearBody}
                          disabled={savingBody}
                        >
                          Clear
                        </Button>
                      )}
                      <Button type="submit" variant="primary" size="sm" disabled={savingBody}>
                        {savingBody ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Save className="h-3.5 w-3.5" />
                        )}
                        Save
                      </Button>
                    </div>
                  </div>
                </form>

                <div className="panel mt-3.5 flex items-center gap-3 p-3">
                  <span className="icon-tile icon-tile-accent !h-10 !w-10 !rounded-xl">
                    <Scale className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    {bmi !== null && bmiInfo ? (
                      <>
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                          <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted">BMI</span>
                          <span className="font-display text-xl font-bold leading-none text-ink tabular-nums">
                            {bmi.toFixed(1)}
                          </span>
                          <span
                            className={cn(
                              "text-[11px] font-semibold",
                              bmiInfo.tone === "success"
                                ? "text-success"
                                : bmiInfo.tone === "danger"
                                  ? "text-danger"
                                  : "text-accent"
                            )}
                          >
                            {bmiInfo.label}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] leading-relaxed text-muted">
                          {healthyRange
                            ? `Healthy weight for ${stats.heightCm} cm: ${formatKg(healthyRange[0])} to ${formatKg(healthyRange[1])}. `
                            : ""}
                          BMI is a rough screening number, not a verdict.
                        </p>
                      </>
                    ) : (
                      <>
                        <div className="text-xs font-semibold text-ink">BMI appears here</div>
                        <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
                          Add height and weight, then press Save. Your calorie estimates adapt to your weight
                          too.
                        </p>
                      </>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* ------------------------------------------------ Exercise library */}
          <Card className="card-static">
            <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0 pb-1">
              <div className="flex items-center gap-2.5">
                <span className="icon-tile icon-tile-soft">
                  <Dumbbell className="h-4 w-4" />
                </span>
                <div>
                  <CardTitle className="text-sm">Exercise library</CardTitle>
                  <p className="text-[11px] text-muted">
                    {EXERCISES.length} moves across five goals. Pick a category, choose your time, log it.
                  </p>
                </div>
              </div>
            </CardHeader>

            <CardContent>
              <div role="tablist" aria-label="Exercise goal" className="seg w-full">
                {EXERCISE_CATEGORIES.map((c) => {
                  const Icon = CATEGORY_ICONS[c.id];
                  const active = category === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      title={c.name}
                      onClick={() => {
                        setCategory(c.id);
                        setLogError(null);
                      }}
                      className={cn(
                        "seg-btn whitespace-nowrap !px-1.5 !text-xs sm:!px-3.5 sm:!text-[13px]",
                        active && "seg-btn-active"
                      )}
                    >
                      <Icon className="hidden h-3.5 w-3.5 shrink-0 sm:block" />
                      <span className="min-[400px]:hidden">{TINY_LABEL[c.id]}</span>
                      <span className="hidden min-[400px]:inline sm:hidden">{SHORT_LABEL[c.id]}</span>
                      <span className="hidden sm:inline">{c.name}</span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
                  Session length <span className="font-normal normal-case tracking-normal">(minutes)</span>
                </span>
                <div role="group" aria-label="Session length in minutes" className="seg">
                  {DURATIONS.map((d) => {
                    const active = minutes === d;
                    return (
                      <button
                        key={d}
                        type="button"
                        aria-pressed={active}
                        aria-label={`${d} minutes`}
                        onClick={() => {
                          setMinutes(d);
                          setLogError(null);
                        }}
                        className={cn(
                          "seg-btn min-w-[2.6rem] !px-2.5 tabular-nums",
                          active && "seg-btn-active"
                        )}
                      >
                        {d}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-3 flex items-start gap-2 rounded-xl tint-accent px-3 py-2.5 text-xs leading-relaxed text-muted">
                <ActiveIcon className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                <p>
                  <span className="font-semibold text-ink">{activeCategory.name}: </span>
                  {activeCategory.blurb}
                </p>
              </div>

              {logError && (
                <div
                  role="alert"
                  className="tint-danger tint-danger-border mt-3 flex items-start gap-2 rounded-xl border px-3 py-2.5 text-xs leading-relaxed text-danger"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span className="min-w-0 break-words">{logError}</span>
                </div>
              )}

              <div className="mt-4 grid gap-3 md:grid-cols-2">
                {list.map((exercise) => {
                  const kcal = caloriesFor(exercise.met, minutes, stats.weightKg);
                  const busy = busyId === exercise.id;
                  const justLogged = justLoggedId === exercise.id;
                  return (
                    <article key={exercise.id} className="panel panel-hover flex flex-col gap-2.5 p-3.5">
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="min-w-0 break-words text-sm font-semibold leading-5 text-ink">
                          {exercise.name}
                        </h4>
                        <Badge
                          variant={INTENSITY_VARIANT[exercise.intensity]}
                          className="!px-2 !py-0.5 !text-[10px]"
                        >
                          {exercise.intensity}
                        </Badge>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium text-muted">
                        <span className="inline-flex items-center gap-1">
                          <Activity className="h-3 w-3" />
                          {exercise.met} MET
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Dumbbell className="h-3 w-3" />
                          {exercise.equipment === "None" ? "No equipment" : exercise.equipment}
                        </span>
                      </div>

                      <p className="text-xs leading-relaxed text-muted">
                        <span className="font-semibold text-ink">How: </span>
                        {exercise.cues}
                      </p>
                      <p className="text-xs leading-relaxed text-muted">
                        <span className="font-semibold text-accent">Why: </span>
                        {exercise.benefit}
                      </p>

                      <div className="mt-auto flex items-center justify-between gap-2 border-t border-border pt-2.5">
                        <span className="min-w-0 text-xs font-semibold text-ink tabular-nums">
                          ~{kcal} kcal <span className="font-normal text-muted">· {minutes} min</span>
                        </span>
                        <Button
                          type="button"
                          size="sm"
                          variant="soft"
                          onClick={() => handleLog(exercise)}
                          disabled={!!busyId}
                          aria-label={`Log ${exercise.name} for ${minutes} minutes`}
                          className={cn("shrink-0", justLogged && "!text-success")}
                        >
                          {busy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : justLogged ? (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          ) : (
                            <Plus className="h-3.5 w-3.5" strokeWidth={2.5} />
                          )}
                          {justLogged ? "Logged" : busy ? "Logging" : "Log"}
                        </Button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* ------------------------------------------------ Session log */}
          <Card className="card-static">
            <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0 pb-3">
              <div className="flex items-center gap-2.5">
                <span className="icon-tile icon-tile-soft">
                  <CalendarDays className="h-4 w-4" />
                </span>
                <div>
                  <CardTitle className="text-sm">Session log</CardTitle>
                  <p className="text-[11px] text-muted">Newest first. Delete anything logged by mistake.</p>
                </div>
              </div>
              {todayMinutes > 0 && <Badge variant="success">{todayMinutes} min today</Badge>}
            </CardHeader>

            <CardContent>
              {missing ? (
                <SetupNotice />
              ) : loading ? (
                <div className="flex h-32 items-center justify-center text-sm text-muted">Loading session log.</div>
              ) : logs.length === 0 ? (
                <div className="panel flex flex-col items-center justify-center gap-1.5 px-4 py-9 text-center">
                  <span className="icon-tile icon-tile-soft !h-10 !w-10 !rounded-xl">
                    <Dumbbell className="h-5 w-5" />
                  </span>
                  <p className="text-sm font-medium text-ink">Nothing logged yet</p>
                  <p className="max-w-[300px] text-xs leading-relaxed text-muted">
                    Choose a move from the library above, set your session length and press Log. It will show
                    up here with your minutes and estimated calories.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <div className="px-1 text-[10px] font-bold uppercase tracking-[0.14em] text-muted">
                      Today
                    </div>
                    {todayLogs.length === 0 ? (
                      <p className="px-1 text-xs leading-relaxed text-muted">
                        Nothing logged yet today. Pick a move above and press Log.
                      </p>
                    ) : (
                      todayLogs.map(renderLog)
                    )}
                  </div>

                  {earlierLogs.length > 0 && (
                    <div className="space-y-2">
                      <div className="px-1 text-[10px] font-bold uppercase tracking-[0.14em] text-muted">
                        Earlier
                      </div>
                      {earlierLogs.map(renderLog)}
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </main>

      <AppFooter />
    </div>
  );
}
