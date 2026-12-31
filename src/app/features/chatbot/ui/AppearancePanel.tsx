/**
 * Appearance step: the widget's primary color (presets, color picker, or hex
 * value) and which corner of the page it anchors to.
 */
"use client";

import { clsx } from "clsx";
import { Check } from "lucide-react";
import {
  Field,
  FormSection,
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
    <FormSection
      id="chatbot-appearance"
      title="Appearance"
      description="Match the chat widget to your brand."
    >
      <div className="space-y-6">
        <fieldset className="flex min-w-0 flex-col gap-4">
          <legend className="mb-2 text-[13px] leading-5 font-medium text-brand-ink">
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
            label="Custom hex color"
            htmlFor="chatbot-color-hex"
            hint="Enter any 6-digit hex value, such as #006d5b."
            error={errors.primaryColor}
          >
            <div className="flex items-center gap-2">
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
                placeholder="#006d5b"
                spellCheck={false}
                autoComplete="off"
                aria-invalid={Boolean(errors.primaryColor)}
                aria-describedby={
                  errors.primaryColor
                    ? "chatbot-color-hex-error"
                    : "chatbot-color-hex-hint"
                }
                className={clsx(inputLook, "max-w-36 font-receipt")}
              />
            </div>
          </Field>
        </fieldset>

        <fieldset className="min-w-0 border-t border-brand-ink/10 pt-5">
          <legend className="mb-2.5 text-[13px] leading-5 font-medium text-brand-ink">
            Widget position
          </legend>
          <div className="grid max-w-md grid-cols-2 gap-3">
            {WIDGET_POSITIONS.map(({ value, label }) => {
              const selected = settings.position === value;
              return (
                <label
                  key={value}
                  className={clsx(
                    "relative flex cursor-pointer flex-col gap-2 rounded-control border p-2.5 text-[13px] transition-colors duration-150",
                    selected
                      ? "border-primary-700 bg-primary-700/[0.04] font-medium text-brand-ink"
                      : "border-brand-ink/14 bg-white text-brand-ink-muted hover:border-brand-ink/28 hover:text-brand-ink",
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
                  <span
                    aria-hidden="true"
                    className={clsx(
                      "flex h-9 items-end rounded-[4px] bg-brand-mist px-2 pb-1.5",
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
    </FormSection>
  );
};
