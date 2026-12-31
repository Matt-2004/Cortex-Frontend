/**
 * Checks the session and shares the collapsible sidebar, page header, and
 * local preferences across all signed-in console pages.
 */
"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  Suspense,
  type ReactNode,
} from "react";
import { OrganizationChoiceProvider } from "./OrganizationChoice";
import { flushSync } from "react-dom";
import { CortexMark } from "@/app/shared/ui/CortexMark";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { clsx } from "clsx";
import {
  BookOpen,
  Building2,
  Code2,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  SlidersHorizontal,
  X,
  type LucideIcon,
} from "lucide-react";
import { authApi } from "@/app/features/auth/api/authApi";
import { OrganizationPicker } from "@/app/features/documents/ui/OrganizationPicker";
import type { User } from "@/app/features/auth/types/auth-api.types";
import { Container } from "@/app/features/landing/ui/primitives";
import { useToast } from "@/app/features/toast/hooks/useToast";
import {
  SIGN_IN_PATH,
  sessionEndedSignInPath,
  useApiErrorHandler,
} from "@/app/shared/hooks/useApiErrorHandler";
import { redirectToLoginOnUnauthorized } from "@/app/shared/utils/API/sessionRedirect";
import { isAbortError, toApiError } from "@/app/shared/utils/errors/apiError";
import { clearConsoleCache } from "../cache/consoleCache";
import { Avatar, ErrorState, Skeleton, Spinner, mutedText } from "./consoleUi";

import {
  consoleProfile,
  destinations,
  PreferencesContext,
  useConsoleSettings,
  usePreferences,
} from "../hooks/useConsoleSettings";
import { ConsoleControls, ConsoleClock } from "./ConsoleControls";

const ConsoleUserContext = createContext<User | null>(null);

export {
  useOrganizationAccess,
  canSeeOrganizations,
  type OrganizationAccess,
} from "./OrganizationChoice";

/* Earlier versions saved this in the browser. Clear any leftover at logout. */
const ACCESS_KEY = "cortex.organizationAccess";

const forgetAccess = () => {
  try {
    window.localStorage.removeItem(ACCESS_KEY);
  } catch {
    // Storage blocked: nothing was remembered.
  }
};

/** The signed-in user. Only available inside <SignedIn>. */
export function useConsoleUser(): User {
  const user = useContext(ConsoleUserContext);
  if (!user) throw new Error("useConsoleUser must be used inside <SignedIn>");
  return user;
}

/**
 * Renders a screen once the signed-in user is known, and `fallback` (its
 * skeleton) until then. Each screen wraps itself in this, so nothing in it
 * asks the API for data before the session check has finished.
 */
export const SignedIn = ({
  fallback,
  children,
}: {
  fallback: ReactNode;
  children: ReactNode;
}) => (useContext(ConsoleUserContext) ? children : fallback);

type Session =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; user: User };

type NavItem = { href: string; label: string; icon: LucideIcon };

const NAV: { heading: string; items: NavItem[] }[] = [
  {
    heading: "Workspace",
    items: [
      { href: "/console", label: "Overview", icon: LayoutDashboard },
      { href: "/console/knowledge", label: "Knowledge base", icon: BookOpen },
      { href: "/console/catalog", label: "Product catalog", icon: Package },
      { href: "/console/chat", label: "AI Playground", icon: MessageSquare },
    ],
  },
  {
    heading: "Configuration",
    items: [
      { href: "/console/widget", label: "Widget", icon: SlidersHorizontal },
      { href: "/console/integration", label: "Integration", icon: Code2 },
      {
        href: "/console/organizations",
        label: "Organizations",
        icon: Building2,
      },
    ],
  },
];

const isActive = (pathname: string, href: string) =>
  href === "/console"
    ? pathname === "/console"
    : pathname === href || pathname.startsWith(`${href}/`);

const ConsoleBrand = () => (
  <Link
    href="/console"
    aria-label="Cortex console"
    className="inline-flex min-w-0 shrink-0 items-center gap-2 rounded-control py-0.5"
  >
    <CortexMark size={26} />
    <span className="text-[17px] font-semibold tracking-[-0.02em]">Cortex</span>
    <span className="rounded-badge bg-brand-wash px-1.5 py-0.5 font-receipt text-[10px] tracking-[0.1em] text-primary-800 uppercase">
      Console
    </span>
  </Link>
);

/**
 * The current path is request data, so with Cache Components the highlighted
 * nav streams in behind Suspense; the fallback is the same list, unhighlighted.
 */
