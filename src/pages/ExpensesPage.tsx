import { useMemo, useState } from "react";
import {
  Bus,
  CalendarDays,
  CircleDollarSign,
  GraduationCap,
  HeartPulse,
  Loader2,
  PartyPopper,
  Plus,
  Receipt,
  ShoppingBag,
  Trash2,
  UtensilsCrossed,
  Wallet,
} from "lucide-react";
import { PageTopBar, AppFooter, QuickThemeButton } from "@/components/layout/PageTopBar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { SetupNotice } from "@/components/ui/SetupNotice";
import { useExpenses } from "@/hooks/useExpenses";
import { formatDayLabel, formatMoney, localDateString } from "@/lib/utils";
import type { Expense } from "@/types";

/** Single currency for the planner. Change this if you spend in another currency. */
export const CURRENCY = "NGN";

const CATEGORIES = [
  { id: "Food", icon: UtensilsCrossed },
  { id: "Transport", icon: Bus },
  { id: "Bills", icon: Receipt },
  { id: "Shopping", icon: ShoppingBag },
  { id: "Health", icon: HeartPulse },
  { id: "Fun", icon: PartyPopper },
  { id: "Learning", icon: GraduationCap },
  { id: "Other", icon: CircleDollarSign },
] as const;

type CategoryId = (typeof CATEGORIES)[number]["id"];

function categoryMeta(id: string) {
  return CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[CATEGORIES.length - 1];
}

function amountOf(expense: Expense): number {
  const n = Number(expense.amount);
  return Number.isFinite(n) ? n : 0;
}

function dayLabel(day: string, today: string, yesterday: string): string {
  if (day === today) return "Today";
  if (day === yesterday) return "Yesterday";
  return formatDayLabel(day);
}

function StatTile({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <Card className="card-static flex items-center gap-3 !p-4">
      <span className="icon-tile icon-tile-soft">
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted">{label}</div>
        <div className="truncate font-display text-lg font-bold leading-tight text-ink tabular-nums">
          {value}
        </div>
        {hint && <div className="truncate text-[11px] text-muted">{hint}</div>}
      </div>
    </Card>
  );
}

