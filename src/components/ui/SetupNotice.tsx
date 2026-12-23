import { Database } from "lucide-react";

/**
 * Inline notice shown when a feature needs a Supabase table that has not been
 * created yet. The app keeps working around it (localStorage fallback, etc.).
 */
export function SetupNotice({ title, children }: { title?: string; children?: React.ReactNode }) {
  return (
    <div className="panel tint-accent tint-accent-border flex items-start gap-3 p-3.5" role="note">
      <span className="icon-tile icon-tile-soft !h-9 !w-9 !rounded-xl">
        <Database className="h-4 w-4" />
      </span>
      <div className="min-w-0 text-xs leading-relaxed text-muted">
        <p className="text-[13px] font-semibold text-ink">{title ?? "One-time database setup needed"}</p>
        <p className="mt-0.5">
          {children ?? (
            <>
              This module's table has not been created in your Supabase project yet. Open the Supabase
              dashboard, go to <span className="font-semibold text-ink">SQL Editor</span>, paste the
              contents of <code className="rounded bg-[color-mix(in_srgb,var(--pl-text)_8%,transparent)] px-1 py-0.5 font-mono text-[11px] text-ink">supabase/schema.sql</code>{" "}
              from the project folder and run it. It is safe to run more than once and creates every
              missing table plus its security rules.
            </>
          )}
        </p>
      </div>
    </div>
  );
}
