/**
 * "Continue with Google" button that starts Google sign-in.
 */
"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { clsx } from "clsx";
import {
  returnToFromLocation,
  withReturnTo,
} from "@/app/shared/utils/returnTo";

/** Exchanges the Google ID token for Cortex session cookies. */
export const GOOGLE_CALLBACK_PATH = "/auth/google/callback";

/** Official multi-colour Google "G" mark. */
const GoogleMark = ({ className }: { className?: string }) => (
  <svg
    viewBox="0 0 48 48"
    aria-hidden="true"
    focusable="false"
    className={className}
  >
    <path
      fill="#EA4335"
      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
    />
    <path
      fill="#4285F4"
      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
    />
    <path
      fill="#FBBC05"
      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
    />
    <path
      fill="#34A853"
      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
    />
  </svg>
);

export const GoogleSignInButton = ({
  label = "Continue with Google",
  callbackUrl = GOOGLE_CALLBACK_PATH,
}: {
  label?: string;
  callbackUrl?: string;
}) => {
  const [isRedirecting, setIsRedirecting] = useState(false);

  return (
    <button
      type="button"
      disabled={isRedirecting}
      aria-busy={isRedirecting}
      onClick={() => {
        setIsRedirecting(true);
        // An explicit callbackUrl (an invitation) already says where to return.
        const returnTo =
          callbackUrl === GOOGLE_CALLBACK_PATH ? returnToFromLocation() : null;
        signIn("google", {
          callbackUrl: returnTo
            ? withReturnTo(callbackUrl, returnTo)
            : callbackUrl,
        }).catch(() => setIsRedirecting(false));
      }}
      className={clsx(
        "group relative flex h-11 w-full items-center justify-center gap-3 rounded-control px-4",
        "border border-brand-ink/20 bg-white text-sm font-medium text-brand-ink",
        "transition-[background-color,box-shadow] duration-150",
        "hover:bg-brand-mist hover:shadow-[0_1px_3px_rgba(0,0,0,0.25)]",
        "active:bg-brand-wash",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-teal",
        "disabled:cursor-wait disabled:opacity-80",
      )}
    >
      <span className="flex h-5 w-5 items-center justify-center">
        {isRedirecting ? (
          <span
            aria-hidden="true"
            className="h-4 w-4 animate-spin rounded-full border-2 border-[#4285F4] border-t-transparent"
          />
        ) : (
          <GoogleMark className="h-[18px] w-[18px]" />
        )}
      </span>
      <span>{isRedirecting ? "Redirecting to Google…" : label}</span>
    </button>
  );
};

export default GoogleSignInButton;
