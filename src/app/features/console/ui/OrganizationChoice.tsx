"use client";

import {
  createContext, useCallback, useContext, useEffect, useMemo, useState,
  type ReactNode,
} from "react";

type Choice = {
  chosenId: string | null;
  select: (id: string) => void;
};

const OrganizationChoice = createContext<Choice | null>(null);

// The console layout survives navigation, including pages hidden by Next Activity.
export function OrganizationChoiceProvider({
  userId, children,
}: {
  userId: string;
  children: ReactNode;
}) {
  const key = `cortex.documentsOrganization.${userId}`;
  const [chosenId, setChosenId] = useState<string | null>(() => {
    try {
      return window.localStorage.getItem(key);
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

  const value = useMemo(() => ({ chosenId, select }), [chosenId, select]);
  return (
    <OrganizationChoice.Provider value={value}>
      {children}
    </OrganizationChoice.Provider>
  );
}

export function useOrganizationChoice() {
  const choice = useContext(OrganizationChoice);
  if (!choice) throw new Error("Organization selection requires a signed-in console");
  return choice;
}

// Only adopt a detail route after the API has confirmed access.
export function useOpenedOrganization(id: string | undefined) {
  const { select } = useOrganizationChoice();
  useEffect(() => {
    if (id) select(id);
  }, [id, select]);
}
