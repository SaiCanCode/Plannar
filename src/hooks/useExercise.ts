import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/supabase";
import { type BodyStats, type ExerciseLog } from "@/types";
import { fromRow, toRow } from "@/lib/mappers";
import { isMissingTable, friendlyTableError } from "@/lib/errors";
import { onDataChanged } from "@/lib/events";
import { successToast } from "@/lib/toasts";
import { haptic } from "@/lib/haptics";

const BODY_KEY = "plannar-body";

const EMPTY_STATS: BodyStats = { heightCm: null, weightKg: null, age: null };

function readLocalBody(): BodyStats {
  if (typeof window === "undefined") return EMPTY_STATS;
  try {
    const raw = window.localStorage.getItem(BODY_KEY);
    if (!raw) return EMPTY_STATS;
    const parsed = JSON.parse(raw) as Partial<BodyStats>;
    const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : null);
    return { heightCm: num(parsed.heightCm), weightKg: num(parsed.weightKg), age: num(parsed.age) };
  } catch {
    return EMPTY_STATS;
  }
}

function writeLocalBody(stats: BodyStats) {
  try {
    window.localStorage.setItem(BODY_KEY, JSON.stringify(stats));
  } catch {
    // storage unavailable - the cloud copy still works
  }
}

function hasAny(stats: BodyStats) {
  return stats.heightCm !== null || stats.weightKg !== null || stats.age !== null;
}

function toPositive(value: unknown): number | null {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/**
 * Minimal body profile (height, weight, optional age). Saved on this device
 * instantly and mirrored to Supabase `user_profiles` when that table exists.
 * If the table is missing the module simply keeps the numbers locally.
 */
export function useBodyProfile() {
  const [stats, setStats] = useState<BodyStats>(readLocalBody);
  const [sync, setSync] = useState<"local" | "saving" | "synced">("local");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        if (active) setLoaded(true);
        return;
      }

      const local = readLocalBody();
      const { data, error } = await supabase
        .from("user_profiles")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();

      if (!active) return;

      if (!error && data) {
        const row = fromRow<BodyStats>(data);
        const cloud: BodyStats = {
          heightCm: toPositive(row.heightCm),
          weightKg: toPositive(row.weightKg),
          age: toPositive(row.age),
        };
        if (hasAny(cloud)) {
          setStats(cloud);
          writeLocalBody(cloud);
          setSync("synced");
        } else if (hasAny(local)) {
          const { error: upError } = await supabase
            .from("user_profiles")
            .upsert(
              { user_id: user.id, ...toRow(local), updated_at: new Date().toISOString() },
              { onConflict: "user_id" }
            );
          if (active) setSync(upError ? "local" : "synced");
        }
      } else if (!error) {
        // No profile row yet: seed it from local values if we have any.
        if (hasAny(local)) {
          const { error: upError } = await supabase
            .from("user_profiles")
            .upsert(
              { user_id: user.id, ...toRow(local), updated_at: new Date().toISOString() },
              { onConflict: "user_id" }
            );
          if (active) setSync(upError ? "local" : "synced");
        }
      } else {
        setSync("local");
      }
      if (active) setLoaded(true);
    })();
    return () => {
      active = false;
    };
  }, []);

  const saveStats = useCallback(async (next: BodyStats) => {
    setStats(next);
    writeLocalBody(next);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setSync("local");
      successToast(hasAny(next) ? "Body stats saved on this device." : "Body stats cleared.");
      return "local" as const;
    }
    setSync("saving");
    const { error } = await supabase.from("user_profiles").upsert(
      { user_id: user.id, ...toRow(next), updated_at: new Date().toISOString() },
      { onConflict: "user_id" }
    );
    const result = error ? ("local" as const) : ("synced" as const);
    setSync(result);
    successToast(hasAny(next) ? "Body stats saved." : "Body stats cleared.");
    haptic("light");
    return result;
  }, []);

  return { stats, saveStats, sync, loaded };
}

export function useExerciseLogs() {
  const [logs, setLogs] = useState<ExerciseLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);

  const fetchLogs = useCallback(async () => {
    const { data, error } = await supabase
      .from("exercise_logs")
      .select("*")
      .order("logged_at", { ascending: false })
      .limit(60);

    if (!error && data) {
      setError(null);
      setMissing(false);
      setLogs(data.map((row) => fromRow<ExerciseLog>(row)));
    } else if (error) {
      console.error("Failed to load exercise log:", error.message);
      setError(error.message);
      setMissing(isMissingTable(error));
      setLogs([]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" && session) {
        fetchLogs();
      } else if (event === "SIGNED_OUT") {
        setLogs([]);
        setLoading(false);
      }
    });

    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) {
        fetchLogs();
      } else {
        setLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, [fetchLogs]);

  useEffect(() => onDataChanged("exercise_logs", fetchLogs), [fetchLogs]);

  const addLog = useCallback(
    async (entry: {
      exerciseId: string;
      exerciseName: string;
      category: string;
      durationMin: number;
      calories: number;
    }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return { ok: false, message: "You need to be signed in." };

      const payload = {
        user_id: user.id,
        exercise_id: entry.exerciseId,
        exercise_name: entry.exerciseName,
        category: entry.category,
        duration_min: entry.durationMin,
        calories: Math.round(entry.calories),
        logged_at: new Date().toISOString(),
      };
      const { data, error } = await supabase
        .from("exercise_logs")
        .insert(payload)
        .select()
        .single();

      if (error) {
        console.error("Failed to log exercise:", error.message);
        setError(error.message);
        setMissing(isMissingTable(error));
        return { ok: false, message: friendlyTableError(error, "exercise_logs") };
      }
      if (data) {
        setLogs((prev) => [fromRow<ExerciseLog>(data), ...prev].slice(0, 60));
        setError(null);
        setMissing(false);
        successToast("Session logged.");
        haptic("success");
      }
      return { ok: true };
    },
    []
  );

  const deleteLog = useCallback(async (id: string) => {
    const { error } = await supabase.from("exercise_logs").delete().eq("id", id);
    if (error) {
      console.error("Failed to delete exercise log:", error.message);
      return false;
    }
    setLogs((prev) => prev.filter((l) => l.id !== id));
    successToast("Session deleted.");
    haptic("light");
    return true;
  }, []);

  return { logs, loading, error, missing, addLog, deleteLog, refetch: fetchLogs };
}
