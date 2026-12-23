import { useMemo, useState } from "react";
import { BookHeart, CheckCircle2, Loader2, Trash2 } from "lucide-react";
import { PageTopBar, AppFooter, QuickThemeButton } from "@/components/layout/PageTopBar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { SetupNotice } from "@/components/ui/SetupNotice";
import { useJournal } from "@/hooks/useJournal";
import { cn, formatDayLabel, formatTime, localDateString } from "@/lib/utils";
import type { JournalEntry } from "@/types";

const MOODS = [
  { value: 1, emoji: "😞", label: "Low" },
  { value: 2, emoji: "😕", label: "Meh" },
  { value: 3, emoji: "😐", label: "Okay" },
  { value: 4, emoji: "🙂", label: "Good" },
  { value: 5, emoji: "😄", label: "Great" },
] as const;

function moodMeta(value: number | null) {
  if (value === null || value === undefined) return null;
  const n = Math.round(Number(value));
  return MOODS.find((m) => m.value === n) ?? null;
}

function dayLabel(day: string, today: string, yesterday: string): string {
  if (day === today) return "Today";
  if (day === yesterday) return "Yesterday";
  return formatDayLabel(day);
}

function entryTime(value: unknown): string {
  if (!value) return "";
  const d = new Date(value as string);
  return Number.isNaN(d.getTime()) ? "" : formatTime(d);
}

