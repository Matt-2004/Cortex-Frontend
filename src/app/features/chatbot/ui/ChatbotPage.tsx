/**
 * The Widget page (/console/widget): how the organization's assistant
 * looks and greets visitors, with a live preview beside the settings.
 *
 * Owners and admins edit; members see the settings read-only. Publishing is
 * off until the backend can store chatbot settings: see
 * ../placeholder/chatbotPlaceholder.ts before wiring real data.
 */
"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { Container } from "@/app/features/landing/ui/primitives";
import { PageHeader, SignedIn } from "@/app/features/console/ui/ConsoleShell";
import {
  Badge,
  ErrorState,
  Notice,
  Panel,
  Skeleton,
  Spinner,
  buttonPrimary,
  buttonSecondary,
} from "@/app/features/console/ui/consoleUi";
import { useOrganizationPicker } from "@/app/features/documents/hooks/useOrganizationPicker";
import { OrganizationPicker } from "@/app/features/documents/ui/OrganizationPicker";
import {
  canManage,
  type Organization,
} from "@/app/features/organizations/types/organization.types";
import { useToast } from "@/app/features/toast/hooks/useToast";
import { useApiErrorHandler } from "@/app/shared/hooks/useApiErrorHandler";
import { useChatbotDraft } from "../hooks/useChatbotDraft";
import {
  defaultChatbotSettings,
  publishChatbotSettings,
} from "../placeholder/chatbotPlaceholder";
import { COLOR_PRESETS, type ChatbotSettings } from "../types/chatbot.types";
import {
  hasErrors,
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
  "Change how the chat widget on your website looks and greets visitors. The preview updates as you type.";

const PUBLISH_NOTE_ID = "chatbot-publish-note";

/**
 * From xl: settings on the left, the preview on the right, kept in view
 * while the settings scroll. Narrower screens stack them, preview first.
 */
const columns =
  "grid gap-4 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] xl:items-start";

const Loading = () => (
  <div role="status" aria-label="Loading chatbot settings" className={columns}>
    <div className="flex flex-col gap-4">
      <Skeleton className="h-56 w-full rounded-card" />
      <Skeleton className="h-64 w-full rounded-card" />
    </div>
    <Skeleton className="order-first h-[620px] w-full rounded-card xl:order-none" />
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
  const { resource, organizations, selected, select, retry } =
    useOrganizationPicker();

  if (resource.status === "ready" && selected) {
    return (
      // A fresh mount per organization, so no edits carry across.
      <OrganizationChatbot
        key={selected.id}
        organization={selected}
        organizations={organizations}
        onSelect={select}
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

const OrganizationChatbot = ({
  organization,
  organizations,
  onSelect,
}: {
  organization: Organization;
  organizations: Organization[];
  onSelect: (organizationId: string) => void;
}) => {
  const { addToastMessage } = useToast();
  const handleApiError = useApiErrorHandler();
  const editable = canManage(organization.role);
  const { saved, draft, dirty, update, discard, markPublished } =
    useChatbotDraft(defaultChatbotSettings(organization.name));
  const [publishing, setPublishing] = useState(false);
  const [published, setPublished] = useState(false);

  const errors = validateSettings(draft);
  const invalid = hasErrors(errors);
  const look = toLook(draft, saved, organization.name);
  // Read once here: null until the backend has an endpoint.
  const publish = publishChatbotSettings;

  const switchOrganization = (organizationId: string) => {
    if (
      dirty &&
      !window.confirm("Switch organization? Your unsaved changes will be lost.")
    ) {
      return;
    }
    onSelect(organizationId);
  };

  const onPublish = async () => {
    if (!publish || !editable || invalid) return;
    setPublishing(true);
    try {
      const stored = await publish(organization.id, tidySettings(draft));
      // Only now, with the server's answer, does the page show it as live.
      markPublished(stored);
      setPublished(true);
      addToastMessage("success", "Your chatbot changes are published.");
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
          // PageHeader's action row doesn't shrink, so four controls would
          // run off a phone screen: cap this group at the content width
          // (viewport minus Container padding; the sidebar joins at lg) so
          // it wraps instead.
          <div className="flex max-w-[calc(100vw-2.5rem)] flex-wrap items-center gap-2 sm:max-w-[calc(100vw-4rem)] lg:max-w-none">
            {organizations.length > 1 && (
              <OrganizationPicker
                organizations={organizations}
                selectedId={organization.id}
                onSelect={switchOrganization}
                disabled={publishing}
              />
            )}
            {dirty ? (
              <Badge tone="warning">Unsaved changes</Badge>
            ) : published ? (
              <Badge tone="success">Published</Badge>
            ) : (
              <Badge>Not published</Badge>
            )}
            {editable && (
              <>
                <button
                  type="button"
                  onClick={discard}
                  disabled={!dirty || publishing}
                  className={buttonSecondary}
                >
                  Discard
                </button>
                <button
                  type="button"
                  onClick={onPublish}
                  disabled={!publish || !dirty || invalid || publishing}
                  aria-describedby={publish ? undefined : PUBLISH_NOTE_ID}
                  title={publish ? undefined : "Publishing isn't available yet"}
                  className={buttonPrimary}
                >
                  {publishing && <Spinner />}
                  {publishing ? "Publishing…" : "Save & publish"}
                </button>
              </>
            )}
          </div>
        }
      />

      <Body>
        <div className="mb-4 flex flex-col gap-3">
          {!editable ? (
            <Notice>
              You are a member of {organization.name}. Only owners and admins
              can change the chatbot.
            </Notice>
          ) : (
            !publish && (
              <div id={PUBLISH_NOTE_ID}>
                <Notice tone="warning">
                  Publishing isn&apos;t available yet: Cortex can&apos;t store
                  chatbot settings until the backend supports them. Your changes
                  update the preview only, and are lost when you leave this
                  page.
                </Notice>
              </div>
            )
          )}
        </div>

        <div className={columns}>
          {/* Members read the settings; the disabled fieldset locks them all. */}
          <fieldset
            disabled={!editable}
            className="flex min-w-0 flex-col gap-4"
          >
            <legend className="sr-only">Chatbot settings</legend>
            <IdentityPanel settings={draft} errors={errors} onChange={update} />
            <AppearancePanel
              settings={draft}
              errors={errors}
              previewColor={look.color}
              onChange={update}
            />
            <SuggestedQuestionsPanel
              questions={draft.suggestedQuestions}
              errors={errors.suggestedQuestions}
              onChange={(questions) => update("suggestedQuestions", questions)}
            />
          </fieldset>

          <div className="order-first min-w-0 xl:sticky xl:top-6 xl:order-none">
            <ChatbotPreview look={look} />
          </div>
        </div>
      </Body>
    </>
  );
};
