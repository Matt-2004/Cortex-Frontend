/**
 * Exercises console preferences across tabs, last-page navigation and shortcuts.
 * @jest-environment jsdom
 */
import { act, fireEvent, render, renderHook } from "@testing-library/react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { LandingTheme, ThemeToggle } from "../../landing/ui/LandingTheme";
import { themeKey } from "../../theme";
import { ConsoleControls } from "../ui/ConsoleControls";
import { consoleSections, useConsoleSection } from "../hooks/useConsoleSection";
import {
  defaults, destinations, parseSettings, PreferencesContext, useConsoleNavigation, usePreferences,
} from "../hooks/useConsoleSettings";

jest.mock("next/navigation", () => ({
  useRouter: jest.fn(),
  usePathname: jest.fn(),
  useSearchParams: jest.fn(() => new URLSearchParams(window.location.search)),
}));

const key = "cortex.preferences.v1.alice";
function openTab(id = "alice") {
  const tab = renderHook(() => usePreferences());
  act(() => tab.result.current.load(id));
  return tab;
}

function notifyTab() {
  act(() => {
    window.dispatchEvent(new StorageEvent("storage", { key, newValue: localStorage.getItem(key) }));
  });
}

beforeEach(() => {
  localStorage.clear();
  window.history.replaceState(null, "", "/console");
});

test("opening the landing page first respects an older dark console preference", () => {
  localStorage.setItem(key, JSON.stringify({ ...defaults, theme: "Dark" }));
  localStorage.setItem(key + ".last", "/console/chat");
  const page = render(<LandingTheme className="landing-theme"><ThemeToggle /></LandingTheme>);
  expect(page.container.firstChild).toHaveProperty("dataset.theme", "Dark");
  localStorage.setItem(themeKey, "Light");
  act(() => { window.dispatchEvent(new Event("pageshow")); });
  expect(page.container.firstChild).toHaveProperty("dataset.theme", "Light");
});

test("the landing toggle and console share a theme without sharing profile settings", () => {
  localStorage.setItem(key, JSON.stringify({ ...defaults, theme: "Dark", name: "Ada" }));
  const consoleTab = openTab();
  const page = render(<LandingTheme className="landing-theme"><ThemeToggle /></LandingTheme>);
  fireEvent.click(page.getByRole("button", { name: "Switch to light mode" }));
  const sync = () => window.dispatchEvent(new StorageEvent("storage", { key: themeKey, newValue: localStorage.getItem(themeKey) }));
  act(() => { sync(); });
  expect(consoleTab.result.current.settings).toMatchObject({ theme: "Light", name: "Ada" });
  act(() => consoleTab.result.current.update({ theme: "Dark" }));
  act(() => { sync(); });
  expect(page.container.firstChild).toHaveProperty("dataset.theme", "Dark");
  act(() => { consoleTab.result.current.clearSettings(); });
  act(() => { sync(); });
  expect(page.container.firstChild).toHaveProperty("dataset.theme", "Light");
});

test("old exports keep the profile and theme without retired appearance options", () => {
  const saved = { ...defaults, name: "Ada", theme: "Dark" };
  const old = { ...saved, accent: "Blue", size: "Large", glass: true, motion: false, compact: true };
  expect(parseSettings(JSON.stringify(old))).toEqual({ ...saved, size: "Large", compact: true });
  expect(parseSettings(JSON.stringify({ ...old, theme: "System" })).theme).toBe("Light");
});

test("preferences without display controls use standard sizing until edited", () => {
  localStorage.setItem(key, JSON.stringify({ ...defaults, size: undefined, compact: undefined }));
  const tab = openTab();
  expect(tab.result.current.settings).toEqual(defaults);
  act(() => tab.result.current.update({ size: "Small", compact: true }));
  expect(openTab().result.current.settings).toMatchObject({ size: "Small", compact: true });
});

test("edits merge even before the other tab receives the storage event", () => {
  const first = openTab();
  const second = openTab();
  const other = openTab("bob");
  act(() => first.result.current.update({ theme: "Dark", name: "Ada" }));
  act(() => second.result.current.update({ collapse: true }));
  notifyTab();
  expect(first.result.current.settings).toMatchObject({ name: "Ada", theme: "Dark", collapse: true });
  expect(second.result.current.settings).toEqual(first.result.current.settings);
  expect(other.result.current.settings).toEqual(defaults);
});

