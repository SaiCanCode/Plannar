import * as React from "react";
import { cn } from "@/lib/utils";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "accent" | "muted" | "success" | "danger";
}

export const Badge = React.forwardRef<HTMLSpanElement, BadgeProps>(
  ({ className, variant = "muted", ...props }, ref) => {
    const variants = {
      accent: "badge-accent",
      muted: "badge-muted",
      success: "badge-success",
      danger: "badge-danger",
    };
    return (
      <span
        ref={ref}
        className={cn("badge", variants[variant], className)}
        {...props}
      />
    );
  }
);
Badge.displayName = "Badge";
