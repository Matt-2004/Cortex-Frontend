/**
 * Identity: the chatbot's name and its welcome message.
 */
"use client";

import { clsx } from "clsx";
import {
  Field,
  Panel,
  PanelHeader,
  inputLook,
  mutedText,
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
  <Panel>
    <section aria-labelledby="chatbot-identity">
      <PanelHeader
        id="chatbot-identity"
        title="Identity"
        description="What visitors see when they open the chat."
      />
      <div className="flex flex-col gap-4 p-4">
        <Field
          label="Chatbot name"
          htmlFor="chatbot-name"
          hint="Shown in the chat header."
          error={errors.name}
        >
          <input
            id="chatbot-name"
            value={settings.name}
            onChange={(event) => onChange("name", event.target.value)}
            maxLength={CHATBOT_LIMITS.nameMax}
            autoComplete="off"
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
          error={errors.welcomeMessage}
        >
          <textarea
            id="chatbot-welcome"
            value={settings.welcomeMessage}
            onChange={(event) => onChange("welcomeMessage", event.target.value)}
            maxLength={CHATBOT_LIMITS.welcomeMessageMax}
            rows={3}
            aria-invalid={Boolean(errors.welcomeMessage)}
            aria-describedby={clsx(
              "chatbot-welcome-count",
              errors.welcomeMessage && "chatbot-welcome-error",
            )}
            className={clsx(inputLook, "h-auto resize-y py-2 leading-relaxed")}
          />
          <p
            id="chatbot-welcome-count"
            className={clsx(
              "-mt-0.5 text-right text-xs tabular-nums",
              mutedText,
            )}
          >
            {settings.welcomeMessage.length}/{CHATBOT_LIMITS.welcomeMessageMax}
          </p>
        </Field>
      </div>
    </section>
  </Panel>
);
