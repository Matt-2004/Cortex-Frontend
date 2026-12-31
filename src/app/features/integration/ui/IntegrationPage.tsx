/**
 * Website installation & embed code onboarding page (/console/integration).
 * Presents a continuous three-step vertical workflow: configure website origin,
 * add the embed script, and verify the live installation.
 */
"use client";

import { useCallback, useState, type ReactNode } from "react";
import Link from "next/link";
import { clsx } from "clsx";
import { ArrowRight, Check, ExternalLink } from "lucide-react";
import { Container } from "@/app/features/landing/ui/primitives";
import { PageHeader, SignedIn } from "@/app/features/console/ui/ConsoleShell";
import {
  EmptyState,
  ErrorState,
  Notice,
  Skeleton,
  Spinner,
  StatusIndicator,
  buttonPrimary,
  buttonSecondary,
  textLink,
} from "@/app/features/console/ui/consoleUi";
import { useOrganizationPicker } from "@/app/features/documents/hooks/useOrganizationPicker";
import {
  canManage,
  type Organization,
} from "@/app/features/organizations/types/organization.types";
import { useResource } from "@/app/features/console/hooks/useResource";
import {
  widgetApi,
  type Widget,
} from "@/app/features/chatbot/api/widgetApi";
import { apiRequest } from "@/app/shared/utils/API/apiClient";
import { ApiError } from "@/app/shared/utils/errors/apiError";
import type { VerificationState } from "../types/integration.types";
import { primaryWebsiteOrigin } from "../utils/formatEmbedSnippet";
import { EmbedCodePanel } from "./EmbedCodePanel";
import { InstallStepsPanel } from "./InstallStepsPanel";

const TITLE = "Integration";
const DESCRIPTION =
  "Install the Cortex assistant on your website in three steps.";

const inlineCode =
  "rounded-badge bg-brand-mist px-1.5 py-0.5 font-receipt text-xs text-brand-ink";

interface IntegrationData {
  snippet: string | null;
  widget: Widget | null;
}

const Loading = () => (
  <div role="status" aria-label="Loading integration" className="space-y-8">
    {[0, 1, 2].map((index) => (
      <div
        key={index}
        className={clsx(
          "flex gap-4",
          index > 0 && "border-t border-brand-ink/10 pt-8",
        )}
      >
        <Skeleton className="h-6 w-6 shrink-0 rounded-full" />
        <div className="min-w-0 flex-1 space-y-3">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-4 w-80 max-w-full" />
          <Skeleton
            className={clsx(
              "w-full rounded-[10px]",
              index === 1 ? "h-32" : "h-12",
            )}
          />
        </div>
      </div>
    ))}
  </div>
);

/** /console/integration */
export const IntegrationPage = () => (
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
    <Integration />
  </SignedIn>
);

const Body = ({ children }: { children: ReactNode }) => (
  <Container className="py-8 pb-16">
    <div className="max-w-4xl">{children}</div>
  </Container>
);

const Integration = () => {
  const { resource, selected, retry } = useOrganizationPicker();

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
        ) : selected && !canManage(selected.role) ? (
          <Notice>
            Only owners and admins can view and manage website installation
            settings for {selected.name}.
          </Notice>
        ) : selected ? (
          <OrganizationIntegration key={selected.id} organization={selected} />
        ) : (
          <EmptyState
            title="No organization yet"
            description="Create an organization, or accept an invitation, to configure your widget and generate its embed code."
            action={
              <Link href="/console/organizations" className={buttonSecondary}>
                Go to Organizations
              </Link>
            }
          />
        )}
      </Body>
    </>
  );
};

const OrganizationIntegration = ({
  organization,
  onVerifyInstallation,
}: {
  organization: Organization;
  /** Optional real backend verification handler when supported by the API. */
  onVerifyInstallation?: (origin: string) => Promise<{ ok: boolean; message?: string }>;
}) => {
  const load = useCallback(
    async (signal: AbortSignal): Promise<IntegrationData> => {
      const [embedResult, widgetResult] = await Promise.allSettled([
        apiRequest<{ snippet: string }>(
          "/api/organizations/" +
            encodeURIComponent(organization.id) +
            "/widget/embed",
          { auth: true, signal },
        ),
        widgetApi.get(organization.id, signal),
      ]);

      const widget =
        widgetResult.status === "fulfilled" ? widgetResult.value : null;

      if (embedResult.status === "fulfilled") {
        return { snippet: embedResult.value.snippet, widget };
      }

      const reason = embedResult.reason;
      if (reason instanceof ApiError && reason.status === 404) {
        return { snippet: null, widget };
      }
      throw reason;
    },
    [organization.id],
  );

  const { resource, retry } = useResource(load, {
    cacheKey: `org:${organization.id}:widget-embed`,
  });

  if (resource.status === "loading") return <Loading />;

  if (resource.status === "error") {
    return (
      <ErrorState
        title="Installation settings could not be loaded"
        message={resource.error.message}
        onRetry={retry}
      />
    );
  }

  return (
    <InstallationWorkflow
      organization={organization}
      snippet={resource.data.snippet}
      widget={resource.data.widget}
      onVerifyInstallation={onVerifyInstallation}
    />
  );
};

