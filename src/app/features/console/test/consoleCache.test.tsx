/**
 * Verifies consoleCache + useResource under React StrictMode double-effect
 * execution so cached screens never stall at the loading state and reuse fresh
 * responses across tab/page switches.
 * @jest-environment jsdom
 */
import { StrictMode, useCallback } from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import {
  clearConsoleCache,
  setConsoleCacheEnabledForTest,
} from "../cache/consoleCache";
import { useResource } from "../hooks/useResource";

jest.mock("@/app/shared/hooks/useApiErrorHandler", () => ({
  useApiErrorHandler: () => jest.fn(),
}));

beforeEach(() => {
  clearConsoleCache();
  setConsoleCacheEnabledForTest(true);
});

afterEach(() => {
  clearConsoleCache();
  setConsoleCacheEnabledForTest(null);
});

function DemoScreen({
  cacheKey,
  fetcher,
}: {
  cacheKey: string;
  fetcher: (signal: AbortSignal) => Promise<string>;
}) {
  const load = useCallback((signal: AbortSignal) => fetcher(signal), [fetcher]);
  const { resource, reload } = useResource(load, { cacheKey });

  if (resource.status === "loading") return <p>Loading…</p>;
  if (resource.status === "error") return <p>Error: {resource.error.message}</p>;
  return (
    <div>
      <p>Ready: {resource.data}</p>
      <button type="button" onClick={() => void reload()}>
        Refresh
      </button>
    </div>
  );
}

test("resolves cleanly under React StrictMode without sticking at loading and reuses cache on remount", async () => {
  let calls = 0;
  const fetcher = jest.fn((signal: AbortSignal) => {
    calls += 1;
    const n = calls;
    return new Promise<string>((resolve, reject) => {
      const timer = setTimeout(() => {
        if (signal.aborted) {
          reject(new DOMException("Aborted", "AbortError"));
        } else {
          resolve(`payload-${n}`);
        }
      }, 20);
      signal.addEventListener("abort", () => {
        clearTimeout(timer);
        reject(new DOMException("Aborted", "AbortError"));
      });
    });
  });

  // 1. Mount under StrictMode (triggers mount -> cleanup -> remount immediately)
  const first = render(
    <StrictMode>
      <DemoScreen cacheKey="org:1:documents" fetcher={fetcher} />
    </StrictMode>,
  );

  expect(screen.getByText("Loading…")).toBeTruthy();

  await waitFor(() => {
    expect(screen.getByText("Ready: payload-1")).toBeTruthy();
  });
  expect(fetcher).toHaveBeenCalledTimes(1);

  first.unmount();

  // 2. Remount under StrictMode -> renders cached data immediately with 0 new requests
  const second = render(
    <StrictMode>
      <DemoScreen cacheKey="org:1:documents" fetcher={fetcher} />
    </StrictMode>,
  );

  expect(screen.getByText("Ready: payload-1")).toBeTruthy();
  expect(screen.queryByText("Loading…")).toBeNull();
  expect(fetcher).toHaveBeenCalledTimes(1);

  // 3. Explicit Refresh forces a fresh backend call and updates the screen
  await act(async () => {
    screen.getByRole("button", { name: "Refresh" }).click();
  });
  await waitFor(() => {
    expect(screen.getByText("Ready: payload-2")).toBeTruthy();
  });
  expect(fetcher).toHaveBeenCalledTimes(2);

  second.unmount();
});
