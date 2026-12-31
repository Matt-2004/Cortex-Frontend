/**
 * Identity step: the chatbot's display name and initial welcome message.
 */
"use client";

import { clsx } from "clsx";
import {
  Field,
  FormSection,
  inputLook,
  textareaLook,
} from "@/app/features/console/ui/consoleUi";
import {
  CHATBOT_LIMITS,
  type ChatbotErrors,
  type ChatbotSettings,
} from "../types/chatbot.types";

export const IdentityPanel = ({
  settings,
  errors,
  onChange,
}: {
  settings: ChatbotSettings;
  errors: ChatbotErrors;
  onChange: <K extends keyof ChatbotSettings>(
    key: K,
    value: ChatbotSettings[K],
  ) => void;
}) => (
  <FormSection
    id="chatbot-identity"
    title="Identity"
    description="What visitors see when they open the chat."
  >
    <div className="space-y-5">
      <Field
        label="Chatbot name"
        htmlFor="chatbot-name"
        required
        hint="Shown in the chat header."
        error={errors.name}
        className="max-w-md"
      >
        <input
          id="chatbot-name"
          value={settings.name}
          onChange={(event) => onChange("name", event.target.value)}
          maxLength={CHATBOT_LIMITS.nameMax}
          placeholder="e.g. Support Assistant"
          autoComplete="off"
          required
          aria-invalid={Boolean(errors.name)}
          aria-describedby={
            errors.name ? "chatbot-name-error" : "chatbot-name-hint"
          }
          className={inputLook}
        />
      </Field>

      <Field
        label="Welcome message"
        htmlFor="chatbot-welcome"
        required
        error={errors.welcomeMessage}
        hint="Displayed as the first message when a visitor opens the widget."
        meta={
          <span id="chatbot-welcome-count" className="tabular-nums">
            {settings.welcomeMessage.length}/{CHATBOT_LIMITS.welcomeMessageMax}
          </span>
        }
      >
        <textarea
          id="chatbot-welcome"
          value={settings.welcomeMessage}
          onChange={(event) => onChange("welcomeMessage", event.target.value)}
          maxLength={CHATBOT_LIMITS.welcomeMessageMax}
          rows={3}
          placeholder="Hi! How can we help you today?"
          required
          aria-invalid={Boolean(errors.welcomeMessage)}
          aria-describedby={clsx(
            "chatbot-welcome-count",
            errors.welcomeMessage
              ? "chatbot-welcome-error"
              : "chatbot-welcome-hint",
          )}
          className={textareaLook}
        />
      </Field>
    </div>
  </FormSection>
);
