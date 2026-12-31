/**
 * Suggested questions: up to four quick buttons a visitor sees when the
 * chat opens. Each one can be edited in place or removed.
 */
"use client";

import { useState, type KeyboardEvent } from "react";
import { clsx } from "clsx";
import { Plus, X } from "lucide-react";
import {
  buttonSecondary,
  inputLook,
  mutedText,
} from "@/app/features/console/ui/consoleUi";
import { CHATBOT_LIMITS, type ChatbotErrors } from "../types/chatbot.types";

export const SuggestedQuestionsPanel = ({
  questions,
  errors,
  onChange,
}: {
  questions: string[];
  errors: ChatbotErrors["suggestedQuestions"];
  onChange: (questions: string[]) => void;
}) => {
  const [next, setNext] = useState("");
  const [addError, setAddError] = useState<string | null>(null);
  const full = questions.length >= CHATBOT_LIMITS.questionsMax;

  const add = () => {
    const question = next.trim();
    if (!question) {
      setAddError("Type a question first.");
      return;
    }
    if (
      questions.some((q) => q.trim().toLowerCase() === question.toLowerCase())
    ) {
      setAddError("This question is already listed.");
      return;
    }
    onChange([...questions, question]);
    setNext("");
    setAddError(null);
  };

  const onAddKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    add();
  };

  return (
    <section aria-labelledby="chatbot-questions" className="space-y-3">
      <div>
        <h3
          id="chatbot-questions"
          className="text-[13px] font-medium text-brand-ink"
        >
          Preview questions{" "}
          <span className="font-normal text-brand-ink-subtle tabular-nums">
            ({questions.length}/{CHATBOT_LIMITS.questionsMax})
          </span>
        </h3>
        <p className={clsx("mt-0.5 text-xs", mutedText)}>
          Try up to {CHATBOT_LIMITS.questionsMax} quick questions in the live
          preview.
        </p>
      </div>

      <div className="flex flex-col gap-2.5">
        {questions.length > 0 && (
          <ol className="flex flex-col gap-2">
            {questions.map((question, index) => {
              const id = `chatbot-question-${index}`;
              const error = errors?.[index];
              return (
                // Index keys: the inputs are controlled, so removing one
                // re-fills the rest with the right values.
                <li key={index} className="flex flex-col gap-1">
                  <div className="flex items-center gap-2">
                    <input
                      id={id}
                      aria-label={`Question ${index + 1}`}
                      value={question}
                      onChange={(event) =>
                        onChange(
                          questions.map((q, i) =>
                            i === index ? event.target.value : q,
                          ),
                        )
                      }
                      maxLength={CHATBOT_LIMITS.questionMax}
                      autoComplete="off"
                      aria-invalid={Boolean(error)}
                      aria-describedby={error ? `${id}-error` : undefined}
                      className={inputLook}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        onChange(questions.filter((_, i) => i !== index))
                      }
                      aria-label={`Remove question ${index + 1}`}
                      title="Remove"
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-control text-brand-ink-subtle transition-colors duration-150 hover:bg-brand-mist hover:text-brand-ink disabled:pointer-events-none disabled:opacity-60"
                    >
                      <X aria-hidden="true" className="h-4 w-4" />
                    </button>
                  </div>
                  {error && (
                    <p
                      id={`${id}-error`}
                      role="alert"
                      className="text-xs text-status-error-text"
                    >
                      {error}
                    </p>
                  )}
                </li>
              );
            })}
          </ol>
        )}

        {full ? (
          <p className={clsx("text-xs", mutedText)}>
            That&apos;s the most a chat shows. Remove one to add another.
          </p>
        ) : (
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <input
                aria-label="New question"
                placeholder="e.g. What plans do you offer?"
                value={next}
                onChange={(event) => {
                  setNext(event.target.value);
                  setAddError(null);
                }}
                onKeyDown={onAddKey}
                maxLength={CHATBOT_LIMITS.questionMax}
                autoComplete="off"
                aria-invalid={Boolean(addError)}
                aria-describedby={
                  addError ? "chatbot-question-new-error" : undefined
                }
                className={inputLook}
              />
              <button type="button" onClick={add} className={buttonSecondary}>
                <Plus aria-hidden="true" className="h-4 w-4" />
                Add
              </button>
            </div>
            {addError && (
              <p
                id="chatbot-question-new-error"
                role="alert"
                className="text-xs text-status-error-text"
              >
                {addError}
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