export function ExpensesPage() {
  const { expenses, loading, missing, addExpense, deleteExpense } = useExpenses();

  const today = localDateString();
  const yesterdayDate = new Date();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterday = localDateString(yesterdayDate);
  const thisMonth = today.slice(0, 7);

  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState<CategoryId>("Food");
  const [spentAt, setSpentAt] = useState(today);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const monthTotal = useMemo(
    () =>
      expenses
        .filter((e) => String(e.spentAt ?? "").slice(0, 7) === thisMonth)
        .reduce((sum, e) => sum + amountOf(e), 0),
    [expenses, thisMonth]
  );

  const todayTotal = useMemo(
    () =>
      expenses
        .filter((e) => String(e.spentAt ?? "").slice(0, 10) === today)
        .reduce((sum, e) => sum + amountOf(e), 0),
    [expenses, today]
  );

  const groups = useMemo(() => {
    const map = new Map<string, Expense[]>();
    for (const expense of expenses) {
      const key = String(expense.spentAt ?? "").slice(0, 10) || "Unknown";
      const list = map.get(key);
      if (list) list.push(expense);
      else map.set(key, [expense]);
    }
    return Array.from(map.entries()).sort((a, b) => (a[0] < b[0] ? 1 : -1));
  }, [expenses]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    const value = Number(amount.replace(",", "."));

    if (!cleanTitle) {
      setFormError("Give the expense a short name, like “Lunch”.");
      return;
    }
    if (!Number.isFinite(value) || value <= 0) {
      setFormError("Enter an amount greater than zero.");
      return;
    }
    if (!spentAt) {
      setFormError("Pick the date you spent it.");
      return;
    }

    setSaving(true);
    setFormError(null);
    const result = await addExpense({
      title: cleanTitle,
      amount: Math.round(value * 100) / 100,
      category,
      spentAt,
    });
    setSaving(false);

    if (!result.ok) {
      setFormError(result.message ?? "Couldn't save that expense.");
      return;
    }
    setTitle("");
    setAmount("");
    setSpentAt(today);
  };

  const handleDelete = (expense: Expense) => {
    const label = formatMoney(amountOf(expense), CURRENCY);
    if (!window.confirm(`Delete "${expense.title}" (${label})?\n\nThis can't be undone.`)) return;
    deleteExpense(expense.id);
  };

  return (
    <div className="flex flex-1 flex-col">
      <PageTopBar eyebrow="Know where it goes" title="Expenses">
        <QuickThemeButton />
      </PageTopBar>

      <main className="mx-auto w-full max-w-4xl flex-1 px-5 pb-4 pt-5 sm:px-7 lg:px-10 lg:pt-7">
        <div className="stagger space-y-5">
          <div className="grid grid-cols-1 gap-3 min-[440px]:grid-cols-3">
            <StatTile
              icon={CalendarDays}
              label="This month"
              value={formatMoney(monthTotal, CURRENCY)}
              hint={new Date().toLocaleDateString([], { month: "long", year: "numeric" })}
            />
            <StatTile icon={Wallet} label="Today" value={formatMoney(todayTotal, CURRENCY)} />
            <StatTile
              icon={Receipt}
              label="Entries"
              value={String(expenses.length)}
              hint={expenses.length === 1 ? "expense logged" : "expenses logged"}
            />
          </div>

          {missing && <SetupNotice />}

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0 pb-3">
              <div className="flex items-center gap-2.5">
                <span className="icon-tile icon-tile-soft">
                  <Plus className="h-4 w-4" />
                </span>
                <div>
                  <CardTitle className="text-sm">Add an expense</CardTitle>
                  <p className="text-[11px] text-muted">Every small spend, accounted for.</p>
                </div>
              </div>
            </CardHeader>

            <CardContent>
              <form onSubmit={handleAdd} noValidate className="grid gap-2.5 md:grid-cols-12">
                <div className="md:col-span-7">
                  <Input
                    label="What for"
                    aria-label="Expense title"
                    placeholder="Lunch, fuel, data..."
                    value={title}
                    onChange={(e) => {
                      setTitle(e.target.value);
                      if (formError) setFormError(null);
                    }}
                  />
                </div>

                <label className="block min-w-0 space-y-1.5 md:col-span-5">
                  <span className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
                    Amount
                  </span>
                  <span className="relative block">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-muted">
                      ₦
                    </span>
                    <input
                      aria-label="Expense amount"
                      inputMode="decimal"
                      placeholder="0.00"
                      value={amount}
                      onChange={(e) => {
                        setAmount(e.target.value);
                        if (formError) setFormError(null);
                      }}
                      className="input pl-7 font-semibold tabular-nums"
                    />
                  </span>
                </label>

                <label className="block min-w-0 space-y-1.5 md:col-span-4">
                  <span className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
                    Category
                  </span>
                  <select
                    aria-label="Expense category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as CategoryId)}
                    className="input"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.id}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block min-w-0 space-y-1.5 md:col-span-4">
                  <span className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
                    Date
                  </span>
                  <input
                    type="date"
                    aria-label="Expense date"
                    value={spentAt}
                    onChange={(e) => setSpentAt(e.target.value)}
                    className="input"
                  />
                </label>

                <div className="flex items-end md:col-span-4">
                  <Button type="submit" variant="primary" className="w-full" disabled={saving}>
                    {saving ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Saving
                      </>
                    ) : (
                      <>
                        <Plus className="h-4 w-4" strokeWidth={2.5} />
                        Add expense
                      </>
                    )}
                  </Button>
                </div>
              </form>

              {formError && (
                <div
                  role="alert"
                  className="tint-danger tint-danger-border mt-3 flex items-start gap-2 rounded-xl border px-3 py-2.5 text-xs leading-relaxed text-danger"
                >
                  <CircleDollarSign className="mt-0.5 h-4 w-4 shrink-0" />
                  <span className="min-w-0 break-words">{formError}</span>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0 pb-3">
              <div className="flex items-center gap-2.5">
                <span className="icon-tile icon-tile-soft">
                  <Receipt className="h-4 w-4" />
                </span>
                <div>
                  <CardTitle className="text-sm">Spending log</CardTitle>
                  <p className="text-[11px] text-muted">Newest first. Trash anything you mis-typed.</p>
                </div>
              </div>
            </CardHeader>

            <CardContent>
              {loading ? (
                <div className="flex h-32 items-center justify-center text-sm text-muted">Loading expenses.</div>
              ) : groups.length === 0 ? (
                <div className="panel flex flex-col items-center justify-center gap-1.5 px-4 py-9 text-center">
                  <span className="icon-tile icon-tile-soft !h-10 !w-10 !rounded-xl">
                    <Wallet className="h-5 w-5" />
                  </span>
                  <p className="text-sm font-medium text-ink">Nothing logged yet</p>
                  <p className="max-w-[280px] text-xs leading-relaxed text-muted">
                    Add your first expense above, or type something like “Lunch 12.50” into Quick Capture
                    and pick Expense.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {groups.map(([day, items]) => {
                    const dayTotal = items.reduce((sum, e) => sum + amountOf(e), 0);
                    return (
                      <div key={day} className="space-y-2">
                        <div className="flex items-center justify-between gap-2 px-1">
                          <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted">
                            {dayLabel(day, today, yesterday)}
                          </span>
                          <span className="text-[11px] font-semibold text-muted tabular-nums">
                            {formatMoney(dayTotal, CURRENCY)}
                          </span>
                        </div>

                        {items.map((expense) => {
                          const meta = categoryMeta(expense.category);
                          const Icon = meta.icon;
                          return (
                            <div key={expense.id} className="panel panel-hover flex items-center gap-3 p-2.5">
                              <span className="icon-tile icon-tile-soft !h-9 !w-9 !rounded-xl">
                                <Icon className="h-4 w-4" />
                              </span>
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-medium leading-5 text-ink">
                                  {expense.title}
                                </p>
                                <p className="text-[11px] text-muted">{meta.id}</p>
                              </div>
                              <span className="shrink-0 font-display text-sm font-bold text-ink tabular-nums">
                                {formatMoney(amountOf(expense), CURRENCY)}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleDelete(expense)}
                                aria-label={`Delete expense "${expense.title}"`}
                                title="Delete expense"
                                className="icon-ghost-btn -my-1 -mr-1"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}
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