export function JournalPage() {
  const { entries, loading, missing, addEntry, deleteEntry } = useJournal();

  const today = localDateString();
  const yesterdayDate = new Date();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterday = localDateString(yesterdayDate);

  const [entryDate, setEntryDate] = useState(today);
  const [mood, setMood] = useState<number | null>(null);
  const [content, setContent] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const groups = useMemo(() => {
    const map = new Map<string, JournalEntry[]>();
    for (const entry of entries) {
      const key = String(entry.entryDate ?? "").slice(0, 10) || "Unknown";
      const list = map.get(key);
      if (list) list.push(entry);
      else map.set(key, [entry]);
    }
    return Array.from(map.entries()).sort((a, b) => (a[0] < b[0] ? 1 : -1));
  }, [entries]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = content.trim();
    if (!clean) {
      setFormError("Write a line or two before saving.");
      return;
    }
    if (!entryDate) {
      setFormError("Pick the day this entry belongs to.");
      return;
    }

    setSaving(true);
    setFormError(null);
    setNotice(null);
    const result = await addEntry({
      entryDate,
      content: clean,
      mood,
      sleepHours: null,
      waterGlasses: null,
    });
    setSaving(false);

    if (!result.ok) {
      setFormError(result.message ?? "Couldn't save that entry.");
      return;
    }
    setContent("");
    setMood(null);
    setNotice("Entry saved.");
  };

  const handleDelete = (entry: JournalEntry) => {
    const day = dayLabel(String(entry.entryDate ?? "").slice(0, 10), today, yesterday);
    if (!window.confirm(`Delete this journal entry from ${day}?\n\nThis can't be undone.`)) return;
    deleteEntry(entry.id);
  };

  return (
    <div className="flex flex-1 flex-col">
      <PageTopBar eyebrow="Think on paper" title="Journal">
        <QuickThemeButton />
      </PageTopBar>

      <main className="mx-auto w-full max-w-3xl flex-1 px-5 pb-4 pt-5 sm:px-7 lg:px-10 lg:pt-7">
        <div className="stagger space-y-5">
          {missing && <SetupNotice />}

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0 pb-3">
              <div className="flex items-center gap-2.5">
                <span className="icon-tile icon-tile-soft">
                  <BookHeart className="h-4 w-4" />
                </span>
                <div>
                  <CardTitle className="text-sm">New entry</CardTitle>
                  <p className="text-[11px] text-muted">A few honest lines. No audience.</p>
                </div>
              </div>
            </CardHeader>

            <CardContent>
              <form onSubmit={handleSave} noValidate>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                  <label className="block w-full shrink-0 space-y-1.5 sm:w-40">
                    <span className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
                      Date
                    </span>
                    <input
                      type="date"
                      aria-label="Journal entry date"
                      value={entryDate}
                      onChange={(e) => setEntryDate(e.target.value)}
                      className="input"
                    />
                  </label>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <span className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
                      Mood <span className="font-normal normal-case tracking-normal">(optional)</span>
                    </span>
                    <div className="grid grid-cols-5 gap-1.5" role="group" aria-label="Mood">
                      {MOODS.map((m) => {
                        const active = mood === m.value;
                        return (
                          <button
                            key={m.value}
                            type="button"
                            aria-pressed={active}
                            aria-label={`Mood: ${m.label}`}
                            onClick={() => {
                              setMood(active ? null : m.value);
                              if (notice) setNotice(null);
                            }}
                            className={cn(
                              "flex min-w-0 flex-col items-center gap-0.5 rounded-xl border px-1 py-1.5 text-[10px] font-semibold transition-all duration-150",
                              active
                                ? "tint-accent tint-accent-border -translate-y-0.5 text-accent shadow-[0_5px_10px_-6px_rgba(0,0,0,0.3)]"
                                : "border-border text-muted hover:-translate-y-0.5 hover:text-ink"
                            )}
                          >
                            <span className="text-lg leading-none" aria-hidden="true">
                              {m.emoji}
                            </span>
                            {m.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <label className="mt-3 block space-y-1.5">
                  <span className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
                    Entry
                  </span>
                  <textarea
                    aria-label="Journal entry"
                    rows={5}
                    placeholder="What happened? What are you grateful for? What will you do differently?"
                    value={content}
                    onChange={(e) => {
                      setContent(e.target.value);
                      if (formError) setFormError(null);
                      if (notice) setNotice(null);
                    }}
                    className="input"
                  />
                </label>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="min-h-[1.25rem] min-w-0 flex-1">
                    {formError && (
                      <p role="alert" className="text-xs font-medium leading-relaxed text-danger">
                        {formError}
                      </p>
                    )}
                    {notice && !formError && (
                      <p role="status" className="inline-flex items-center gap-1.5 text-xs font-semibold text-success">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                        {notice}
                      </p>
                    )}
                  </div>
                  <Button type="submit" variant="primary" disabled={saving} className="shrink-0">
                    {saving ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Saving
                      </>
                    ) : (
                      <>
                        <BookHeart className="h-4 w-4" />
                        Save entry
                      </>
                    )}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0 pb-3">
              <div className="flex items-center gap-2.5">
                <span className="icon-tile icon-tile-soft">
                  <BookHeart className="h-4 w-4" />
                </span>
                <div>
                  <CardTitle className="text-sm">Your entries</CardTitle>
                  <p className="text-[11px] text-muted">
                    {entries.length === 0
                      ? "Nothing saved yet."
                      : `${entries.length} ${entries.length === 1 ? "entry" : "entries"} saved.`}
                  </p>
                </div>
              </div>
            </CardHeader>

            <CardContent>
              {loading ? (
                <div className="flex h-32 items-center justify-center text-sm text-muted">Loading journal.</div>
              ) : groups.length === 0 ? (
                <div className="panel flex flex-col items-center justify-center gap-1.5 px-4 py-9 text-center">
                  <span className="icon-tile icon-tile-soft !h-10 !w-10 !rounded-xl">
                    <BookHeart className="h-5 w-5" />
                  </span>
                  <p className="text-sm font-medium text-ink">A blank page is a fine start</p>
                  <p className="max-w-[280px] text-xs leading-relaxed text-muted">
                    Write your first entry above, or drop a thought into Quick Capture and pick Journal.
                  </p>
                </div>
              ) : (
                <div className="space-y-5">
                  {groups.map(([day, dayEntries]) => (
                    <div key={day} className="space-y-2.5">
                      <div className="px-1 text-[10px] font-bold uppercase tracking-[0.14em] text-muted">
                        {dayLabel(day, today, yesterday)}
                      </div>
                      {dayEntries.map((entry) => {
                        const moodInfo = moodMeta(entry.mood);
                        const time = entryTime(entry.createdAt);
                        return (
                          <article key={entry.id} className="panel panel-hover p-3.5">
                            <div className="mb-2 flex items-center justify-between gap-2">
                              <div className="flex min-w-0 flex-wrap items-center gap-2">
                                {moodInfo ? (
                                  <span className="badge badge-muted">
                                    <span aria-hidden="true">{moodInfo.emoji}</span>
                                    {moodInfo.label}
                                  </span>
                                ) : (
                                  <span className="text-[11px] font-medium text-muted">No mood tagged</span>
                                )}
                              </div>
                              <div className="flex shrink-0 items-center gap-1">
                                {time && (
                                  <span className="text-[11px] font-medium text-muted tabular-nums">{time}</span>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleDelete(entry)}
                                  aria-label="Delete journal entry"
                                  title="Delete entry"
                                  className="icon-ghost-btn !h-7 !w-7"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                            <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-ink">
                              {entry.content}
                            </p>
                          </article>
                        );
                      })}
                    </div>
                  ))}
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
