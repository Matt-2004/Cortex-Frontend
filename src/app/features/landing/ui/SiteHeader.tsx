/**
 * The landing page's top bar: the logo, theme switch, Log in and Start free.
 */
import { ThemeToggle } from "./LandingTheme";
import Link from "next/link";
import { Brand, Container, primaryButtonLook } from "./primitives";

export const SiteHeader = () => (
  <header className="sticky top-0 z-50 border-b border-brand-ink/10 bg-white">
    <Container className="flex h-16 max-sm:px-2 items-center justify-between gap-1 sm:gap-4">
      <Brand />
      <div className="flex items-center gap-1 whitespace-nowrap text-sm sm:gap-3 text-brand-ink md:gap-6">
        <ThemeToggle />
        {/* No prefetch: the click must reach the proxy, which sends people
            who are already signed in on to the console. */}
        <Link
          href="/auth/login"
          prefetch={false}
          className="inline-flex h-9 items-center rounded-control border border-brand-ink/15 px-2 sm:px-4 font-medium text-brand-ink transition-colors duration-150 hover:border-brand-ink/30 hover:bg-brand-wash"
        >
          Log in
        </Link>
        <Link href="/auth/register" className={`${primaryButtonLook} h-9 px-2 sm:px-4`}>
          Start free
        </Link>
      </div>
    </Container>
  </header>
);