test("a reset invalidates pending files and stale edits cannot revive cleared data", () => {
  const first = openTab();
  act(() => first.result.current.update({ name: "Ada", photo: "data:image/png;base64,YQ==" }));
  const second = openTab();
  const request = second.result.current.fileRequest.current;
  act(() => first.result.current.clearSettings());
  notifyTab();
  expect(second.result.current.settings).toEqual(defaults);
  expect(second.result.current.fileRequest.current).not.toBe(request);
  act(() => first.result.current.update({ name: "New name" }));
  notifyTab();
  act(() => first.result.current.clearSettings());
  act(() => second.result.current.update({ resume: true }));
  expect(parseSettings(localStorage.getItem(key)!)).toEqual({ ...defaults, resume: true });
});

function withPreferences(resume: boolean) {
  return function Wrapper({ children }: { children: ReactNode }) {
    const value = usePreferences();
    return (
      <PreferencesContext.Provider value={{ ...value, settings: { ...defaults, resume } }}>
        {children}
      </PreferencesContext.Provider>
    );
  };
}

test("old startup choices are ignored and Overview stays open when resume is off", () => {
  const backup = { ...defaults, name: "Ada", start: "/console/chat" };
  expect(parseSettings(JSON.stringify(backup))).toEqual({ ...defaults, name: "Ada" });
  localStorage.setItem(key + ".last", "/console/widget");
  const go = jest.fn();
  renderHook(() => useConsoleNavigation("alice", "/console", null, go), { wrapper: withPreferences(false) });
  expect(go).not.toHaveBeenCalled();
});

const routes = [...Object.keys(destinations), "/console/organizations/a", "/console/organizations/a/members/b"];

test.each(routes)("remembers %s and restores it only on console entry", (path) => {
  const go = jest.fn();
  const wrapper = withPreferences(true);
  const page = renderHook(
    (url: string) => useConsoleNavigation("alice", url, null, go),
    { wrapper, initialProps: "/console/knowledge" },
  );
  page.rerender(path);
  expect(go).not.toHaveBeenCalled();
  expect(localStorage.getItem(key + ".last")).toBe(path);
  page.unmount();

  renderHook(() => useConsoleNavigation("alice", "/console", null, go), { wrapper });
  if (path === "/console") expect(go).not.toHaveBeenCalled();
  else expect(go).toHaveBeenCalledWith(path);
});

test.each(["members", "invitations", "settings", "billing"])("resumes organization %s", (tab) => {
  const go = jest.fn();
  const wrapper = withPreferences(true);
  localStorage.setItem(key + ".last", "/console/chat");
  const page = renderHook(() => useConsoleNavigation("alice", "/console/organizations/a", tab, go), { wrapper });
  expect(go).not.toHaveBeenCalled();
  page.unmount();
  renderHook(() => useConsoleNavigation("alice", "/console", null, go), { wrapper });
  expect(go).toHaveBeenCalledWith("/console/organizations/a?tab=" + tab);
});

const sections = Object.keys(consoleSections) as (keyof typeof consoleSections)[];
for (const path of sections) {
  test.each(Object.entries(consoleSections[path]))(path + " restores %s", (tab, label) => {
    window.history.replaceState(null, "", path + "?checkout=success");
    const view = renderHook(() => useConsoleSection(path));
    act(() => view.result.current[1](label as typeof view.result.current[0]));
    view.rerender();
    expect(view.result.current[0]).toEqual(label);
    const selected = new URLSearchParams(window.location.search).get("tab");
    const go = jest.fn();
    const wrapper = withPreferences(true);
    const page = renderHook(() => useConsoleNavigation("alice", path, selected, go), { wrapper });
    page.unmount();
    renderHook(() => useConsoleNavigation("alice", "/console", null, go), { wrapper });
    expect(go).toHaveBeenCalledWith(path + (selected ? "?tab=" + tab : ""));
    expect(go).toHaveBeenCalledTimes(1);
  });
}

test("alternative modifier works across all routes and leaves text fields alone", () => {
  const push = jest.fn();
  jest.mocked(useRouter).mockReturnValue({ push, replace: jest.fn() } as ReturnType<typeof useRouter>);
  const tab = openTab();
  act(() => tab.result.current.update({ modifier: "Ctrl + Alt" }));
  for (const path of routes) {
    jest.mocked(usePathname).mockReturnValue(path);
    const view = render(
      <PreferencesContext.Provider value={tab.result.current}>
        <ConsoleControls id="alice" onNavigate={jest.fn()} />
        <textarea />
      </PreferencesContext.Provider>,
    );
    const event = { code: "KeyS", key: "s", ctrlKey: true, altKey: true };
    push.mockClear();
    fireEvent.keyDown(view.getByRole("textbox"), event);
    expect(push).not.toHaveBeenCalled();
    fireEvent.keyDown(document.body, event);
    if (path === "/console/settings") expect(push).not.toHaveBeenCalled();
    else expect(push).toHaveBeenCalledWith("/console/settings");
    view.unmount();
  }
});
