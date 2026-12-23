import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

/** Small "open the full page" link used in widget headers. */
export function WidgetLink({ to, label, className }: { to: string; label: string; className?: string }) {
  return (
    <Link to={to} aria-label={label} title={label} className={cn("widget-link", className)}>
      <ArrowUpRight className="h-4 w-4" strokeWidth={2.3} />
    </Link>
  );
}
