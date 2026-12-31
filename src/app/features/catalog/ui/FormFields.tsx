/**
 * Reusable field controls for the catalog connection, mapping, and filter forms.
 */
import { useId, type ComponentProps, type ReactNode } from "react";
import { clsx } from "clsx";
import { Plus, X } from "lucide-react";
import {
  Field,
  buttonGhost,
  inputLook,
  selectLook,
} from "@/app/features/console/ui/consoleUi";
import type { Pair } from "../utils/settings";

export const grid = "grid min-w-0 gap-x-5 gap-y-4 sm:grid-cols-2";

type FieldProps = {
  label: string;
  error?: string;
  hint?: ReactNode;
  required?: boolean;
  optional?: boolean;
};

export function InputField({
  label,
  error,
  hint,
  required,
  optional,
  className,
  ...input
}: FieldProps & ComponentProps<"input">) {
  const id = useId();
  return (
    <Field
      htmlFor={id}
      label={label}
      error={error}
      hint={hint}
      required={required}
      optional={optional}
      className={className}
    >
      <input
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        {...input}
        required={required}
        id={id}
        aria-invalid={!!error}
        aria-describedby={error ? id + "-error" : hint ? id + "-hint" : undefined}
        className={clsx(inputLook, "min-w-0")}
      />
    </Field>
  );
}

export function SelectField({
  label,
  hint,
  error,
  required,
  optional,
  className,
  children,
  ...select
}: FieldProps & ComponentProps<"select">) {
  const id = useId();
  return (
    <Field
      htmlFor={id}
      label={label}
      error={error}
      hint={hint}
      required={required}
      optional={optional}
      className={className}
    >
      <select
        {...select}
        required={required}
        id={id}
        className={clsx(selectLook, "min-w-0")}
        aria-invalid={!!error}
        aria-describedby={error ? id + "-error" : hint ? id + "-hint" : undefined}
      >
        {children}
      </select>
    </Field>
  );
}

export function Pairs({
  label,
  valueLabel,
  pairs,
  onChange,
  names,
  paths,
  error,
}: {
  label: string;
  valueLabel: string;
  pairs: Pair[];
  onChange: (next: Pair[]) => void;
  names?: string[];
  paths?: string;
  error?: string;
}) {
  const id = useId();
  const edit = (index: number, pair: Pair) =>
    onChange(pairs.map((row, i) => (i === index ? pair : row)));
  return (
    <fieldset className="min-w-0 space-y-2.5">
      <legend className="text-[13px] leading-5 font-medium text-brand-ink">{label}</legend>
      {pairs.map(([key, value], i) => (
        <div key={i} className="grid min-w-0 grid-cols-[1fr_1.35fr_2.25rem] items-center gap-2">
          <input
            className={inputLook}
            aria-label={`${label} name ${i + 1}`}
            autoComplete="off"
            spellCheck={false}
            autoCapitalize="none"
            list={names ? id : undefined}
            placeholder="Name"
            maxLength={64}
            value={key}
            onChange={(e) => edit(i, [e.target.value, value])}
          />
          <input
            className={inputLook}
            aria-label={`${label} ${valueLabel} ${i + 1}`}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            list={paths}
            maxLength={256}
            placeholder={valueLabel}
            value={value}
            onChange={(e) => edit(i, [key, e.target.value])}
          />
          <button
            type="button"
            className="inline-flex h-9 w-9 items-center justify-center rounded-control text-brand-ink-subtle transition-colors hover:bg-brand-mist hover:text-brand-ink"
            aria-label={`Remove ${label} ${i + 1}`}
            onClick={() => onChange(pairs.filter((_, index) => index !== i))}
          >
            <X aria-hidden size={16} />
          </button>
        </div>
      ))}
      {names && (
        <datalist id={id}>
          {names.map((n) => (
            <option value={n} key={n} />
          ))}
        </datalist>
      )}
      {error && (
        <p role="alert" className="text-xs text-status-error-text">
          {error}
        </p>
      )}
      <button
        type="button"
        disabled={pairs.length >= 20}
        className={clsx(buttonGhost, "-ml-2 text-primary-700")}
        onClick={() => onChange([...pairs, ["", ""]])}
      >
        <Plus aria-hidden size={15} /> Add attribute
      </button>
    </fieldset>
  );
}

export function InlineError({ children }: { children: ReactNode }) {
  return (
    <div
      role="alert"
      className="rounded-control border border-status-error-border bg-status-error-bg px-3.5 py-2.5 text-[13px] wrap-anywhere text-status-error-text"
    >
      {children}
    </div>
  );
}