const InstallationWorkflow = ({
  organization,
  snippet,
  widget,
  onVerifyInstallation,
}: {
  organization: Organization;
  snippet: string | null;
  widget: Widget | null;
  onVerifyInstallation?: (origin: string) => Promise<{ ok: boolean; message?: string }>;
}) => {
  const [verification, setVerification] = useState<{
    state: VerificationState;
    message?: string;
  }>({ state: "idle" });

  const origins = widget?.allowedOrigins ?? [];
  const primaryOrigin = primaryWebsiteOrigin(origins);
  const hasOrigin = origins.length > 0;
  const isEnabled = widget?.isEnabled ?? false;
  const step1Ready = Boolean(widget && hasOrigin && isEnabled);

  const runVerification = async () => {
    if (!onVerifyInstallation || !primaryOrigin) return;
    setVerification({ state: "pending" });
    try {
      const outcome = await onVerifyInstallation(primaryOrigin);
      setVerification({
        state: outcome.ok ? "verified" : "failed",
        message: outcome.message,
      });
    } catch (error) {
      setVerification({
        state: "failed",
        message:
          error instanceof Error
            ? error.message
            : "Could not verify the installation. Confirm the site is published and try again.",
      });
    }
  };

  return (
    <ol className="space-y-8">
      {/* ── Step 1: Configure your website ─────────────────────────── */}
      <StepRow
        number={1}
        completed={step1Ready}
        title="Configure your website"
        description="Register your website's exact origin and enable the widget so Cortex can serve requests from your domain."
      >
        <div className="space-y-4">
          {widget ? (
            <dl className="grid gap-y-2 border-y border-brand-ink/8 py-3 text-[13px] sm:grid-cols-[10rem_minmax(0,1fr)] sm:items-center sm:gap-x-4">
              <dt className="text-xs font-medium text-brand-ink-subtle">
                Widget status
              </dt>
              <dd className="flex flex-wrap items-center gap-3">
                <StatusIndicator
                  tone={isEnabled ? "success" : "warning"}
                  label={isEnabled ? "Enabled" : "Disabled"}
                />
                {!isEnabled && (
                  <span className="text-xs text-brand-ink-muted">
                    Enable the widget before publishing.
                  </span>
                )}
              </dd>

              <dt className="text-xs font-medium text-brand-ink-subtle">
                Allowed {origins.length === 1 ? "origin" : "origins"}
              </dt>
              <dd className="min-w-0">
                {hasOrigin ? (
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    {origins.map((origin) => (
                      <code
                        key={origin}
                        translate="no"
                        className="font-receipt text-[12.5px] text-brand-ink"
                      >
                        {origin}
                      </code>
                    ))}
                  </div>
                ) : (
                  <span className="text-xs text-brand-ink-muted">
                    No website origin configured yet
                  </span>
                )}
              </dd>
            </dl>
          ) : null}

          {!step1Ready && (
            <Notice tone={widget ? "warning" : "info"}>
              {!widget ? (
                <>
                  Save a widget for {organization.name} in{" "}
                  <Link href="/console/widget" className={textLink}>
                    Widget settings
                  </Link>{" "}
                  to register your website origin and generate your installation
                  script.
                </>
              ) : !hasOrigin && !isEnabled ? (
                <>
                  Add your website&apos;s exact origin and enable the widget in{" "}
                  <Link href="/console/widget" className={textLink}>
                    Widget settings
                  </Link>{" "}
                  before deploying.
                </>
              ) : !hasOrigin ? (
                <>
                  Add your website&apos;s exact origin (for example{" "}
                  <code translate="no" className={inlineCode}>
                    https://yourdomain.com
                  </code>
                  ) in{" "}
                  <Link href="/console/widget" className={textLink}>
                    Widget settings
                  </Link>{" "}
                  before deploying.
                </>
              ) : (
                <>
                  The widget is currently disabled. Enable it in{" "}
                  <Link href="/console/widget" className={textLink}>
                    Widget settings
                  </Link>{" "}
                  so visitors can load the assistant on your site.
                </>
              )}
            </Notice>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/console/widget"
              className={widget ? buttonSecondary : buttonPrimary}
            >
              {widget ? "Widget settings" : "Set up widget"}
              <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
            </Link>
            {step1Ready && (
              <span className="text-xs text-brand-ink-subtle">
                Only listed origins are authorized to load this widget.
              </span>
            )}
          </div>
        </div>
      </StepRow>

      {/* ── Step 2: Add Cortex to your website ─────────────────────── */}
      <StepRow
        number={2}
        divided
        title="Add Cortex to your website"
        description={
          <>
            Paste this script just before the closing{" "}
            <code translate="no" className={inlineCode}>
              &lt;/body&gt;
            </code>{" "}
            tag in your HTML or shared layout template, then save and publish
            your website.
          </>
        }
      >
        {snippet ? (
          <EmbedCodePanel
            snippet={snippet}
            organizationName={organization.name}
          />
        ) : (
          <p className="text-[13px] text-brand-ink-muted">
            Your embed script will appear here as soon as you save your widget
            in Step 1.
          </p>
        )}
      </StepRow>

      {/* ── Step 3: Verify your installation ───────────────────────── */}
      <StepRow
        number={3}
        divided
        completed={verification.state === "verified"}
        title="Verify your installation"
        description="Open your published website, click the chat launcher in the corner, and ask a question covered by your knowledge base to confirm grounded responses."
      >
        <div className="space-y-4">
          {verification.state !== "idle" && (
            <div role="status" className="flex flex-wrap items-center gap-2.5">
              <StatusIndicator
                tone={
                  verification.state === "verified"
                    ? "success"
                    : verification.state === "failed"
                      ? "danger"
                      : "warning"
                }
                pulse={verification.state === "pending"}
                label={
                  verification.state === "verified"
                    ? "Installation verified"
                    : verification.state === "failed"
                      ? "Verification failed"
                      : "Checking website…"
                }
              />
              {verification.message && (
                <span className="text-xs text-brand-ink-muted">
                  {verification.message}
                </span>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            {primaryOrigin ? (
              <a
                href={primaryOrigin}
                target="_blank"
                rel="noopener noreferrer"
                className={
                  onVerifyInstallation ? buttonSecondary : buttonPrimary
                }
              >
                Visit website
                <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
              </a>
            ) : (
              <Link href="/console/widget" className={buttonSecondary}>
                Configure website origin
              </Link>
            )}

            {onVerifyInstallation && (
              <button
                type="button"
                onClick={() => void runVerification()}
                disabled={!primaryOrigin || verification.state === "pending"}
                className={buttonPrimary}
              >
                {verification.state === "pending" && <Spinner />}
                {verification.state === "pending"
                  ? "Verifying…"
                  : "Verify installation"}
              </button>
            )}

            <Link
              href="/console/chat"
              className="text-[13px] font-medium text-brand-ink-muted transition-colors hover:text-brand-ink"
            >
              Test in AI Playground
            </Link>
          </div>
        </div>
      </StepRow>
    </ol>
  );
};

const StepRow = ({
  number,
  title,
  description,
  completed = false,
  divided = false,
  children,
}: {
  number: number;
  title: string;
  description: ReactNode;
  completed?: boolean;
  divided?: boolean;
  children: ReactNode;
}) => (
  <li
    className={clsx(
      "flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-4",
      divided && "border-t border-brand-ink/10 pt-8",
    )}
  >
    <span
      aria-hidden="true"
      className={clsx(
        "mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-medium tabular-nums",
        completed
          ? "bg-primary-700/12 text-primary-700"
          : "border border-brand-ink/18 text-brand-ink-muted",
      )}
    >
      {completed ? <Check className="h-3.5 w-3.5 stroke-[2.25]" /> : number}
    </span>

    <div className="min-w-0 flex-1 space-y-4">
      <div>
        <h2 className="text-[15px] leading-6 font-semibold tracking-[-0.015em] text-brand-ink">
          <span className="sr-only">Step {number}: </span>
          {title}
        </h2>
        <p className="mt-1 text-[13px] leading-relaxed text-brand-ink-muted">
          {description}
        </p>
      </div>
      <div>{children}</div>
    </div>
  </li>
);
