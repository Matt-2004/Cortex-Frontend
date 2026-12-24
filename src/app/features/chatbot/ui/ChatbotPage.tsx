/**
 * The Widget page (/console/widget): how the organization's assistant
 * looks and greets visitors, with a live preview beside the settings.
 * Owners and admins manage the configuration for their organization.
 */
"use client";

import { useCallback, useState, type ReactNode } from "react";
import Link from "next/link";
import { Container } from "@/app/features/landing/ui/primitives";
import { useResource } from "@/app/features/console/hooks/useResource";
import { PageHeader, SignedIn } from "@/app/features/console/ui/ConsoleShell";
import {
  Badge,
  ErrorState,
  Field,
  Notice,
  Panel,
  Skeleton,
  Spinner,
  buttonPrimary,
  buttonSecondary,
  inputLook,
} from "@/app/features/console/ui/consoleUi";
import { useOrganizationPicker } from "@/app/features/documents/hooks/useOrganizationPicker";
import { useGuardOrganizationSwitch } from "@/app/features/console/ui/OrganizationChoice";
import {
  canManage,
  type Organization,
} from "@/app/features/organizations/types/organization.types";
import { useToast } from "@/app/features/toast/hooks/useToast";
import { useApiErrorHandler } from "@/app/shared/hooks/useApiErrorHandler";
import { widgetApi, widgetSettings, type Widget } from "../api/widgetApi";
import { useChatbotDraft } from "../hooks/useChatbotDraft";
import { defaultChatbotSettings } from "../placeholder/chatbotPlaceholder";
import { COLOR_PRESETS, type ChatbotSettings } from "../types/chatbot.types";
import {
  hasWidgetErrors,
  tidySettings,
  validateSettings,
} from "../utils/chatbotSettings";
import { normalizeHex, readableTextOn } from "../utils/color";
import { AppearancePanel } from "./AppearancePanel";
import { ChatbotPreview } from "./ChatbotPreview";
import type { WidgetLook } from "./ChatWidget";
import { IdentityPanel } from "./IdentityPanel";
import { SuggestedQuestionsPanel } from "./SuggestedQuestionsPanel";

const TITLE = "Widget";
const DESCRIPTION =
  "Set up your chat widget in three steps.";

/**
 * From xl: settings on the left, the preview on the right, kept in view
 * while the settings scroll. Narrower screens stack them, settings first.
 */
const columns =
  "grid gap-4 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] xl:items-start";

const Loading = () => (
  <div role="status" aria-label="Loading chatbot settings" className={columns}>
    <div className="flex flex-col gap-4">
      <Skeleton className="h-56 w-full rounded-card" />
      <Skeleton className="h-64 w-full rounded-card" />
    </div>
    <Skeleton className="h-[620px] w-full rounded-card" />
  </div>
);

const Body = ({ children }: { children: ReactNode }) => (
  <Container className="py-6">{children}</Container>
);

/** /console/widget */
export const ChatbotPage = () => (
  <SignedIn
    fallback={
      <>
        <PageHeader title={TITLE} description={DESCRIPTION} />
        <Body>
          <Loading />
        </Body>
      </>
    }
  >
    <Chatbot />
  </SignedIn>
);

const Chatbot = () => {
  // The same organization choice as the Knowledge base and Integration pages.
  const { resource, selected, retry } =
    useOrganizationPicker();

  if (resource.status === "ready" && selected) {
    return (
      // A fresh mount per organization, so no edits carry across.
      <OrganizationWidget
        key={selected.id}
        organization={selected}
      />
    );
  }

  return (
    <>
      <PageHeader title={TITLE} description={DESCRIPTION} />
      <Body>
        {resource.status === "loading" ? (
          <Loading />
        ) : resource.status === "error" ? (
          <ErrorState
            title="Your organizations could not be loaded"
            message={resource.error.message}
            onRetry={retry}
          />
        ) : (
          <Panel className="px-6 py-10 text-center">
            <h2 className="text-sm font-semibold text-brand-ink">
              No organization yet
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-brand-ink-muted">
              The chatbot belongs to an organization. Create one, or accept an
              invitation, to customize it.
            </p>
            <div className="mt-4">
              <Link href="/console/organizations" className={buttonSecondary}>
                Go to Organizations
              </Link>
            </div>
          </Panel>
        )}
      </Body>
    </>
  );
};

