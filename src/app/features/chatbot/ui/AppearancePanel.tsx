/**
 * Appearance: the widget's primary colour (presets, a picker or a hex
 * value) and the corner of the website it sits in.
 */
"use client";

import { clsx } from "clsx";
import { Check } from "lucide-react";
import {
  Field,
  Panel,
  PanelHeader,
  inputLook,
} from "@/app/features/console/ui/consoleUi";
import {
  COLOR_PRESETS,
  WIDGET_POSITIONS,
  type ChatbotErrors,
  type ChatbotSettings,
} from "../types/chatbot.types";
import { normalizeHex, readableTextOn } from "../utils/color";

/** A radio's keyboard focus shows on the visible shape around it. */
const radioFocus =
  "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary-700";

export const AppearancePanel = ({
  settings,
  errors,
  previewColor,
  onChange,
}: {
  settings: ChatbotSettings;
  errors: ChatbotErrors;
  /** The colour the preview shows: the typed one, or the saved one while the typed one is invalid. */
  previewColor: string;
  onChange: <K extends keyof ChatbotSettings>(
    key: K,
    value: ChatbotSettings[K],
  ) => void;
}) => {
  const current = normalizeHex(settings.primaryColor);

  return (
    <Panel>
      <section aria-labelledby="chatbot-appearance">
        <PanelHeader
          id="chatbot-appearance"
          title="Appearance"
          description="Match the chat to your website."
        />
        <div className="flex flex-col gap-5 p-4">
          <fieldset className="flex min-w-0 flex-col gap-2.5">
            <legend className="mb-1.5 text-sm font-medium text-brand-ink">
              Primary color
            </legend>
            <div className="flex flex-wrap gap-2.5">
              {COLOR_PRESETS.map(({ label, value }) => {
                const selected = current === value;
                return (
                  <label
                    key={value}
                    title={label}
                    className={clsx(
                      "relative inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-brand-ink/10 transition-shadow duration-150",
                      selected && "ring-2 ring-brand-ink ring-offset-2",
                      radioFocus,
                    )}
                    style={{ backgroundColor: value }}
                  >
                    <input
                      type="radio"
                      name="chatbot-color"
                      value={value}
                      checked={selected}
                      onChange={() => onChange("primaryColor", value)}
                      className="sr-only"
                    />
                    <span className="sr-only">{label}</span>
                    {selected && (
                      <Check
                        aria-hidden="true"
                        className="h-4 w-4"
                        style={{ color: readableTextOn(value) }}
                      />
                    )}
                  </label>
                );
              })}
            </div>

            <Field
              label="Custom color"
              htmlFor="chatbot-color-hex"
              hint="Any hex value, like #00ab8f."
              error={errors.primaryColor}
            >
              <div className="flex items-center gap-2">
                {/* The browser's own picker, shown as a swatch. */}
                <input
                  type="color"
                  aria-label="Pick a custom color"
                  value={previewColor}
                  onChange={(event) =>
                    onChange("primaryColor", event.target.value)
                  }
                  className="h-9 w-9 shrink-0 cursor-pointer rounded-control border border-brand-ink/15 bg-white p-1 disabled:cursor-default"
                />
                <input
                  id="chatbot-color-hex"
                  value={settings.primaryColor}
                  onChange={(event) =>
                    onChange("primaryColor", event.target.value)
                  }
                  maxLength={7}
                  spellCheck={false}
                  autoComplete="off"
                  aria-invalid={Boolean(errors.primaryColor)}
                  aria-describedby={
                    errors.primaryColor
                      ? "chatbot-color-hex-error"
                      : "chatbot-color-hex-hint"
                  }
                  className={clsx(inputLook, "font-receipt sm:max-w-40")}
                />
              </div>
            </Field>
          </fieldset>

          <fieldset className="min-w-0">
            <legend className="mb-2 text-sm font-medium text-brand-ink">
              Widget position
            </legend>
            <div className="grid grid-cols-2 gap-2.5">
              {WIDGET_POSITIONS.map(({ value, label }) => {
                const selected = settings.position === value;
                return (
                  <label
                    key={value}
                    className={clsx(
                      "relative flex cursor-pointer flex-col gap-2 rounded-box border p-2.5 text-sm transition-colors duration-150",
                      selected
                        ? "border-brand-teal bg-brand-teal/10 font-medium text-brand-ink"
                        : "border-brand-ink/15 text-brand-ink-muted hover:border-brand-ink/30",
                      radioFocus,
                    )}
                  >
                    <input
                      type="radio"
                      name="chatbot-position"
                      value={value}
                      checked={selected}
                      onChange={() => onChange("position", value)}
                      className="sr-only"
                    />
                    {/* A small page with the launcher in its corner. */}
                    <span
                      aria-hidden="true"
                      className={clsx(
                        "flex h-10 items-end rounded-badge border border-brand-ink/10 bg-white p-1.5",
                        value === "bottom-right"
                          ? "justify-end"
                          : "justify-start",
                      )}
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: previewColor }}
                      />
                    </span>
                    {label}
                  </label>
                );
              })}
            </div>
          </fieldset>
        </div>
      </section>
    </Panel>
  );
};
