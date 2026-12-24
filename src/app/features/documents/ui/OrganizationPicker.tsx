/** Keeps one organization switcher in the sidebar across console navigation. */
"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown, Search } from "lucide-react";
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
    const initial = panel?.querySelector<HTMLElement>("input") ??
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
  const matches = organizations.filter(org =>
    !searchable || org.name.toLowerCase().includes(query.trim().toLowerCase()),
  );

  function close() {
    setOpen(false);
    trigger.current?.focus();
  }

  function switchTo(id: string) {
    close();
    if (id === selected?.id || disabled || (warning && !window.confirm(warning))) return;
    if (pathname.startsWith("/console/organizations/")) {
      // Detail pages adopt the new organization once access is confirmed.
      router.push("/console/organizations/" + encodeURIComponent(id));
    } else {
      select(id);
    }
  }

  return (
    <div
      ref={root}
      className="console-org-picker relative mt-5 shrink-0 border-b border-brand-ink/10 pb-3"
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={event => {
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
        const options = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>("[aria-pressed]"));
        const index = options.indexOf(event.target as HTMLButtonElement);
        const next = event.key === "ArrowDown" ? index + 1 : index < 1 ? options.length - 1 : index - 1;
        options[next % options.length]?.focus();
      }}
    >
      <div className="mb-1 px-3 text-xs font-medium tracking-[0.06em] text-brand-ink-subtle uppercase">
        Working in
      </div>
      <button
        ref={trigger}
        type="button"
        disabled={disabled}
        aria-label={"Switch organization: " + selected.name}
        aria-expanded={visible}
        aria-controls={visible ? panelId : undefined}
        onClick={() => { setQuery(""); setOpen(!visible); }}
        className="flex h-9 w-full items-center gap-2 rounded-control bg-brand-mist px-3 text-sm hover:bg-brand-ink/10 focus-visible:outline-primary-700 disabled:opacity-60"
      >
        <span className="min-w-0 flex-1 truncate text-left font-medium">{selected.name}</span>
        <span className="text-xs text-brand-ink-muted">{roleLabel(selected.role)}</span>
        <ChevronDown aria-hidden className="size-4 text-brand-ink-muted transition-transform in-aria-expanded:rotate-180" />
      </button>
      {visible && (
        <div id={panelId} role="group" aria-label="Organizations"
          className="absolute inset-x-0 top-[calc(100%-0.5rem)] z-20 max-h-[min(18rem,50dvh)] overflow-y-auto rounded-box border border-brand-ink/15 bg-white p-1 shadow-float">
          {searchable && (
            <label className="flex items-center gap-2 border-b border-brand-ink/10 px-2 py-2">
              <Search aria-hidden className="size-4 text-brand-ink-subtle" />
              <input aria-label="Search organizations" placeholder="Search organizations"
                value={query} onChange={event => setQuery(event.target.value)}
                className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
            </label>
          )}
          {matches.map(org => (
            <button key={org.id} type="button" onClick={() => switchTo(org.id)}
              aria-pressed={selected.id === org.id}
              className="flex w-full items-center gap-2 rounded-control px-2 py-2 text-left text-sm hover:bg-brand-mist focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary-700 aria-pressed:bg-primary-50">
              <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-control bg-brand-ink/5 text-xs font-semibold">
                {org.name.slice(0, 1).toUpperCase()}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium" title={org.name}>{org.name}</span>
                <span className="block text-xs text-brand-ink-muted">{roleLabel(org.role)}</span>
              </span>
              {selected.id === org.id && <Check aria-hidden className="size-4 shrink-0 text-primary-700" />}
            </button>
          ))}
          {!matches.length && <p role="status" className="p-2 text-sm text-brand-ink-muted">No matches</p>}
        </div>
      )}
    </div>
  );
}
