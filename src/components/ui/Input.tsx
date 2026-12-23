import * as React from "react";
import { cn } from "@/lib/utils";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, label, error, ...props }, ref) => {
    return (
      <div className="w-full min-w-0 space-y-1.5">
        {label && (
          <label className="block text-[11px] font-semibold text-muted uppercase tracking-[0.12em]">
            {label}
          </label>
        )}
        <input
          ref={ref}
          className={cn("input", error && "tint-danger-border", className)}
          {...props}
        />
        {error && <span className="text-xs text-danger">{error}</span>}
      </div>
    );
  }
);
Input.displayName = "Input";
