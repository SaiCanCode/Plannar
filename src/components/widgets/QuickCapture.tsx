import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  BookHeart,
  BookOpen,
  CheckCircle2,
  CheckSquare,
  Loader2,
  Receipt,
  Target,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Card } from "@/components/ui/Card";
import { cn } from "@/lib/utils";
import { fileCapture, type CaptureKind } from "@/lib/capture";
import { notifyDataChanged, type DataTable } from "@/lib/events";
import { scrollToAnchor } from "@/lib/scroll";

/**
 * Destination chips. Each one is a real shortcut:
 *  - `anchor` = section on the dashboard to scroll to (and flash)
 *  - `page`   = full page to open when that section is not on screen
 */
const ROUTES = [
  { id: "task", label: "To-do", icon: CheckSquare, anchor: "todo", page: "/" },
  { id: "goal", label: "Goal", icon: Target, anchor: "goals", page: "/goals" },
  { id: "journal", label: "Journal", icon: BookHeart, anchor: null, page: "/journal" },
  { id: "book", label: "Book", icon: BookOpen, anchor: "books", page: "/library" },
  { id: "expense", label: "Expense", icon: Receipt, anchor: null, page: "/expenses" },
] as const;

type CaptureRoute = (typeof ROUTES)[number]["id"];

const TABLE_BY_KIND: Record<CaptureRoute, DataTable> = {
  task: "tasks",
  goal: "goals",
  journal: "journal_entries",
  book: "books",
  expense: "expenses",
};

interface RecentCapture {
  id: number;
  text: string;
  kind: CaptureRoute;
}

function labelFor(kind: CaptureRoute): string {
  return ROUTES.find((r) => r.id === kind)?.label ?? kind;
}

export function QuickCapture() {
  const navigate = useNavigate();
  const location = useLocation();
  const onDashboard = location.pathname === "/";

  const [text, setText] = useState("");
  const [routing, setRouting] = useState<CaptureRoute>("task");
  const [recent, setRecent] = useState<RecentCapture[]>([]);
  const [busy, setBusy] = useState<CaptureRoute | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filed, setFiled] = useState<string | null>(null);

  /** Take the user to the module a chip represents. */
  const jumpTo = (kind: CaptureRoute) => {
    const route = ROUTES.find((r) => r.id === kind);
    if (!route) return;
    if (onDashboard && route.anchor && scrollToAnchor(route.anchor)) return;
    if (kind === "task") {
      // Always lives on the dashboard; the Dashboard scrolls to the hash on arrival.
      navigate("/#todo");
      return;
    }
    navigate(route.page);
  };

  /** Persist a capture into the right Supabase table. Returns true on success. */
  const file = async (kind: CaptureRoute, clean: string): Promise<boolean> => {
    setBusy(kind);
    setError(null);
    setFiled(null);
    const result = await fileCapture(kind as CaptureKind, clean);
    setBusy(null);
    if (!result.ok) {
      setError(result.message ?? "Couldn't file that. Try again.");
      return false;
    }
    notifyDataChanged(TABLE_BY_KIND[kind]);
    setRecent((prev) => [{ id: Date.now(), text: clean, kind }, ...prev].slice(0, 3));
    setFiled(`Filed under ${labelFor(kind)}.`);
    return true;
  };

  /** Capture button / Enter: file into the selected destination and stay put. */
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = text.trim();
    if (!clean || busy) return;
    const ok = await file(routing, clean);
    if (ok) setText("");
  };

  /**
   * Chip click: always go to that module. If there is already text in the box,
   * file it there first so the click both captures and navigates.
   */
  const handleChipClick = async (kind: CaptureRoute) => {
    if (busy) return;
    setRouting(kind);
    setError(null);
    setFiled(null);
    const clean = text.trim();
    if (!clean) {
      jumpTo(kind);
      return;
    }
    const ok = await file(kind, clean);
    if (!ok) return;
    setText("");
    jumpTo(kind);
  };

  return (
    <Card className="!p-4 sm:!p-5">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-center">
        <div className="flex shrink-0 items-center gap-3 xl:w-52">
          <span className="icon-tile icon-tile-accent !h-11 !w-11 !rounded-2xl">
            <Zap className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold leading-5 text-ink">Quick capture</h3>
            <p className="text-xs text-muted">Dump it. It files itself.</p>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex min-w-0 flex-1 flex-col gap-2.5 lg:flex-row lg:items-center"
        >
          <div className="min-w-0 flex-1">
            <Input
              aria-label="Quick capture text"
              placeholder="What's on your mind? e.g. Lunch 12.50"
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                if (error) setError(null);
                if (filed) setFiled(null);
              }}
            />
          </div>
          <div
            role="group"
            aria-label="Jump to a module, or pick where this capture goes"
            className="seg w-full flex-nowrap justify-start sm:w-auto sm:shrink-0"
          >
            {ROUTES.map((route) => {
              const Icon = route.icon;
              const isBusy = busy === route.id;
              return (
                <button
                  key={route.id}
                  type="button"
                  aria-pressed={routing === route.id}
                  disabled={!!busy}
                  title={
                    text.trim()
                      ? `File as ${route.label} and open ${route.label}`
                      : `Open ${route.label}`
                  }
                  onClick={() => handleChipClick(route.id)}
                  className={cn(
                    "seg-btn min-w-0 flex-1 whitespace-nowrap !px-1.5 !text-[11px] disabled:cursor-wait disabled:opacity-60 sm:flex-none sm:!px-3 sm:!text-[13px]",
                    routing === route.id && "seg-btn-active"
                  )}
                >
                  {isBusy ? (
                    <Loader2 className="hidden h-3.5 w-3.5 shrink-0 animate-spin sm:block" />
                  ) : (
                    <Icon className="hidden h-3.5 w-3.5 shrink-0 sm:block" strokeWidth={2.2} />
                  )}
                  {route.label}
                </button>
              );
            })}
          </div>
          <Button type="submit" variant="primary" className="w-full shrink-0 lg:w-auto" disabled={!!busy}>
            {busy && busy === routing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Filing
              </>
            ) : (
              <>
                Capture
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </Button>
        </form>
      </div>

      {error && (
        <div
          role="alert"
          className="tint-danger tint-danger-border mt-3.5 flex items-start gap-2 rounded-xl border px-3 py-2.5 text-xs leading-relaxed text-danger"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span className="min-w-0 break-words">{error}</span>
        </div>
      )}

      {(filed || recent.length > 0) && (
        <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-border pt-3">
          {filed && (
            <span role="status" className="inline-flex items-center gap-1.5 text-xs font-semibold text-success">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              {filed}
            </span>
          )}
          {recent.length > 0 && (
            <>
              <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted">
                Just captured
              </span>
              {recent.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => jumpTo(item.kind)}
                  title={`Open ${labelFor(item.kind)}`}
                  className="badge badge-muted max-w-[240px] transition-colors hover:text-accent"
                >
                  <span className="truncate">{item.text}</span>
                  <span className="text-accent">· {labelFor(item.kind)}</span>
                </button>
              ))}
            </>
          )}
        </div>
      )}
    </Card>
  );
}
