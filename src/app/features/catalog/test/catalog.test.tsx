/** @jest-environment jsdom */
import "@testing-library/jest-dom";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { useOrganizationPicker } from "@/app/features/documents/hooks/useOrganizationPicker";
import { catalogApi } from "../api/catalogApi";
import type { Integration, Product, SyncRun } from "../types/catalog.types";
import { draftFrom, settingsRequest } from "../utils/settings";
import { CatalogPage } from "../ui/CatalogPage";

jest.mock("../api/catalogApi");
jest.mock("@/app/features/documents/hooks/useOrganizationPicker");
jest.mock("@/app/features/console/ui/ConsoleShell", () => ({
  SignedIn: ({ children }: { children: ReactNode }) => children,
  PageHeader: ({ children, actions }: { children: ReactNode; actions: ReactNode }) => (
    <header>
      {actions}
      {children}
    </header>
  ),
}));
jest.mock("@/app/shared/hooks/useApiErrorHandler", () => {
  const handler = jest.fn();
  return { useApiErrorHandler: () => handler };
});
jest.mock("@/app/features/toast/hooks/useToast", () => ({
  useToast: () => ({ addToastMessage: jest.fn() }),
}));

const org = { id: "org", name: "Shoes", role: 1, createdAt: "", logoUrl: null, slug: "shoes" };
const store: Integration = {
  ...settingsRequest(draftFrom(), ""),
  id: "store",
  organizationId: org.id,
  name: "Store",
  baseUrl: "https://shop.example",
  authentication: { type: "ApiKey", hasCredentials: true, headerName: "X-API-Key" },
  capabilities: { liveSearch: true, liveVerification: true },
  queryParameters: { search: "q", category: "category" },
  productDetailPath: "/products/{id}",
  createdAt: "",
  updatedAt: "",
  lastSuccessfulSyncAt: null,
  nextSyncAt: null,
};
const product: Product = {
  name: "Shoes",
  id: "product-1",
  externalId: "shoe-slug",
  price: 120,
  currency: "USD",
  freshness: "synced",
  stockQuantity: 8,
  isAvailable: true,
  attributes: {},
  brand: null,
  category: null,
  productUrl: "https://shop.example/product",
  imageUrl: null,
  lastSyncedAt: "2026-12-22T12:00:00Z",
  verifiedAt: null,
  description: "<b>Text</b>",
  variants: [
    {
      id: "variant-1",
      externalId: "red-42",
      sku: "SKU-42",
      price: 110,
      currency: "USD",
      isAvailable: null,
      stockQuantity: null,
      attributes: { size: "42" },
    },
  ],
};
const live: Product = {
  ...product,
  price: 95,
  stockQuantity: 3,
  freshness: "live",
  verifiedAt: "2026-12-23T12:00:00Z",
};
const api = jest.mocked(catalogApi);
const button = (name: string) => screen.getByRole("button", { name });
function membership(role: number) {
  const selected = { ...org, role };
  jest.mocked(useOrganizationPicker).mockReturnValue({
    organizations: [selected],
    selected,
    select: jest.fn(),
    retry: jest.fn(),
    resource: { status: "ready", data: [selected] },
  });
}

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  HTMLElement.prototype.scrollIntoView = jest.fn();
});
beforeEach(() => {
  membership(1);
  api.integration.mockResolvedValue(store);
  api.status.mockResolvedValue({
    isEnabled: true,
    latest: null,
    lastSuccessfulSyncAt: null,
    nextSyncAt: null,
  });
  api.products.mockResolvedValue({ page: 1, pageSize: 20, total: 1, items: [product] });
  api.product.mockResolvedValue(product);
});

test("members can inspect stored variants without management requests or live controls", async () => {
  membership(3);
  render(<CatalogPage />);
  fireEvent.click(await screen.findByRole("button", { name: "Shoes" }));
  expect(await screen.findByText("SKU-42")).toBeVisible();
  expect(screen.getByText("Stock unknown")).toBeInTheDocument();
  expect(screen.getByText("<b>Text</b>")).toBeInTheDocument();
  expect(api.integration).not.toHaveBeenCalled();
  expect(api.status).not.toHaveBeenCalled();
  expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: /Check live|Connection|Live search|Sync now/ }),
  ).not.toBeInTheDocument();
});

