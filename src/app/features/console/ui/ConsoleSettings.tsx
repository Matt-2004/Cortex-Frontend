/**
 * The six personal settings panels. Changes apply immediately to this browser
 * and never edit the user's account or organization.
 */
"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useConsoleDates } from "@/app/features/console/hooks/useConsoleDates";
import { useConsoleSection } from "@/app/features/console/hooks/useConsoleSection";
import Link from "next/link";
import { clsx } from "clsx";
import { Info, Keyboard, Monitor, Moon, Palette, Shield, Sun, UserRound } from "lucide-react";
import { version } from "../../../../../package.json";
import { Container } from "@/app/features/landing/ui/primitives";
import { consoleProfile, defaults, destinations, parseSettings, useConsoleSettings } from "../hooks/useConsoleSettings";
import { PageHeader, SignedIn, useConsoleUser } from "./ConsoleShell";
import {
  Avatar, CopyValue, Skeleton, buttonDanger, buttonGhost, buttonSecondary, inputLook, selectLook, textLink,
} from "./consoleUi";

const sections = [
  ["General", UserRound, "Local profile details and date formatting for this browser."],
  ["Appearance", Palette, "Theme, text scale, and interface density."],
  ["Console", Monitor, "Sidebar layout, startup navigation, and workspace utilities."],
  ["Keyboard shortcuts", Keyboard, "Customize quick navigation hotkeys across console pages."],
  ["Privacy & data", Shield, "Export, import, or reset preferences stored locally in this browser."],
  ["About Cortex", Info, "Version details and helpful links for your workspace."],
] as const;

