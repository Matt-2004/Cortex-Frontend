/**
 * Organization Settings tab: rename the organization, set its logo, and read
 * workspace identifiers using a flat two-column settings layout.
 */
"use client";

import { useState, type FormEvent } from "react";
import { clsx } from "clsx";
import { useToast } from "@/app/features/toast/hooks/useToast";
import { useApiErrorHandler } from "@/app/shared/hooks/useApiErrorHandler";
import { organizationsApi } from "../api/organizationsApi";
import {
  ORGANIZATION_LIMITS,
  type Organization,
} from "../types/organization.types";
import {
  Avatar,
  CopyValue,
  DetailList,
  DetailRow,
  Field,
  FormActions,
  FormSection,
  Notice,
  Spinner,
  buttonPrimary,
  buttonSecondary,
  ConsoleDate,
  inputLook,
  mutedText,
} from "@/app/features/console/ui/consoleUi";

const isHttpUrl = (value: string) => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
};

type Errors = { name?: string; logoUrl?: string };

/**
 * The Settings tab: rename the organization, set its logo, read its details.
 * The API has no delete endpoint, so there is no delete action.
 */
export const SettingsPanel = ({
  organization,
  editable,
  onSaved,
}: {
  organization: Organization;
  /** False for members: they can read the settings but not change them. */
  editable: boolean;
  onSaved: () => Promise<unknown>;
}) => {
  const { addToastMessage } = useToast();
  const handleApiError = useApiErrorHandler();
  const [name, setName] = useState(organization.name);
  const [logoUrl, setLogoUrl] = useState(organization.logoUrl ?? "");
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);

  const trimmedName = name.trim();
  const trimmedLogo = logoUrl.trim();
  const changed =
    trimmedName !== organization.name ||
    trimmedLogo !== (organization.logoUrl ?? "");

  const reset = () => {
    setName(organization.name);
    setLogoUrl(organization.logoUrl ?? "");
    setErrors({});
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const found: Errors = {};
    if (!trimmedName) found.name = "Enter a name.";
    if (trimmedLogo && !isHttpUrl(trimmedLogo)) {
      found.logoUrl = "Enter a full web address, starting with https://";
    }
    setErrors(found);
    if (found.name || found.logoUrl) return;

    setSaving(true);
    try {
      await organizationsApi.update(organization.id, {
        name: trimmedName,
        logoUrl: trimmedLogo || null,
      });
      await onSaved();
      addToastMessage("success", "Your changes were saved.");
    } catch (error) {
      handleApiError(error, { onFieldErrors: setErrors });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-8">
      {!editable && (
        <Notice>
          You are a member of this organization. Only owners and admins can
          change its settings.
        </Notice>
      )}

      <FormSection
        id="settings-general"
        layout="split"
        title="General"
        description="The display name and logo people see across your workspace."
      >
        <form onSubmit={submit} noValidate className="max-w-xl">
          <fieldset disabled={!editable} className="min-w-0 space-y-5">
            <Field
              label="Organization name"
              htmlFor="settings-name"
              required
              error={errors.name}
              className="max-w-md"
            >
              <input
                id="settings-name"
                name="name"
                value={name}
                onChange={(event) => {
                  setName(event.target.value);
                  setErrors((current) => ({ ...current, name: undefined }));
                }}
                maxLength={ORGANIZATION_LIMITS.nameMax}
                placeholder="Acme Outdoor Co."
                autoComplete="organization"
                required
                aria-invalid={Boolean(errors.name)}
                aria-describedby={
                  errors.name ? "settings-name-error" : undefined
                }
                className={inputLook}
              />
            </Field>

            <Field
              label="Logo URL"
              htmlFor="settings-logo"
              optional
              error={errors.logoUrl}
              hint="A link to a square image. Leave empty to show initials."
            >
              <div className="flex items-center gap-2.5">
                <Avatar
                  name={trimmedName || organization.name}
                  src={isHttpUrl(trimmedLogo) ? trimmedLogo : null}
                  shape="square"
                  className="h-9 w-9 border border-brand-ink/10 text-xs"
                />
                <input
                  id="settings-logo"
                  name="logoUrl"
                  type="url"
                  inputMode="url"
                  value={logoUrl}
                  onChange={(event) => {
                    setLogoUrl(event.target.value);
                    setErrors((current) => ({
                      ...current,
                      logoUrl: undefined,
                    }));
                  }}
                  maxLength={ORGANIZATION_LIMITS.logoUrlMax}
                  placeholder="https://yourstore.com/logo.png"
                  autoComplete="off"
                  spellCheck={false}
                  aria-invalid={Boolean(errors.logoUrl)}
                  aria-describedby={
                    errors.logoUrl
                      ? "settings-logo-error"
                      : "settings-logo-hint"
                  }
                  className={inputLook}
                />
              </div>
            </Field>

            {editable && (
              <FormActions
                leading={
                  changed ? (
                    <p className={clsx("text-xs", mutedText)}>
                      You have unsaved changes.
                    </p>
                  ) : null
                }
              >
                <button
                  type="button"
                  onClick={reset}
                  disabled={!changed || saving}
                  className={buttonSecondary}
                >
                  Discard
                </button>
                <button
                  type="submit"
                  disabled={!changed || saving}
                  className={buttonPrimary}
                >
                  {saving && <Spinner />}
                  {saving ? "Saving…" : "Save changes"}
                </button>
              </FormActions>
            )}
          </fieldset>
        </form>
      </FormSection>

      <FormSection
        id="settings-details"
        layout="split"
        divided
        title="Details"
        description="Read-only identifiers used when configuring APIs or support requests."
      >
        <div className="max-w-xl border-t border-brand-ink/10 sm:border-t-0">
          <DetailList>
            <DetailRow label="Organization ID" flush>
              <CopyValue value={organization.id} label="organization ID" />
            </DetailRow>
            <DetailRow label="Slug" flush>
              <span translate="no" className="font-receipt text-[13px]">
                {organization.slug}
              </span>
            </DetailRow>
            <DetailRow label="Created" flush>
              <ConsoleDate iso={organization.createdAt} />
            </DetailRow>
          </DetailList>
        </div>
      </FormSection>
    </div>
  );
};