/** The settings as the preview paints them: never blank, never invalid. */
const toLook = (
  draft: ChatbotSettings,
  saved: ChatbotSettings,
  organizationName: string,
): WidgetLook => {
  const color =
    normalizeHex(draft.primaryColor) ??
    normalizeHex(saved.primaryColor) ??
    COLOR_PRESETS[0].value;
  return {
    name: draft.name.trim() || saved.name,
    welcomeMessage: draft.welcomeMessage.trim() || saved.welcomeMessage,
    color,
    onColor: readableTextOn(color),
    position: draft.position,
    // Unique and non-empty: each becomes a button keyed by its text.
    questions: [
      ...new Set(draft.suggestedQuestions.map((q) => q.trim()).filter(Boolean)),
    ],
    organizationName,
  };
};

type OrganizationSelection = {
  organization: Organization;
};

const OrganizationWidget = (selection: OrganizationSelection) => {
  const { organization } = selection;
  const editable = canManage(organization.role);
  const loadWidget = useCallback(
    (signal: AbortSignal) =>
      editable ? widgetApi.get(organization.id, signal) : Promise.resolve(null),
    [organization.id, editable],
  );
  const { resource, retry } = useResource(loadWidget);

  if (editable && resource.status === "ready") {
    return <OrganizationChatbot {...selection} initialWidget={resource.data} />;
  }

  return (
    <>
      <PageHeader
        title={TITLE}
        description={DESCRIPTION}
      />
      <Body>
        {!editable ? (
          <Notice>Only owners and admins can manage the widget for {organization.name}.</Notice>
        ) : resource.status === "error" ? (
          <ErrorState
            title="Widget settings could not be loaded"
            message={resource.error.message}
            onRetry={retry}
          />
        ) : (
          <Loading />
        )}
      </Body>
    </>
  );
};

