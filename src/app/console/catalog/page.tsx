/**
 * Opens the product catalog at /console/catalog.
 */
import type { Metadata } from "next";
import { CatalogPage } from "@/app/features/catalog/ui/CatalogPage";

export const metadata: Metadata = {
  title: "Product catalog",
  description: "Connect a merchant API, search products and check current prices and stock.",
};

export default function Page() {
  return <CatalogPage />;
}
