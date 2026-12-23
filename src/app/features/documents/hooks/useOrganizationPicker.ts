/**
 * Hook behind the organization picker: loads the user's organizations and
 * resolves the shared console choice against current memberships.
 */
"use client";

import { useCallback, useEffect } from "react";
import { useResource } from "@/app/features/console/hooks/useResource";
import { organizationsApi } from "@/app/features/organizations/api/organizationsApi";
import {
  canManage,
  type Organization,
} from "@/app/features/organizations/types/organization.types";
import { useOrganizationChoice } from "@/app/features/console/ui/OrganizationChoice";

export function useOrganizationPicker() {
  const load = useCallback(
    (signal: AbortSignal) => organizationsApi.list(signal),
    [],
  );
  const { resource, retry } = useResource(load);
  const { chosenId, select } = useOrganizationChoice();

  const organizations: Organization[] =
    resource.status === "ready"
      ? [...resource.data].sort((a, b) => a.name.localeCompare(b.name))
      : [];
  const selected =
    organizations.find((entry) => entry.id === chosenId) ??
    organizations.find((entry) => canManage(entry.role)) ??
    organizations[0] ??
    null;

  // Remember the initial default or a replacement after membership changes.
  const selectedId = selected?.id;
  useEffect(() => {
    if (selectedId && selectedId !== chosenId) select(selectedId);
  }, [chosenId, selectedId, select]);

  return { resource, organizations, selected, select, retry, chosenId };
}
