/** Compact workspace switcher in the console sidebar. */
"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronsUpDown, Search } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useOrganizationGuard } from "@/app/features/console/ui/OrganizationChoice";
import { roleLabel } from "@/app/features/organizations/types/organization.types";
import { useOrganizationPicker } from "../hooks/useOrganizationPicker";

export function OrganizationPicker() {
  const { organizations, selected, select } = useOrganizationPicker();
  const { disabled, warning } = useOrganizationGuard();
  const pathname = usePathname();
  const router = useRouter();
  const panelId = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const visible = open && !disabled && organizations.length > 1;

  useEffect(() => {
    if (!visible) return;
    const panel = root.current;
    const initial =
      panel?.querySelector<HTMLElement>("input") ??
      panel?.querySelector<HTMLElement>('[aria-pressed="true"]');
    initial?.focus();
    function outside(event: PointerEvent) {
      if (!panel?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [visible]);

  if (!selected || organizations.length < 2) return null;
  const searchable = organizations.length > 5;
  const matches = organizations.filter(
    (org) =>
      !searchable ||
      org.name.toLowerCase().includes(query.trim().toLowerCase()),
  );

  function close() {
    setOpen(false);
    trigger.current?.focus();
  }

  function switchTo(id: string) {
    close();
    if (
      id === selected?.id ||
      disabled ||
      (warning && !window.confirm(warning))
    ) {
      return;
    }
    if (pathname.startsWith("/console/organizations/")) {
      router.push("/console/organizations/" + encodeURIComponent(id));
    } else {
      select(id);
    }
  }

  return (
    <div
      ref={root}
      className="console-org-picker relative mt-2.5 shrink-0 border-b border-brand-ink/10 pb-3"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && visible) {
          event.stopPropagation();
          close();
          return;
        }
        if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
        event.preventDefault();
        if (!visible) {
          setQuery("");
          setOpen(true);
          return;
        }
        const options = Array.from(
          event.currentTarget.querySelectorAll<HTMLButtonElement>(
            "[aria-pressed]",
          ),
        );
        const index = options.indexOf(event.target as HTMLButtonElement);
        const next =
          event.key === "ArrowDown"
            ? index + 1
            : index < 1
              ? options.length - 1
              : index - 1;
        options[next % options.length]?.focus();
      }}
    >
      <button
        ref={trigger}
        type="button"
        disabled={disabled}
        aria-label={"Switch organization: " + selected.name}
        aria-expanded={visible}
        aria-controls={visible ? panelId : undefined}
        onClick={() => {
          setQuery("");
          setOpen(!visible);
        }}
        className="flex h-9 w-full items-center gap-2 rounded-control border border-brand-ink/10 bg-white px-2 text-[13px] transition-colors hover:border-brand-ink/20 hover:bg-brand-mist focus-visible:outline-primary-700 disabled:opacity-60"
      >
        <span
          aria-hidden="true"
          className="grid size-5 shrink-0 place-items-center rounded-[4px] bg-brand-ink/[0.07] text-[10px] font-semibold text-brand-ink"
        >
          {selected.name.slice(0, 1).toUpperCase()}
        </span>
        <span className="min-w-0 flex-1 truncate text-left font-medium text-brand-ink">
          {selected.name}
        </span>
        <ChevronsUpDown
          aria-hidden="true"
          className="size-3.5 shrink-0 text-brand-ink-subtle"
        />
      </button>
      {visible && (
        <div
          id={panelId}
          role="group"
          aria-label="Organizations"
          className="console-surface absolute inset-x-0 top-[calc(100%-0.375rem)] z-20 max-h-[min(18rem,50dvh)] overflow-y-auto rounded-box border border-brand-ink/15 bg-white p-1 shadow-[0_12px_32px_-12px_rgba(15,23,42,0.22)]"
        >
          {searchable && (
            <label className="flex items-center gap-2 border-b border-brand-ink/10 px-2 py-1.5">
              <Search
                aria-hidden="true"
                className="size-3.5 text-brand-ink-subtle"
              />
              <input
                aria-label="Search organizations"
                placeholder="Filter workspaces…"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                className="min-w-0 flex-1 bg-transparent text-xs outline-none"
              />
            </label>
          )}
          {matches.map((org) => (
            <button
              key={org.id}
              type="button"
              onClick={() => switchTo(org.id)}
              aria-pressed={selected.id === org.id}
              className="flex w-full items-center gap-2 rounded-control px-2 py-1.5 text-left text-[13px] transition-colors hover:bg-brand-mist focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary-700 aria-pressed:bg-brand-ink/[0.05]"
            >
              <span
                aria-hidden="true"
                className="grid size-6 shrink-0 place-items-center rounded-[4px] bg-brand-ink/[0.06] text-[11px] font-semibold text-brand-ink"
              >
                {org.name.slice(0, 1).toUpperCase()}
              </span>
              <span className="min-w-0 flex-1">
                <span
                  className="block truncate font-medium text-brand-ink"
                  title={org.name}
                >
                  {org.name}
                </span>
                <span className="block text-[11px] text-brand-ink-subtle">
                  {roleLabel(org.role)}
                </span>
              </span>
              {selected.id === org.id && (
                <Check
                  aria-hidden="true"
                  className="size-3.5 shrink-0 text-primary-700"
                />
              )}
            </button>
          ))}
          {!matches.length && (
            <p role="status" className="p-2 text-xs text-brand-ink-muted">
              No matching workspaces
            </p>
          )}
        </div>
      )}
    </div>
  );
}