const SidebarNav = ({ onNavigate }: { onNavigate?: () => void }) => (
  <Suspense fallback={<NavList pathname="" onNavigate={onNavigate} />}>
    <CurrentNav onNavigate={onNavigate} />
  </Suspense>
);

const CurrentNav = ({ onNavigate }: { onNavigate?: () => void }) => (
  <NavList pathname={usePathname()} onNavigate={onNavigate} />
);

const shortcutPaths = Object.keys(destinations);

function useShortcut(href: string) {
  const { settings } = useConsoleSettings();
  const key = settings.keys[shortcutPaths.indexOf(href)];
  return settings.shortcuts && key
    ? settings.modifier.replaceAll(" ", "") + "+" + key.toUpperCase()
    : null;
}

function AccountSettings({ onNavigate }: { onNavigate: () => void }) {
  const href = "/console/settings";
  const active = usePathname() === href;
  const shortcut = useShortcut(href);
  return (
    <Link
      href={href}
      onClick={onNavigate}
      aria-label="Settings"
      aria-current={active ? "page" : undefined}
      title={shortcut ? `Settings (${shortcut})` : "Settings"}
      className={clsx(
        "inline-flex size-8 shrink-0 items-center justify-center rounded-control transition-colors duration-150",
        active
          ? "bg-brand-ink/[0.08] text-brand-ink"
          : "text-brand-ink-muted hover:bg-brand-ink/[0.05] hover:text-brand-ink",
      )}
    >
      <Settings aria-hidden="true" className="size-4" />
    </Link>
  );
}

function ShortcutHint({ href }: { href: string }) {
  const shortcut = useShortcut(href);
  if (!shortcut) return null;

  return (
    <kbd className="ml-auto hidden shrink-0 rounded-badge border border-brand-ink/12 bg-white px-1 py-0.5 font-receipt text-[10px] leading-none text-brand-ink-subtle group-hover/nav:inline group-focus-visible/nav:inline">
      {shortcut}
    </kbd>
  );
}

