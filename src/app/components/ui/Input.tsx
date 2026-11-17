import { forwardRef, useId } from "react";
import type { InputHTMLAttributes } from "react";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  error?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { error, className = "", id, ...props },
  ref,
) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const errorId = `${inputId}-error`;

  return (
    <div className="w-full">
      <input
        {...props}
        ref={ref}
        id={inputId}
        aria-invalid={!!error}
        aria-describedby={error ? errorId : undefined}
        className={`
            h-11 w-full rounded-xl border
            bg-background px-4 text-sm text-foreground
            placeholder:text-muted-foreground
            transition-colors
            outline-none
            focus-visible:border-ring
            disabled:cursor-not-allowed
            disabled:opacity-50
            ${
              error
                ? "border-destructive focus-visible:border-destructive"
                : "border-input"
            }
            ${className}
          `}
      />

      {error && (
        <p
          id={errorId}
          role="alert"
          className="mt-1.5 text-xs text-destructive"
        >
          {error}
        </p>
      )}
    </div>
  );
});