const OrganizationChatbot = ({
  organization,
  initialWidget,
}: OrganizationSelection & { initialWidget: Widget | null }) => {
  const { addToastMessage } = useToast();
  const handleApiError = useApiErrorHandler();
  const defaults = defaultChatbotSettings(organization.name);
  const { saved, draft, dirty, update, discard, markPublished } =
    useChatbotDraft(initialWidget ? widgetSettings(initialWidget, defaults.suggestedQuestions) : defaults);
  const [publishing, setPublishing] = useState(false);
  const [exists, setExists] = useState(initialWidget !== null);

  const [step, setStep] = useState(0);
  const errors = validateSettings(draft);
  const steps = ["Identity", "Appearance", "Websites"];
  const issues = [errors.name || errors.welcomeMessage, errors.primaryColor, errors.allowedOrigins];
  const firstIssue = issues.findIndex(Boolean);
  const invalid = hasWidgetErrors(errors);
  const look = toLook(draft, saved, organization.name);

  useGuardOrganizationSwitch(publishing, dirty ? "Switch organization? Your unsaved changes will be lost." : undefined);

  const onPublish = async () => {
    if (invalid || !dirty || publishing) return;
    setPublishing(true);
    try {
      const stored = await widgetApi.save(organization.id, tidySettings(draft), exists);
      markPublished(widgetSettings(stored, draft.suggestedQuestions));
      setExists(true);
      addToastMessage("success", "Widget settings saved.");
    } catch (error) {
      handleApiError(error);
    } finally {
      setPublishing(false);
    }
  };

  return (
    <>
      <PageHeader
        title={TITLE}
        description={DESCRIPTION}
        actions={
          <div className="flex max-w-[calc(100vw-2.5rem)] flex-wrap items-center gap-2 sm:max-w-[calc(100vw-4rem)] lg:max-w-none">
            {dirty ? (
              <Badge tone="warning">Unsaved changes</Badge>
            ) : exists ? (
              <Badge tone="success">Saved</Badge>
            ) : (
              <Badge>New widget</Badge>
            )}
            <button
              type="button"
              onClick={discard}
              disabled={!dirty || publishing}
              className={buttonSecondary}
            >
              Discard
            </button>
          </div>
        }
      />

      <Body>
        <div className={columns}>
          <fieldset disabled={publishing} className="flex min-w-0 flex-col gap-4">
            <legend className="sr-only">Chatbot settings</legend>
            <nav aria-label="Widget setup" className="flex gap-1 rounded-card border border-black/10 bg-white p-1">
              {steps.map((label, index) => (
                <button
                  key={label}
                  type="button"
                  aria-current={step === index ? "step" : undefined}
                  onClick={() => setStep(index)}
                  className={`flex flex-1 flex-wrap items-center justify-center gap-1.5 rounded-md px-1 py-2 text-xs font-medium ${step === index ? "bg-teal-50 text-teal-900" : "text-brand-ink-muted hover:bg-black/5"}`}
                >
                  <span className={`grid size-5 place-items-center rounded-full ${step === index ? "bg-teal-700 text-white" : "bg-black/5"}`}>
                    {index + 1}
                  </span>
                  {label}
                </button>
              ))}
            </nav>
            <span className="sr-only" role="status">
              Step {step + 1} of {steps.length}, {steps[step]}
            </span>
            <div hidden={step !== 0}>
              <IdentityPanel settings={draft} errors={errors} onChange={update} />
              <details className="mt-3 text-sm text-brand-ink-muted">
                <summary className="cursor-pointer py-1">
                  Suggested questions (preview only)
                </summary>
                <SuggestedQuestionsPanel
                  questions={draft.suggestedQuestions}
                  errors={errors.suggestedQuestions}
                  onChange={(questions) => update("suggestedQuestions", questions)}
                />
              </details>
            </div>
            {step === 1 && (
              <AppearancePanel
                settings={draft}
                errors={errors}
                previewColor={look.color}
                onChange={update}
              />
            )}
            {step === 2 && (
              <Panel className="flex flex-col gap-4 p-4">
                <Field
                  label="Website addresses"
                  htmlFor="chatbot-origins"
                  hint="Enter one address per line, including https:// and no page path."
                  error={errors.allowedOrigins}
                >
                  <textarea
                    id="chatbot-origins"
                    value={draft.allowedOrigins}
                    onChange={(event) => update("allowedOrigins", event.target.value)}
                    rows={3}
                    spellCheck={false}
                    aria-invalid={Boolean(errors.allowedOrigins)}
                    aria-describedby={errors.allowedOrigins ? "chatbot-origins-error" : "chatbot-origins-hint"}
                    className={`${inputLook} h-auto resize-y py-2`}
                  />
                </Field>
                <label className="flex items-center gap-2 text-sm text-brand-ink">
                  <input
                    type="checkbox"
                    checked={draft.isEnabled}
                    onChange={(event) => update("isEnabled", event.target.checked)}
                  />
                  Enable the widget on these websites
                </label>
              </Panel>
            )}
            <div className="flex items-center justify-between gap-2">
              {step > 0 && (
                <button type="button" className={buttonSecondary} onClick={() => setStep(step - 1)}>
                  Back
                </button>
              )}
              {step < steps.length - 1 ? (
                <button
                  type="button"
                  className={`${buttonPrimary} ml-auto`}
                  disabled={Boolean(issues[step])}
                  onClick={() => setStep(step + 1)}
                >
                  Next · {steps[step + 1]}
                </button>
              ) : firstIssue >= 0 && firstIssue < step ? (
                <button type="button" className={buttonPrimary} onClick={() => setStep(firstIssue)}>
                  Fix {steps[firstIssue]}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onPublish}
                  disabled={!dirty || invalid || publishing}
                  className={buttonPrimary}
                >
                  {publishing && <Spinner />}
                  {publishing ? "Saving…" : "Save widget"}
                </button>
              )}
            </div>
          </fieldset>

          <div className="min-w-0 xl:sticky xl:top-6">
            <ChatbotPreview look={look} />
          </div>
        </div>
      </Body>
    </>
  );
};