const NavList = ({
  pathname,
  onNavigate,
}: {
  pathname: string;
  onNavigate?: () => void;
}) => (
  <nav aria-label="Console" className="mt-4 mb-2 flex flex-1 flex-col gap-5">
    {NAV.map(({ heading, items }) => (
      <div key={heading}>
        <h2 className="mb-1 px-2 text-[10.5px] font-medium tracking-[0.05em] text-brand-ink-faint uppercase">
          {heading}
        </h2>
        <ul className="flex flex-col gap-0.5">
          {items.map(({ href, label, icon: Icon }) => {
            const active = isActive(pathname, href);
            return (
              <li key={href}>
                <Link
                  aria-label={label}
                  title={label}
                  href={href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={clsx(
                    "group/nav flex h-8 items-center gap-2.5 rounded-control px-2 text-[13px] transition-colors duration-150",
                    active
                      ? "bg-brand-ink/[0.065] font-medium text-brand-ink"
                      : "text-brand-ink-muted hover:bg-brand-ink/[0.035] hover:text-brand-ink",
                  )}
                >
                  <Icon
                    aria-hidden="true"
                    className={clsx(
                      "h-4 w-4 shrink-0 transition-colors",
                      active
                        ? "text-brand-ink"
                        : "text-brand-ink-faint group-hover/nav:text-brand-ink-muted",
                    )}
                  />
                  <span className="truncate">{label}</span>
                  <ShortcutHint href={href} />
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    ))}
  </nav>
);

/**
 * Frame around every console screen: a collapsible left sidebar (drawer below lg)
 * and session guard. Each page renders its SignedIn fallback while `/api/auth/me`
 * confirms the session.
 */
export const ConsoleShell = ({ children }: { children: ReactNode }) => {
  const router = useRouter();
  const { addToastMessage } = useToast();
  const handleApiError = useApiErrorHandler();
  const [session, setSession] = useState<Session>({ status: "loading" });
  const [signingOut, setSigningOut] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  const preferences = usePreferences();
  const { settings, load, update } = preferences;
  const sessionCheck = useRef<AbortController | null>(null);

  const loadUser = useCallback(
    async (signal?: AbortSignal) => {
      try {
        const user = await authApi.me(signal);
        if (signal?.aborted) return;
        load(user.id);
        setSession({ status: "ready", user });
      } catch (error) {
        if (signal?.aborted || isAbortError(error)) return;
        const apiError = toApiError(error);
        if (apiError.status === 401 || apiError.sessionExpired) {
          if (!redirectToLoginOnUnauthorized()) {
            addToastMessage("info", "Sign in to open the console.");
            router.replace(sessionEndedSignInPath());
          }
          return;
        }
        setSession({ status: "error", message: apiError.message });
      }
    },
    [addToastMessage, router, load],
  );

  const checkSession = useCallback(() => {
    sessionCheck.current?.abort();
    const controller = new AbortController();
    sessionCheck.current = controller;
    void loadUser(controller.signal);
  }, [loadUser]);

  useEffect(() => {
    checkSession();

    const onPageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      setSigningOut(false);
      setMenuOpen(false);
      setSession({ status: "loading" });
      checkSession();
    };
    window.addEventListener("pageshow", onPageShow);
    return () => {
      window.removeEventListener("pageshow", onPageShow);
      sessionCheck.current?.abort();
    };
  }, [checkSession]);

  const signOut = async () => {
    setSigningOut(true);
    try {
      await authApi.logout();
    } catch (error) {
      handleApiError(error);
      setSigningOut(false);
      return;
    }
    sessionCheck.current?.abort();
    clearConsoleCache();
    forgetAccess();
    flushSync(() => setSession({ status: "loading" }));
    window.location.replace(SIGN_IN_PATH);
  };

  const user = session.status === "ready" ? session.user : null;
  const profile = user && consoleProfile(user, settings);

  const account = (
    <div className="console-account flex items-center gap-1.5 border-t border-brand-ink/10 pt-3">
      {user && profile ? (
        <>
          <Avatar
            name={profile.name}
            src={profile.avatarUrl}
            className="h-7 w-7 text-[10px]"
          />
          <div className="min-w-0 flex-1">
            <p
              title={profile.name}
              className="truncate text-[13px] leading-tight font-medium text-brand-ink"
            >
              {profile.name}
            </p>
            <p className={clsx("truncate text-[11px]", mutedText)}>
              {user.email}
            </p>
          </div>
          <Suspense fallback={<span className="size-8 shrink-0" />}>
            <AccountSettings onNavigate={closeMenu} />
          </Suspense>
          <button
            type="button"
            onClick={signOut}
            disabled={signingOut}
            aria-label="Sign out"
            title="Sign out"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-control text-brand-ink-muted transition-colors duration-150 hover:bg-brand-ink/[0.05] hover:text-brand-ink disabled:pointer-events-none disabled:opacity-50"
          >
            {signingOut ? (
              <Spinner />
            ) : (
              <LogOut aria-hidden="true" className="h-4 w-4" />
            )}
          </button>
        </>
      ) : (
        <>
          <Skeleton className="h-7 w-7 rounded-full" />
          <div className="flex-1">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="mt-1 h-2.5 w-28" />
          </div>
        </>
      )}
    </div>
  );

  const sidebar = (isDesktop: boolean, onNavigate?: () => void) => (
    <div className="console-sidebar-inner flex h-full flex-col px-3 py-3.5">
      <div className="console-sidebar-top flex h-9 items-center justify-between gap-2 px-1.5">
        <ConsoleBrand />
        {isDesktop && user && (
          <button
            type="button"
            onClick={() => update({ collapse: !settings.collapse })}
            aria-label={
              settings.collapse ? "Expand sidebar" : "Collapse sidebar"
            }
            title={settings.collapse ? "Expand sidebar" : "Collapse sidebar"}
            className="console-collapse-btn inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-control text-brand-ink-subtle transition-colors hover:bg-brand-ink/[0.05] hover:text-brand-ink"
          >
            {settings.collapse ? (
              <PanelLeftOpen aria-hidden="true" className="h-4 w-4" />
            ) : (
              <PanelLeftClose aria-hidden="true" className="h-4 w-4" />
            )}
          </button>
        )}
      </div>
      {user && (
        <Suspense fallback={null}>
          <OrganizationPicker />
        </Suspense>
      )}
      <SidebarNav onNavigate={onNavigate} />
      {user && <ConsoleClock />}
      {account}
    </div>
  );

  return (
    <OrganizationChoiceProvider key={user?.id} userId={user?.id}>
      <PreferencesContext.Provider value={preferences}>
        {user && (
          <Suspense fallback={null}>
            <ConsoleControls
              key={user.id}
              id={user.id}
              onNavigate={closeMenu}
            />
          </Suspense>
        )}
        <div
          data-theme={settings.theme}
          data-size={settings.size}
          data-compact={settings.compact}
          data-collapse={settings.collapse}
          className="cortex-theme console-theme console-canvas flex h-dvh flex-col text-brand-ink lg:flex-row"
        >
          <a
            href="#console-main"
            className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-[60] focus:rounded-control focus:bg-primary-700 focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
          >
            Skip to content
          </a>

          {/* Desktop sidebar */}
          <aside className="console-sidebar console-sidebar-surface hidden w-60 shrink-0 overflow-y-auto border-r border-brand-ink/10 lg:block">
            {sidebar(true)}
          </aside>

          {/* Tablet / mobile header bar */}
          <header className="console-sidebar-surface flex h-13 shrink-0 items-center justify-between border-b border-brand-ink/10 px-4 lg:hidden">
            <ConsoleBrand />
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-expanded={menuOpen}
              aria-controls="console-drawer"
              className="inline-flex h-8 items-center gap-1.5 rounded-control border border-brand-ink/15 bg-white px-2.5 text-xs font-medium text-brand-ink transition-colors hover:bg-brand-mist"
            >
              <Menu aria-hidden="true" className="h-3.5 w-3.5" />
              Menu
            </button>
          </header>

          {menuOpen && (
            <div
              className="fixed inset-0 z-50 lg:hidden"
              onKeyDown={(event) => {
                if (event.key === "Escape") setMenuOpen(false);
              }}
            >
              <button
                type="button"
                aria-label="Close menu"
                tabIndex={-1}
                onClick={() => setMenuOpen(false)}
                className="absolute inset-0 bg-black/35"
              />
              <aside
                id="console-drawer"
                aria-label="Console menu"
                className="console-sidebar-surface absolute inset-y-0 left-0 w-[min(17rem,85vw)] overflow-y-auto border-r border-brand-ink/10 shadow-[12px_0_32px_-12px_rgba(15,23,42,0.3)]"
              >
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  aria-label="Close menu"
                  autoFocus
                  className="absolute top-3.5 right-3 inline-flex h-8 w-8 items-center justify-center rounded-control text-brand-ink-muted hover:bg-brand-ink/[0.05] hover:text-brand-ink"
                >
                  <X aria-hidden="true" className="h-4 w-4" />
                </button>
                {sidebar(false, closeMenu)}
              </aside>
            </div>
          )}

          <main
            id="console-main"
            aria-busy={session.status === "loading"}
            className="console-canvas relative flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto [scrollbar-gutter:stable]"
          >
            {session.status !== "error" && (
              <ConsoleUserContext.Provider value={user}>
                {children}
              </ConsoleUserContext.Provider>
            )}

            {session.status === "error" && (
              <Container className="py-12">
                <ErrorState
                  title="The console could not load"
                  message={session.message}
                  onRetry={() => {
                    setSession({ status: "loading" });
                    checkSession();
                  }}
                />
              </Container>
            )}
          </main>
        </div>
      </PreferencesContext.Provider>
    </OrganizationChoiceProvider>
  );
};

/**
 * Consistent top header bar for every console screen: breadcrumb trail,
 * crisp sans-serif title, concise supporting context, right-aligned contextual
 * actions, and optional bottom-flush navigation tabs.
 */
export const PageHeader = ({
  breadcrumb,
  title,
  description,
  media,
  actions,
  children,
  overlap,
  containerClassName,
}: {
  /** Extra room at the bottom for a panel that rises into the band. */
  overlap?: boolean;
  breadcrumb?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  media?: ReactNode;
  actions?: ReactNode;
  /** Sits flush with the header's bottom hairline border (tabs). */
  children?: ReactNode;
  containerClassName?: string;
}) => (
  <header className="console-surface border-b border-brand-ink/10 bg-white">
    <Container
      className={clsx(
        "pt-5 sm:pt-6",
        children ? "" : overlap ? "pb-14 sm:pb-16" : "pb-4 sm:pb-5",
        containerClassName,
      )}
    >
      {breadcrumb && <div className="mb-2">{breadcrumb}</div>}
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="flex min-w-0 items-center gap-3">
          {media}
          <div className="min-w-0">
            <h1 className="text-2xl leading-tight font-semibold tracking-[-0.025em] text-brand-ink break-words sm:text-[26px]">
              {title}
            </h1>
            {description && (
              <div
                className={clsx(
                  "mt-1.5 max-w-2xl text-[13.5px] leading-relaxed text-pretty",
                  mutedText,
                )}
              >
                {description}
              </div>
            )}
          </div>
        </div>
        {actions && (
          <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2 empty:hidden">
            {actions}
          </div>
        )}
      </div>
      {children && <div className="mt-4">{children}</div>}
    </Container>
  </header>
);
