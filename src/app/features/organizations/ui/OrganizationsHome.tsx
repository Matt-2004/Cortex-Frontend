/**
 * Organizations page (/console/organizations): a clean workspace switcher list
 * of every organization the user belongs to, plus a modal to create one.
 */
"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { clsx } from "clsx";
import { ArrowRight, Plus } from "lucide-react";
import { Container } from "@/app/features/landing/ui/primitives";
import { useToast } from "@/app/features/toast/hooks/useToast";
import { useApiErrorHandler } from "@/app/shared/hooks/useApiErrorHandler";
import { organizationsApi } from "../api/organizationsApi";
import { useOrganizationChoice } from "@/app/features/console/ui/OrganizationChoice";
import {
  canManage,
  ORGANIZATION_LIMITS,
  roleLabel,
  type Organization,
  type OrganizationMember,
} from "../types/organization.types";
import {
  PageHeader,
  SignedIn,
  useOrganizationAccess,
} from "@/app/features/console/ui/ConsoleShell";
import {
  Avatar,
  EmptyState,
  ErrorState,
  Field,
  Modal,
  SearchInput,
  Skeleton,
  Spinner,
  buttonPrimary,
  buttonSecondary,
  inputLook,
  mutedText,
  textLink,
} from "@/app/features/console/ui/consoleUi";

export const organizationPath = (organizationId: string) =>
  `/console/organizations/${encodeURIComponent(organizationId)}`;

/** "Acme Outdoor Co." → "acme-outdoor-co" */
const slugify = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, ORGANIZATION_LIMITS.slugMax);

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const DESCRIPTION =
  "Select a workspace to manage its AI assistant, knowledge base, and team.";

/** Show search only when the user belongs to enough workspaces to benefit. */
const SEARCH_THRESHOLD = 6;

/** Beyond this many rows, stop fetching individual member counts. */
const PEOPLE_ROWS = 12;

export const OrganizationsHome = () => (
  <SignedIn
    fallback={
      <>
        <PageHeader title="Organizations" description={DESCRIPTION} />
        <OrganizationsLayout state={{ status: "loading" }} />
      </>
    }
  >
    <Organizations />
  </SignedIn>
);

const Organizations = () => {
  const [creating, setCreating] = useState(false);
  const { resource, retry } = useOrganizationChoice();

  return (
    <>
      <PageHeader
        title="Organizations"
        description={DESCRIPTION}
        actions={
          <button
            type="button"
            onClick={() => setCreating(true)}
            className={buttonPrimary}
          >
            <Plus aria-hidden="true" className="h-4 w-4" />
            New organization
          </button>
        }
      />

      {resource.status === "error" ? (
        <Container className="py-8 pb-16">
          <div className="max-w-5xl">
            <ErrorState
              title="Your organizations could not be loaded"
              message={resource.error.message}
              onRetry={retry}
            />
          </div>
        </Container>
      ) : (
        <OrganizationsLayout
          onCreate={() => setCreating(true)}
          state={
            resource.status === "ready"
              ? {
                  status: "ready",
                  // Workspaces the user can open come first.
                  data: [
                    ...resource.data.filter((o) => canManage(o.role)),
                    ...resource.data.filter((o) => !canManage(o.role)),
                  ],
                }
              : resource
          }
        />
      )}

      <CreateOrganizationModal
        open={creating}
        onClose={() => setCreating(false)}
      />
    </>
  );
};

type ListState =
  | { status: "loading" }
  | { status: "ready"; data: Organization[] };

const OrganizationsLayout = ({
  state,
  onCreate,
}: {
  state: ListState;
  onCreate?: () => void;
}) => (
  <Container className="py-8 pb-16">
    <div className="max-w-5xl">
      <WorkspaceList state={state} onCreate={onCreate} />
    </div>
  </Container>
);

/** Who is in each organization: a list, "error", or absent while loading. */
type People = Record<string, OrganizationMember[] | "error">;

/**
 * Fetches member counts for each manageable organization. Failures degrade
 * silently because the count is supplemental metadata.
 */
const usePeople = (organizationIds: string[]) => {
  const key = organizationIds.slice(0, PEOPLE_ROWS).join(",");
  const [people, setPeople] = useState<People>({});

  useEffect(() => {
    if (!key) return;
    const controller = new AbortController();
    for (const id of key.split(",")) {
      organizationsApi
        .members(id, controller.signal)
        .then((members) => setPeople((all) => ({ ...all, [id]: members })))
        .catch(() => {
          if (!controller.signal.aborted) {
            setPeople((all) => ({ ...all, [id]: "error" }));
          }
        });
    }
    return () => controller.abort();
  }, [key]);

  return people;
};

const memberCountLabel = (members: People[string] | undefined) => {
  if (!Array.isArray(members)) return null;
  const n = members.length;
  return `${n.toLocaleString()} member${n === 1 ? "" : "s"}`;
};