test("a sync-only store keeps stored details but has no live actions", async () => {
  api.integration.mockResolvedValue({
    ...store,
    capabilities: { liveSearch: false, liveVerification: false },
  });
  render(<CatalogPage />);
  fireEvent.click(await screen.findByRole("button", { name: "Shoes" }));
  expect(await screen.findByText("SKU-42")).toBeVisible();
  expect(button("Sync now")).toBeEnabled();
  expect(screen.queryByRole("button", { name: /Check live|Live search/ })).not.toBeInTheDocument();
  expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
});

test("stored and verified prices remain separate, and a failed check explicitly marks the fallback", async () => {
  api.live.mockResolvedValueOnce(live).mockResolvedValueOnce({ ...product, freshness: "stale" });
  render(<CatalogPage />);
  fireEvent.click(await screen.findByRole("button", { name: "Shoes" }));
  fireEvent.click(await screen.findByRole("button", { name: "Check live" }));
  const dialog = within(screen.getByRole("dialog"));
  expect(await dialog.findByText(/95\.00 · 3 in stock/)).toBeVisible();
  expect(dialog.getByText(/120\.00 · 8 in stock/)).toBeVisible();
  expect(api.live).toHaveBeenCalledWith(org.id, product.id, expect.any(AbortSignal));
  fireEvent.click(dialog.getByRole("button", { name: "Check again" }));
  expect(await dialog.findByText("Stale")).toBeVisible();
  expect(dialog.getByText(/Prices and availability are unverified/)).toBeVisible();
  expect(dialog.queryByText(/95\.00/)).not.toBeInTheDocument();
});

test("batch verification sends only internal IDs, uses the variant offer and hides a missing product price", async () => {
  api.verify.mockResolvedValue([
    {
      productId: "product-1",
      variantId: "variant-1",
      product: live,
      variant: { ...product.variants[0], price: 84 },
      freshness: "live",
      error: null,
    },
    {
      productId: "product-1",
      product: null,
      variant: null,
      freshness: "unavailable",
      error: "Product unavailable.",
    },
  ]);
  render(<CatalogPage />);
  fireEvent.click(await screen.findByRole("button", { name: "Shoes" }));
  fireEvent.click(await screen.findByRole("checkbox", { name: /SKU-42/ }));
  fireEvent.click(button("Close"));
  fireEvent.click(screen.getByRole("checkbox", { name: "Select Shoes" }));
  fireEvent.click(button("Verify live"));
  const dialog = within(screen.getByRole("dialog"));
  expect(await dialog.findByText(/84\.00 · Stock unknown/)).toBeVisible();
  expect(dialog.getByText("Unavailable")).toBeVisible();
  expect(dialog.queryByText(/120\.00|95\.00/)).not.toBeInTheDocument();
  expect(api.verify).toHaveBeenCalledWith(
    org.id,
    [{ productId: "product-1", variantId: "variant-1" }, { productId: "product-1" }],
    expect.any(AbortSignal),
  );
});

test("at most five offers can be selected and removing one releases a place", async () => {
  const items = Array.from({ length: 6 }, (_, i) => ({
    ...product,
    id: String(i),
    name: "Item " + i,
  }));
  api.products.mockResolvedValue({ items, total: 6, page: 1, pageSize: 20 });
  render(<CatalogPage />);
  await screen.findByRole("checkbox", { name: "Select Item 0" });
  const boxes = screen.getAllByRole("checkbox");
  boxes.slice(0, 5).forEach((box) => fireEvent.click(box));
  expect(boxes[5]).toBeDisabled();
  fireEvent.click(boxes[0]);
  expect(boxes[5]).toBeEnabled();
});

test("an admin can page through direct store results without making live calls while typing", async () => {
  membership(2);
  const user = userEvent.setup();
  api.liveSearch
    .mockResolvedValueOnce({
      items: [{ ...live, id: null }],
      errors: [],
      nextCursor: "+/=",
      nextPage: null,
    })
    .mockResolvedValueOnce({ items: [], errors: [], nextCursor: null, nextPage: null });
  render(<CatalogPage />);
  await user.click(await screen.findByRole("button", { name: "Live search" }));
  await user.type(screen.getByRole("searchbox"), "shoes");
  await user.click(button("Filters"));
  expect(screen.getByLabelText("Category")).toBeVisible();
  expect(screen.queryByLabelText("Brand")).not.toBeInTheDocument();
  expect(api.liveSearch).not.toHaveBeenCalled();
  await user.click(button("Search live"));
  expect(await screen.findByText("Not imported")).toBeVisible();
  expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  await user.click(button("Next"));
  expect(await screen.findByText("No products found.")).toBeVisible();
  expect(api.liveSearch.mock.calls[1][1].get("cursor")).toBe("+/=");
  await user.click(button("Clear"));
  expect(api.liveSearch).toHaveBeenCalledTimes(2);
  expect(screen.queryByText("No products found.")).not.toBeInTheDocument();
});

