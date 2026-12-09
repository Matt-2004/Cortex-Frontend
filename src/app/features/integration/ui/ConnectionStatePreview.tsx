/**
 * DEVELOPMENT ONLY: a picker to see each Connection state while there is no
 * backend to produce them. IntegrationPage renders it only when
 * NODE_ENV is "development", so production builds drop it entirely.
 */
"use client";

import { useId } from "react";
import { clsx } from "clsx";
import { inputLook, mutedText } from "@/app/features/console/ui/consoleUi";
import type { ConnectionState } from "../types/integration.types";

const OPTIONS: { value: ConnectionState; label: string }[] = [
  { value: "not_installed", label: "Not installed" },
  { value: "checking", label: "Checking connection" },
  { value: "connected", label: "Connected" },
  { value: "error", label: "Connection error" },
];

export const ConnectionStatePreview = ({
  value,
  onChange,
}: {
  value: ConnectionState;
  onChange: (state: ConnectionState) => void;
}) => {
  const id = useId();
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-box border border-dashed border-brand-ink/20 px-3 py-2 text-xs">
      <label htmlFor={id} className={clsx("font-medium", mutedText)}>
        Dev preview · connection state
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value as ConnectionState)}
        className={clsx(inputLook.replace("w-full", "w-48"), "h-8 text-xs")}
      >
        {OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
};