const Row = ({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) => (
  <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4 text-sm">
    <div className="min-w-0 flex-[1_1_12rem] wrap-anywhere">
      <p className="text-[13px] leading-5 font-medium text-brand-ink">{title}</p>
      {hint && <p className="mt-0.5 text-xs leading-relaxed text-brand-ink-subtle">{hint}</p>}
    </div>
    <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">{children}</div>
  </div>
);

export const ConsoleSettings = () => (
  <SignedIn fallback={<Skeleton className="m-6 h-48 rounded-card" />}>
    <Preferences />
  </SignedIn>
);

function Preferences() {
  const user = useConsoleUser();
  const { dateTime } = useConsoleDates();
  const { settings, update, clearSettings, fileRequest, error } = useConsoleSettings();
  const profile = consoleProfile(user, settings);
  const [section, setSection] = useConsoleSection("/console/settings");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState("");

  // Ignore file reads that finish after a reset, another file or navigation.
  useEffect(() => () => { fileRequest.current++; }, [fileRequest]);

  function openSection(label: typeof section) {
    setSection(label);
    setMessage("");
    setStatus("");
  }

  function resetPreferences() {
    if (!window.confirm("Clear your saved preferences, local picture and last page in this browser?")) return;
    setMessage("");
    setStatus(clearSettings() ? "Local settings cleared. Defaults restored." : "");
  }

  function toggle(key: "compact" | "collapse" | "analytics" | "resume" | "shortcuts",
    title: string, hint?: string) {
    return (
      <Row title={title} hint={hint}>
        <input type="checkbox" aria-label={title} checked={settings[key]}
          className="size-4 accent-primary-700" onChange={(event) => update({ [key]: event.target.checked })} />
      </Row>
    );
  }

  function select(key: "size" | "locale" | "clock" | "modifier",
    title: string, choices: string[] | Record<string, string>, hint?: string) {
    const options = Array.isArray(choices) ? choices.map((item) => [item, item]) : Object.entries(choices);
    return (
      <Row title={title} hint={hint}>
        <div className="w-full min-w-[14rem] sm:w-56">
          <select aria-label={title} className={selectLook} value={settings[key]}
            onChange={(event) => update({ [key]: event.target.value })}>
            {options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
      </Row>
    );
  }

  async function readFile(file: File, photo: boolean) {
    const request = ++fileRequest.current;
    setStatus("");
    setMessage("");
    if (file.size > (photo ? 512000 : 750000)) {
      setMessage(photo ? "Choose a picture up to 500 KB." : "Choose a settings backup up to 750 KB.");
      return;
    }
    try {
      if (photo) {
        if (!/^image\/(png|jpeg|webp)$/.test(file.type)) throw new Error();
        const image = await createImageBitmap(file);
        image.close();
        if (request !== fileRequest.current) return;
        const reader = new FileReader();
        reader.onload = () => {
          if (request === fileRequest.current) update({ photo: String(reader.result) });
        };
        reader.onerror = () => {
          if (request === fileRequest.current) setMessage("Could not read this picture.");
        };
        reader.readAsDataURL(file);
      } else {
        const next = parseSettings((await file.text()).replace(/^\uFEFF/, ""));
        // Check the embedded picture locally before accepting the backup.
        if (next.photo) {
          const [header, data] = next.photo.split(",");
          const bytes = Uint8Array.from(atob(data), (ch) => ch.charCodeAt(0));
          const image = await createImageBitmap(new Blob([bytes], { type: header.slice(5, -7) }));
          image.close();
        }
        if (request !== fileRequest.current) return;
        if (!window.confirm("Replace this browser’s console settings with the backup?")) return;
        if (update(next, true)) setStatus("Settings imported and saved in this browser.");
      }
      setMessage("");
    } catch {
      if (request !== fileRequest.current) return;
      setMessage(photo ? "Choose a PNG, JPEG or WebP up to 500 KB." : "Choose a valid Cortex settings backup.");
    }
  }

  function upload(photo: boolean) {
    return (
      <label className={clsx(buttonSecondary, "relative cursor-pointer focus-within:outline-2")}>
        {photo ? "Choose picture" : "Import JSON"}
        <input type="file" className="sr-only" accept={photo ? "image/png,image/jpeg,image/webp" : ".json"}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void readFile(file, photo);
          }} />
      </label>
    );
  }

  function download() {
    setMessage("");
    setStatus("");
    try {
      const backup = new Blob([JSON.stringify(settings, null, 2)], { type: "application/json" });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(backup);
      link.download = "cortex-settings.json";
      document.body.append(link);
      try {
        link.click();
        setStatus("Download requested. Check your browser downloads for cortex-settings.json.");
      } finally {
        link.remove();
        setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      }
    } catch {
      setMessage("Could not start the download. Try exporting again.");
    }
  }

  const activeMeta = sections.find(([label]) => label === section);

  return (
    <>
      <PageHeader title="Settings" description="Personal preferences for this browser. Changes save automatically." />
      <Container className="grid items-start gap-8 pt-6 pb-12 md:grid-cols-[13rem_minmax(0,1fr)]">
        <nav aria-label="Settings" className="flex flex-wrap gap-1 md:flex-col">
          {sections.map(([label, Icon]) => (
            <button
              key={label}
              aria-current={section === label ? "page" : undefined}
              onClick={() => openSection(label)}
              className={clsx(
                "flex h-9 items-center gap-2.5 rounded-control px-3 text-[13px] transition-colors",
                section === label
                  ? "bg-brand-ink/[0.06] font-medium text-brand-ink"
                  : "text-brand-ink-muted hover:bg-brand-mist hover:text-brand-ink",
              )}
            >
              <Icon
                className={clsx(
                  "size-4",
                  section === label ? "text-brand-ink" : "text-brand-ink-faint",
                )}
                aria-hidden
              />
              {label}
            </button>
          ))}
        </nav>
        <section key={section} aria-labelledby="settings-section-heading" className="min-w-0 max-w-3xl">
          <div className="border-b border-brand-ink/10 pb-4">
            <h2 id="settings-section-heading" className="text-[15px] font-semibold tracking-[-0.015em] text-brand-ink">
              {section}
            </h2>
            {activeMeta && (
              <p className="mt-0.5 text-xs leading-relaxed text-brand-ink-muted">{activeMeta[2]}</p>
            )}
          </div>
          {status && (
            <p role="status" className="mt-4 rounded-control border border-status-success-border bg-status-success-bg px-3.5 py-2.5 text-[13px] text-status-success-text">
              {status}
            </p>
          )}
          {(error || message) && (
            <p role="alert" className="mt-4 rounded-control border border-status-error-border bg-status-error-bg px-3.5 py-2.5 text-[13px] text-status-error-text">
              {message || error}
            </p>
          )}
          <div className="divide-y divide-brand-ink/10">
            {section === "General" && <>
              <Row title="Profile picture" hint="Visible only to you in this browser. PNG, JPEG or WebP up to 500 KB.">
                <Avatar name={profile.name} src={profile.avatarUrl} />
                {upload(true)}
                {settings.photo && <button className={buttonGhost} onClick={() => {
                  fileRequest.current++;
                  setMessage("");
                  update({ photo: "" });
                }}>Remove</button>}
              </Row>
              <Row title="Display name" hint="Only you see this name. Leave blank to use your account name.">
                <div className="w-full min-w-[14rem] sm:w-56">
                  <input aria-label="Display name" className={inputLook} maxLength={60} placeholder={user.name || user.email}
                    value={settings.name} onChange={(event) => update({ name: event.target.value })} />
                </div>
              </Row>
              {select("locale", "Date and time language", {
                default: "Browser default", "en-US": "English (US)", "en-GB": "English (UK)",
                "th-TH": "Thai", "zh-CN": "Chinese (China)",
              }, "Example · " + dateTime("2026-11-25T15:30:00"))}
            </>}
            {section === "Appearance" && <>
              <Row title="Theme" hint="Applies to the console and landing page in this browser.">
                <button
                  type="button"
                  role="switch"
                  aria-label="Dark mode"
                  aria-checked={settings.theme === "Dark"}
                  onClick={() => update({ theme: settings.theme === "Dark" ? "Light" : "Dark" })}
                  className="inline-flex h-9 items-center gap-2 rounded-control text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-700"
                >
                  {settings.theme}
                  <span className={clsx(
                    "flex h-6 w-11 items-center rounded-full p-0.5",
                    settings.theme === "Dark" ? "bg-primary-700" : "bg-brand-ink-subtle",
                  )}>
                    <span className={clsx(
                      "grid size-5 place-items-center rounded-full bg-white text-brand-ink shadow-sm transition-transform",
                      settings.theme === "Dark" && "translate-x-5",
                    )}>
                      {settings.theme === "Dark" ? <Moon aria-hidden size={14} /> : <Sun aria-hidden size={14} />}
                    </span>
                  </span>
                </button>
              </Row>
              {select("size", "Text size", ["Small", "Default", "Large"])}
              {toggle("compact", "Compact spacing", "Reduce spacing between panels, fields and rows across the console.")}
            </>}
            {section === "Console" && <>
              {toggle("collapse", "Collapse desktop sidebar", "Show a compact icon-only sidebar on desktop.")}
              {toggle("analytics", "Show sample analytics on Overview", "Preview fictional conversations and topics. Your actual usage stays visible.")}
              {toggle("resume", "Resume last page", "Reopen your last console page instead of Overview. Direct links still open as usual.")}
              {select("clock", "Sidebar clock", ["Off", "12-hour", "24-hour"], "Shows the local time on your device.")}
            </>}
            {section === "Keyboard shortcuts" && <>
              {toggle("shortcuts", "Navigation shortcuts", "Use a letter or number outside text fields. Change the modifier if your system reserves a shortcut.")}
              {select("modifier", "Shortcut modifier", ["Alt + Shift", "Ctrl + Alt"])}
              {Object.values(destinations).map((label, index) => (
                <Row key={label} title={label}>
                  <span className="text-brand-ink-muted">{settings.modifier} +</span>
                  <select aria-label={label + " shortcut"} className={clsx(inputLook, "basis-20 max-w-20")}
                    disabled={!settings.shortcuts} value={settings.keys[index]} onChange={(event) => {
                      const keys = [...settings.keys];
                      keys[index] = event.target.value;
                      update({ keys });
                    }}>
                    {Array.from("1234567890abcdefghijklmnopqrstuvwxyz", (key) => (
                      <option key={key} value={key} disabled={settings.keys.includes(key) && settings.keys[index] !== key}>
                        {key.toUpperCase()}
                      </option>
                    ))}
                  </select>
                </Row>
              ))}
              <button className={clsx(buttonSecondary, "my-4")} onClick={() => update({ keys: defaults.keys, modifier: defaults.modifier, shortcuts: true })}>Reset shortcuts</button>
            </>}
            {section === "Privacy & data" && <>
              <Row title="Settings backup" hint="Includes your local name, picture and preferences. Keep the file private.">
                <button className={buttonSecondary} onClick={download}>Export JSON</button>{upload(false)}
              </Row>
              <Row title="Clear local settings" hint="Removes your preferences, local picture and last page from this browser.">
                <button className={buttonDanger} onClick={resetPreferences}>Clear settings</button>
              </Row>
            </>}
            {section === "About Cortex" && <>
              <Row title="Cortex Console" hint="Manage the documents, products and chat widget your website assistant uses.">
                <span className="text-brand-ink-muted">Version</span>
                <CopyValue value={version} label="console version" />
              </Row>
              <Row title="Getting started" hint="Check setup tasks and plan usage for your organization.">
                <Link className={textLink} href="/console">Open Overview</Link>
              </Row>
              <Row title="Website installation" hint="Find the widget embed code and installation steps.">
                <Link className={textLink} href="/console/integration">Open Integration</Link>
              </Row>
              <Row title="Personal settings" hint="Preferences are saved for your account in this browser.">
                <button type="button" className={textLink} onClick={() => openSection("Privacy & data")}>
                  Manage local settings
                </button>
              </Row>
            </>}
          </div>
        </section>
      </Container>
    </>
  );
}