test("an invalid settings file reports the problem above the form without changing or sending the draft", async () => {
  api.integration.mockResolvedValue(null);
  render(<CatalogPage />);
  const name = await screen.findByLabelText("Connection name");
  fireEvent.change(name, { target: { value: "Keep this name" } });
  const file = new File(["x".repeat(65537)], "settings.json", { type: "application/json" });
  fireEvent.change(screen.getByLabelText("Catalog settings file"), { target: { files: [file] } });
  const message = await screen.findByRole("alert");
  expect(message).toHaveTextContent("64 KB");
  expect(message.compareDocumentPosition(name) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(name).toHaveValue("Keep this name");
  expect(api.test).not.toHaveBeenCalled();
  expect(api.save).not.toHaveBeenCalled();
});

test("a duplicate live filter opens for correction and stays visible while editing", async () => {
  render(<CatalogPage />);
  fireEvent.click(await screen.findByRole("button", { name: "Connection" }));
  fireEvent.click(button("Edit connection"));
  const filter = screen.getByLabelText("Brand parameter");
  fireEvent.click(screen.getByText("Live search filters"));
  fireEvent.change(filter, { target: { value: "category" } });
  fireEvent.click(screen.getByText("Live search filters"));
  expect(filter).not.toBeVisible();
  fireEvent.click(button("Review"));
  fireEvent.click(button("Save changes"));
  await waitFor(() => expect(filter).toHaveFocus());
  expect(filter).toBeInvalid();
  fireEvent.change(filter, { target: { value: "brand" } });
  expect(filter).toBeVisible();
  expect(filter).toBeValid();
  expect(api.save).not.toHaveBeenCalled();
});

test("an edit preserves a stored key but probes require re-entry, and changing host clears a typed key", async () => {
  render(<CatalogPage />);
  fireEvent.click(await screen.findByRole("button", { name: "Connection" }));
  fireEvent.click(button("Edit connection"));
  const key = screen.getByLabelText("API key");
  expect(key).toHaveValue("");
  fireEvent.click(button("Test connection"));
  expect(api.test).not.toHaveBeenCalled();
  expect(await screen.findByText(/Re-enter the saved credential/)).toBeVisible();
  fireEvent.change(key, { target: { value: "temporary" } });
  const base = screen.getByLabelText("Base URL");
  fireEvent.change(base, { target: { value: "https://another.example" } });
  expect(key).toHaveValue("");
  fireEvent.change(base, { target: { value: store.baseUrl } });
  fireEvent.change(screen.getByLabelText("Connection name"), { target: { value: "New name" } });
  api.save.mockResolvedValue(store);
  fireEvent.click(button("Review"));
  fireEvent.click(button("Save changes"));
  await waitFor(() => expect(api.save).toHaveBeenCalled());
  const [orgId, body, updating] = api.save.mock.calls[0];
  expect([orgId, updating, body.name]).toEqual([org.id, true, "New name"]);
  expect(body.authentication).toEqual({ type: "ApiKey", headerName: "X-API-Key" });
});

test("a manual sync refreshes the snapshot after completion", async () => {
  const pending = {
    id: "run",
    trigger: "Manual",
    status: "Pending",
    queuedAt: "",
    startedAt: null,
    completedAt: null,
    imported: 0,
    updated: 0,
    deactivated: 0,
    rejected: 0,
    errorSummary: null,
  } satisfies SyncRun;
  api.sync.mockResolvedValue(pending);
  render(<CatalogPage />);
  await screen.findByRole("button", { name: "Shoes" });
  const count = api.products.mock.calls.length;
  api.status.mockResolvedValue({
    isEnabled: true,
    latest: { ...pending, status: "Completed", completedAt: "2026-12-23T12:30:00Z", updated: 1 },
    nextSyncAt: null,
    lastSuccessfulSyncAt: "2026-12-23T12:30:00Z",
  });
  fireEvent.click(button("Sync now"));
  expect(await screen.findByText("Completed")).toBeVisible();
  expect(api.products.mock.calls.length).toBeGreaterThan(count);
});
