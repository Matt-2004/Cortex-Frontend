/**
 * Shared button that can show a loading state.
 */
"use client";

import clsx from "clsx";
import { ButtonHTMLAttributes, memo } from "react";
import Spinner from "./Spinner";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
  loading: boolean;
  width: "full" | "half";
}

// Button usage
// -> Auth
// -> Profile

// function
// -> Should have "Loading" when click...
//

function Button({
  children,
  loading = false,
  width = "full",
  disabled = false,
  className,
  ...props
}: Partial<ButtonProps>) {
  const isDisabled = Boolean(disabled || loading);

  return (
    <button
      type="submit"
      disabled={isDisabled}
      aria-busy={loading || undefined}
      className={clsx(
        width === "full" ? "min-w-full" : "min-w-[50%]",
        "bg-primary text-white flex w-full items-center justify-center gap-3 rounded-box px-4 py-2.5 text-base font-semibold shadow-[0_1px_3px_rgba(0,0,0,0.08)] transition-all duration-200 ease-out",
        "hover:cursor-pointer hover:bg-primary-600 hover:shadow-[0_2px_6px_rgba(0,0,0,0.12)]",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-300 focus-visible:ring-offset-2",
        "active:translate-y-0 active:scale-[0.99]",
        "disabled:translate-y-0 disabled:scale-100 disabled:cursor-not-allowed disabled:pointer-events-none disabled:bg-neutral-600 disabled:opacity-60 disabled:shadow-none",
        className,
      )}
      {...props}
    >
      {loading && <Spinner />}
      {loading ? "Processing…" : children}
    </button>
  );
}

export default memo(Button);
