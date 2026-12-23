import type { Offer, Product } from "../types/catalog.types";
import { attributes, externalUrl, inventory, price, productPrice } from "../utils/format";
import { filterError, searchQuery } from "../utils/search";

test("local search encodes custom, reserved and numeric attributes separately from paging", () => {
  const query = searchQuery(
    {
      search: "red shoes & hats",
      minPrice: "0",
      inStock: "false",
      currency: "usd",
      attributes: [
        ["color", "Blue & white"],
        ["size", "42"],
        ["page", "summer"],
      ],
    },
    { page: 3 },
  );
  expect(Object.fromEntries(new URLSearchParams(query.toString()))).toEqual({
    search: "red shoes & hats",
    minPrice: "0",
    inStock: "false",
    currency: "USD",
    "attributes[color]": "Blue & white",
    "attributes[size]": "42",
    "attributes[page]": "summer",
    page: "3",
    pageSize: "20",
  });
});

test("live search uses Cortex filter names only for configured filters and round-trips opaque cursors", () => {
  const live = {
    pagination: { type: "Cursor", pageSize: 250 },
    queryParameters: { search: "q", maxPrice: "max_price", attributes: { color: "colour" } },
  } as const;
  const query = searchQuery(
    { search: "Shoes", brand: "hidden", maxPrice: "125", attributes: [["color", "red"]] },
    { cursor: "a+/= ?#&" },
    live,
  );
  expect(Object.fromEntries(new URLSearchParams(query))).toEqual({
    search: "Shoes",
    maxPrice: "125",
    "attributes[color]": "red",
    page: "1",
    pageSize: "100",
    cursor: "a+/= ?#&",
  });
  expect(filterError({ attributes: [["size", "41"]] }, live.queryParameters)).toMatch(/configured/);
  expect(filterError({ minPrice: "100", maxPrice: "20", attributes: [] })).toMatch(/Maximum/);
});

test.each([
  [null, null, "Stock unknown"],
  [null, 3, "Stock unknown"],
  [false, 8, "Out of stock"],
  [true, 0, "Out of stock"],
  [true, null, "In stock"],
  [true, 5, "5 in stock"],
])(
  "inventory respects the availability flag %s and quantity %s",
  (isAvailable, stockQuantity, expected) => {
    expect(inventory({ isAvailable, stockQuantity } as Offer)).toBe(expected);
  },
);

test("zero, decimal and variant prices retain their meaning", () => {
  expect(price({ price: 0, currency: "USD" } as Offer)).toContain("0.00");
  expect(price({ price: 1.2345, currency: "USD" } as Offer)).toContain("1.2345");
  expect(productPrice({ freshness: "unavailable", price: 25, currency: "USD" } as Product)).toBe(
    "—",
  );
  const product = {
    price: null,
    variants: [
      { price: 130, currency: "USD" },
      { price: 95, currency: "USD" },
    ],
  } as Product;
  expect(productPrice(product)).toMatch(/From .*95/);
  product.variants[1].currency = "THB";
  expect(productPrice(product)).toBe("Varies by variant");
  expect(attributes({ size: "42", color: "red" })).toBe("size 42 · color red");
});

test.each([
  "javascript:alert(1)",
  "data:image/png,test",
  "//shop.example/a",
  "https://me@shop.example/",
  "https://shop.example/\nitem",
  null,
])("untrusted URL %s is not rendered as a link", (value) => expect(externalUrl(value)).toBeNull());
test("absolute product URLs can be opened deliberately", () => {
  expect(externalUrl("https://shop.example/details?id=19")).toBe(
    "https://shop.example/details?id=19",
  );
});
