/**
 * Shares the selected organization across console pages.
 */
"use client";

import {
  createContext, useCallback, useContext, useLayoutEffect, useMemo, useState,
  type ReactNode,
} from "react";

import { useResource, type Resource } from "../hooks/useResource";
import { organizationsApi } from "../../organizations/api/organizationsApi";
import { canManage, type Organization } from "../../organizations/types/organization.types";

/**
 * The signed-in user's standing across all their organizations. It never
 * hides the Organizations tab: a plain member still belongs to theirs.
 * - "manager": owner or admin somewhere.
 * - "none": in no organization yet.
 * - "member-only": only ever a plain member.
 * - "unknown": still loading.
 */
export type OrganizationAccess = "unknown" | "manager" | "none" | "member-only";

const OrganizationAccessContext = createContext<{
  access: OrganizationAccess;
  /** Reads the roles again; resolves once the backend has answered. */
  refresh: () => Promise<void>;
}>({ access: "unknown", refresh: async () => {} });

export const useOrganizationAccess = () =>
  useContext(OrganizationAccessContext);

export const canSeeOrganizations = (access: OrganizationAccess) =>
  access === "manager" || access === "none";

type Choice = {
  resource: Resource<Organization[]>;
  retry: () => void;
  chosenId: string | null;
  select: (id: string) => void;
};

const OrganizationChoice = createContext<Choice | null>(null);

type Guard = { disabled: boolean; warning?: string };
const GuardContext = createContext<Guard>({ disabled: false });
const SetGuard = createContext<((guard: Guard) => void) | null>(null);
export const useOrganizationGuard = () => useContext(GuardContext);

/** Only the visible editor can block a switch or ask to discard edits. */
export function useGuardOrganizationSwitch(disabled: boolean, warning?: string) {
  const setGuard = useContext(SetGuard);
  useLayoutEffect(() => {
    if (!setGuard) return;
    setGuard({ disabled, warning });
    return () => setGuard({ disabled: false });
  }, [disabled, warning, setGuard]);
}

// The console layout survives navigation, including pages hidden by Next Activity.
export function OrganizationChoiceProvider({
  userId, children,
}: {
  userId?: string;
  children: ReactNode;
}) {
  const [guard, setGuard] = useState<Guard>({ disabled: false });
  const list = useCallback((signal: AbortSignal) => userId ? organizationsApi.list(signal) : Promise.resolve([]), [userId]);
  const { resource, retry, reload } = useResource(list, {
    cacheKey: userId ? `user:${userId}:organizations` : undefined,
    ttlMs: 120_000,
  });
  const refresh = useCallback(async () => { await reload(); }, [reload]);
  const access: OrganizationAccess = resource.status === "loading" ? "unknown"
    : resource.status === "error" ? "manager"
    : !resource.data.length ? "none"
    : resource.data.some(org => canManage(org.role)) ? "manager" : "member-only";
  const key = `cortex.documentsOrganization.${userId}`;
  const [chosenId, setChosenId] = useState<string | null>(() => {
    try {
      return userId ? window.localStorage.getItem(key) : null;
    } catch {
      return null;
    }
  });

  const select = useCallback((id: string) => {
    setChosenId(id);
    try {
      window.localStorage.setItem(key, id);
    } catch {
      // The choice still applies across pages for this session.
    }
  }, [key]);

  const value = useMemo(() => ({ chosenId, select, resource, retry }), [chosenId, select, resource, retry]);
  return (
    <OrganizationAccessContext.Provider value={{ access, refresh }}>
      <OrganizationChoice.Provider value={value}>
        <SetGuard.Provider value={setGuard}>
          <GuardContext.Provider value={guard}>{children}</GuardContext.Provider>
        </SetGuard.Provider>
      </OrganizationChoice.Provider>
    </OrganizationAccessContext.Provider>
  );
}

export function useOrganizationChoice() {
  const choice = useContext(OrganizationChoice);
  if (!choice) throw new Error("Organization selection requires a signed-in console");
  return choice;
}

// Match the sidebar to the verified detail page before the browser paints it.
export function useOpenedOrganization(id: string | undefined) {
  const { select } = useOrganizationChoice();
  useLayoutEffect(() => {
    if (id) select(id);
  }, [id, select]);
}
