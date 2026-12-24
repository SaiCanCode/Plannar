import * as React from "react";
import { cn } from "@/lib/utils";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  /** Optional control rendered inside the right edge of the field (e.g. show/hide password). */
  rightElement?: React.ReactNode;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, label, error, rightElement, ...props }, ref) => {
    return (
      <div className="w-full min-w-0 space-y-1.5">
        {label && (
          <label className="block text-[11px] font-semibold text-muted uppercase tracking-[0.12em]">
            {label}
          </label>
        )}
        <div className="relative">
          <input
            ref={ref}
            className={cn(
              "input",
              rightElement && "!pr-11",
              error && "tint-danger-border",
              className
            )}
            {...props}
          />
          {rightElement && (
            <div className="absolute inset-y-0 right-1.5 flex items-center">
              {rightElement}
            </div>
          )}
        </div>
        {error && <span className="text-xs text-danger">{error}</span>}
      </div>
    );
  }
);
Input.displayName = "Input";