const WorkspaceList = ({
  state,
  onCreate,
}: {
  state: ListState;
  onCreate?: () => void;
}) => {
  const [query, setQuery] = useState("");
  const organizations = state.status === "ready" ? state.data : [];
  const showSearch = organizations.length >= SEARCH_THRESHOLD;
  const needle = showSearch ? query.trim().toLowerCase() : "";

  const visible = needle
    ? organizations.filter(
        (org) =>
          org.name.toLowerCase().includes(needle) ||
          org.slug.toLowerCase().includes(needle),
      )
    : organizations;

  const people = usePeople(
    organizations.filter((o) => canManage(o.role)).map((o) => o.id),
  );

  if (state.status === "loading") {
    return (
      <div role="status" aria-label="Loading organizations" className="space-y-4">
        <Skeleton className="h-4 w-28" />
        <ul className="divide-y divide-brand-ink/10 border-t border-brand-ink/10">
          {[0, 1, 2].map((row) => (
            <li
              key={row}
              aria-hidden="true"
              className="flex items-center justify-between gap-4 py-4"
            >
              <div className="flex min-w-0 items-center gap-4">
                <Skeleton className="h-11 w-11 shrink-0 rounded-box" />
                <div className="space-y-2">
                  <Skeleton className="h-4 w-44 max-w-full" />
                  <Skeleton className="h-3 w-56 max-w-full" />
                </div>
              </div>
              <Skeleton className="hidden h-4 w-28 sm:block" />
            </li>
          ))}
        </ul>
      </div>
    );
  }

  if (organizations.length === 0) {
    return (
      <EmptyState
        title="No organizations yet"
        description="Create your first organization to configure an AI assistant, index knowledge, and invite teammates."
        action={
          onCreate ? (
            <button type="button" onClick={onCreate} className={buttonPrimary}>
              <Plus aria-hidden="true" className="h-4 w-4" />
              New organization
            </button>
          ) : undefined
        }
      />
    );
  }

  const totalLabel = `${organizations.length.toLocaleString()} workspace${organizations.length === 1 ? "" : "s"}`;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-brand-ink-subtle tabular-nums">
          {needle
            ? `Showing ${visible.length.toLocaleString()} of ${totalLabel}`
            : totalLabel}
        </p>
        {showSearch && (
          <SearchInput
            label="Search organizations"
            placeholder="Search workspaces"
            value={query}
            onChange={setQuery}
            className="sm:w-64"
          />
        )}
      </div>

      {visible.length === 0 ? (
        <div className="border-t border-brand-ink/10 py-12 text-center">
          <p className="text-sm font-medium text-brand-ink">
            No matching workspaces
          </p>
          <p className={clsx("mt-1 text-xs", mutedText)}>
            No organizations match &ldquo;{query.trim()}&rdquo;.{" "}
            <button
              type="button"
              onClick={() => setQuery("")}
              className={textLink}
            >
              Clear search
            </button>
          </p>
        </div>
      ) : (
        <ul
          aria-label="Organizations"
          className="divide-y divide-brand-ink/10 border-t border-brand-ink/10"
        >
          {visible.map((organization, index) => {
            const manageable = canManage(organization.role);
            const memberState =
              manageable && index < PEOPLE_ROWS
                ? people[organization.id]
                : undefined;
            const memberText = memberCountLabel(memberState);
            const loadingMembers =
              manageable && index < PEOPLE_ROWS && memberState === undefined;

            return (
              <li
                key={organization.id}
                className={clsx(
                  "group relative -mx-3 flex items-center justify-between gap-4 px-3 py-4 transition-colors duration-150 sm:-mx-4 sm:px-4",
                  manageable &&
                    "cursor-pointer hover:bg-brand-mist/70 has-[a:focus-visible]:bg-brand-mist/70",
                )}
              >
                <div className="flex min-w-0 flex-1 items-center gap-4">
                  <Avatar
                    name={organization.name}
                    src={organization.logoUrl}
                    shape="square"
                    className="h-11 w-11 rounded-box text-sm"
                  />

                  <div className="min-w-0 flex-1">
                    {manageable ? (
                      <Link
                        href={organizationPath(organization.id)}
                        className="block truncate text-[15px] leading-6 font-semibold tracking-[-0.01em] text-brand-ink after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:rounded-box focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-primary-700"
                      >
                        {organization.name}
                      </Link>
                    ) : (
                      <p className="truncate text-[15px] leading-6 font-semibold tracking-[-0.01em] text-brand-ink">
                        {organization.name}
                      </p>
                    )}

                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-brand-ink-muted">
                      <span
                        translate="no"
                        className="truncate font-receipt text-brand-ink-subtle"
                      >
                        {organization.slug}
                      </span>

                      <span className="inline-flex items-center gap-2 whitespace-nowrap">
                        <span aria-hidden="true" className="text-brand-ink-faint">
                          ·
                        </span>
                        <span>{roleLabel(organization.role)}</span>
                      </span>

                      {loadingMembers ? (
                        <span className="inline-flex items-center gap-2 whitespace-nowrap">
                          <span
                            aria-hidden="true"
                            className="text-brand-ink-faint"
                          >
                            ·
                          </span>
                          <Skeleton className="inline-block h-3 w-14 align-middle" />
                        </span>
                      ) : memberText ? (
                        <span className="inline-flex items-center gap-2 whitespace-nowrap">
                          <span
                            aria-hidden="true"
                            className="text-brand-ink-faint"
                          >
                            ·
                          </span>
                          <span className="tabular-nums">{memberText}</span>
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>

                <div className="shrink-0">
                  {manageable ? (
                    <span
                      aria-hidden="true"
                      className="inline-flex items-center gap-1.5 text-[13px] font-medium text-brand-ink-muted transition-colors duration-150 group-hover:text-primary-700"
                    >
                      <span className="hidden sm:inline">Open workspace</span>
                      <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transition-none" />
                    </span>
                  ) : (
                    <span className="text-xs text-brand-ink-subtle">
                      View only
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

type CreateErrors = { name?: string; slug?: string };

const CreateOrganizationModal = ({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) => {
  const router = useRouter();
  const { refresh: refreshAccess } = useOrganizationAccess();
  const { addToastMessage } = useToast();
  const handleApiError = useApiErrorHandler();
  const [name, setName] = useState("");
  /** null = follow the name; a string = the user typed their own. */
  const [customSlug, setCustomSlug] = useState<string | null>(null);
  const [errors, setErrors] = useState<CreateErrors>({});
  const [saving, setSaving] = useState(false);
  /** The slug field stays hidden until asked for: the name is enough. */
  const [editingSlug, setEditingSlug] = useState(false);

  const slug = customSlug ?? slugify(name);

  const close = () => {
    if (saving) return;
    setName("");
    setCustomSlug(null);
    setEditingSlug(false);
    setErrors({});
    onClose();
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmedName = name.trim();
    const trimmedSlug = slug.trim();

    const found: CreateErrors = {};
    if (!trimmedName) found.name = "Enter a name.";
    if (trimmedSlug && !SLUG_PATTERN.test(trimmedSlug)) {
      found.slug = "Use lowercase letters, numbers and single hyphens.";
    }
    setErrors(found);
    if (found.slug) setEditingSlug(true);
    if (found.name || found.slug) return;

    setSaving(true);
    try {
      const created = await organizationsApi.create({
        name: trimmedName,
        slug: trimmedSlug || null,
      });
      // A first organization can open the Organizations area in the sidebar.
      await refreshAccess();
      addToastMessage("success", `${trimmedName} was created.`);
      setSaving(false);
      setName("");
      setCustomSlug(null);
      onClose();
      router.push(organizationPath(created.id));
    } catch (error) {
      handleApiError(error, {
        onFieldErrors: (fields) => {
          setErrors(fields);
          if (fields.slug) setEditingSlug(true);
        },
        // A taken slug comes back as 409: let the user pick another.
        onStatus: { 409: () => void setEditingSlug(true) },
      });
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title="New organization"
      description="Name it after your business. You can invite your team next."
    >
      <form onSubmit={submit} noValidate className="flex flex-col gap-5">
        <Field label="Name" htmlFor="organization-name" required error={errors.name}>
          <input
            id="organization-name"
            name="name"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              setErrors((current) => ({ ...current, name: undefined }));
            }}
            maxLength={ORGANIZATION_LIMITS.nameMax}
            placeholder="Acme Outdoor Co."
            autoComplete="organization"
            autoFocus
            required
            aria-invalid={Boolean(errors.name)}
            aria-describedby={
              errors.name ? "organization-name-error" : undefined
            }
            className={inputLook}
          />
        </Field>

        {!editingSlug ? (
          <p className={clsx("-mt-2.5 text-xs", mutedText)}>
            {slug ? (
              <>
                Slug:{" "}
                <span className="font-receipt text-brand-ink">{slug}</span>
                {" · "}
              </>
            ) : null}
            <button
              type="button"
              onClick={() => setEditingSlug(true)}
              className="font-medium text-primary-700 hover:underline underline-offset-4"
            >
              {slug ? "Change" : "Set a custom slug"}
            </button>
          </p>
        ) : (
          <Field
            label="Slug"
            htmlFor="organization-slug"
            optional
            error={errors.slug}
            hint="A short identifier: lowercase letters, numbers and hyphens."
          >
            <input
              id="organization-slug"
              name="slug"
              value={slug}
              onChange={(event) => {
                setCustomSlug(event.target.value);
                setErrors((current) => ({ ...current, slug: undefined }));
              }}
              maxLength={ORGANIZATION_LIMITS.slugMax}
              placeholder="acme-outdoor-co"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              aria-invalid={Boolean(errors.slug)}
              aria-describedby={
                errors.slug
                  ? "organization-slug-error"
                  : "organization-slug-hint"
              }
              className={clsx(inputLook, "font-receipt")}
            />
          </Field>
        )}

        <div className="flex flex-col-reverse gap-2 border-t border-brand-ink/10 pt-4 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={close}
            disabled={saving}
            className={buttonSecondary}
          >
            Cancel
          </button>
          <button type="submit" disabled={saving} className={buttonPrimary}>
            {saving && <Spinner />}
            {saving ? "Creating…" : "Create organization"}
          </button>
        </div>
      </form>
    </Modal>
  );
};
