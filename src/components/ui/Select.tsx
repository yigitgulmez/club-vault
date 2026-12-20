import { forwardRef, useId, type SelectHTMLAttributes } from "react";

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string | string[];
  hint?: string;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  function Select(
    { label, error, hint, id, className = "", children, ...props },
    ref,
  ) {
    const generatedId = useId();
    const selectId = id ?? generatedId;
    const errorMessage = Array.isArray(error) ? error[0] : error;
    const hasError = Boolean(errorMessage);
    const describedBy = hasError
      ? `${selectId}-error`
      : hint
        ? `${selectId}-hint`
        : undefined;

    return (
      <div className="flex flex-col gap-1.5">
        {label && (
          <label
            htmlFor={selectId}
            className="text-sm font-medium text-zinc-800 dark:text-zinc-200"
          >
            {label}
            {props.required && (
              <span className="ml-1 text-red-500" aria-hidden="true">
                *
              </span>
            )}
          </label>
        )}
        <div className="relative">
          <select
            ref={ref}
            id={selectId}
            aria-invalid={hasError || undefined}
            aria-describedby={describedBy}
            className={[
              "h-10 w-full appearance-none rounded-lg border py-2 pl-3 pr-9 text-sm leading-5 transition-colors",
              "bg-white text-zinc-900",
              "dark:bg-zinc-900 dark:text-zinc-100",
              "focus:outline-none focus:ring-2 focus:ring-offset-0",
              "disabled:cursor-not-allowed disabled:bg-zinc-100 disabled:opacity-60 dark:disabled:bg-zinc-800",
              hasError
                ? "border-red-500 focus:border-red-500 focus:ring-red-500/20"
                : "border-zinc-300 focus:border-indigo-500 focus:ring-indigo-500/20 dark:border-zinc-700 dark:focus:border-indigo-400",
              className,
            ]
              .filter(Boolean)
              .join(" ")}
            {...props}
          >
            {children}
          </select>
          <span
            className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-zinc-500 dark:text-zinc-400"
            aria-hidden="true"
          >
            <svg
              className="h-4 w-4"
              viewBox="0 0 20 20"
              fill="currentColor"
            >
              <path
                fillRule="evenodd"
                d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
                clipRule="evenodd"
              />
            </svg>
          </span>
        </div>
        {hasError ? (
          <p
            id={`${selectId}-error`}
            role="alert"
            className="text-xs font-medium text-red-600 dark:text-red-400"
          >
            {errorMessage}
          </p>
        ) : hint ? (
          <p
            id={`${selectId}-hint`}
            className="text-xs text-zinc-500 dark:text-zinc-400"
          >
            {hint}
          </p>
        ) : null}
      </div>
    );
  },
);
