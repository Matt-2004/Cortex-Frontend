/**
 * Step 2 fields for the catalog connection wizard: response array paths,
 * product fields, custom attributes, and optional variant mappings.
 */
import { useId } from "react";
import { FormSection } from "@/app/features/console/ui/consoleUi";
import type { ConnectionTest } from "../types/catalog.types";
import type { Draft, Errors } from "../utils/settings";
import { relativePaths } from "../utils/sample";
import { grid, InputField, Pairs } from "./FormFields";

type Mapping = Draft["mapping"];
type ProductField = Exclude<keyof Mapping, "attributes" | "variant">;
type VariantField = Exclude<keyof Mapping["variant"], "attributes">;

const productFields: [ProductField, string, string][] = [
  ["externalId", "Product ID", "id"],
  ["name", "Product name", "title"],
  ["productUrl", "Product URL", "url"],
  ["imageUrl", "Image URL", "images[0].url"],
  ["price", "Price", "pricing.amount"],
  ["currency", "Currency", "pricing.currency"],
  ["stockQuantity", "Stock quantity", "inventory.quantity"],
  ["isAvailable", "Availability", "inStock"],
  ["brand", "Brand", "brand"],
  ["category", "Category", "category.name"],
  ["description", "Description", "description"],
  ["defaultCurrency", "Default currency", "USD"],
];

const variantFields: [VariantField, string, string][] = [
  ["externalId", "Variant ID", "id"],
  ["sku", "SKU", "sku"],
  ["price", "Variant price", "price"],
  ["currency", "Variant currency", "currency"],
  ["stockQuantity", "Variant stock quantity", "stock"],
  ["isAvailable", "Variant availability", "available"],
];

export function MappingFields({
  mapping,
  detail,
  sample,
  errors,
  update,
}: {
  mapping: Mapping;
  detail: boolean;
  sample: ConnectionTest | null;
  errors: Errors;
  update: (patch: Partial<Mapping>) => void;
}) {
  const id = useId();
  const paths = sample?.fieldPaths ?? [];
  const products = relativePaths(paths, mapping.itemsPath);
  const variants = relativePaths(products, mapping.variantsPath);
  const variant = mapping.variant;
  const editVariant = (patch: Partial<Mapping["variant"]>) =>
    update({ variant: { ...variant, ...patch } });

  return (
    <div className="space-y-7">
      <datalist id={id + "-arrays"}>
        {paths
          .filter((k) => k.endsWith("[0]"))
          .map((k) => (
            <option key={k} value={k.slice(0, -3)} />
          ))}
      </datalist>
      <datalist id={id + "-products"}>
        {products.map((k) => (
          <option key={k} value={k} />
        ))}
      </datalist>
      <datalist id={id + "-variants"}>
        {variants.map((k) => (
          <option key={k} value={k} />
        ))}
      </datalist>

      <FormSection
        title="Response paths"
        description="Locate the list of products inside your API payload."
      >
        <div className={grid}>
          <InputField
            label="Products array"
            optional
            list={id + "-arrays"}
            placeholder="data.products"
            value={mapping.itemsPath ?? ""}
            hint="Leave blank for a root array."
            error={errors.itemsPath}
            onChange={(e) => update({ itemsPath: e.target.value })}
          />
          {detail && (
            <InputField
              label="Detail object"
              optional
              placeholder="product"
              value={mapping.detailPath ?? ""}
              hint="Leave blank for a root product object."
              error={errors.detailPath}
              onChange={(e) => update({ detailPath: e.target.value })}
            />
          )}
        </div>
      </FormSection>

      <FormSection
        divided
        title="Product fields"
        description="Use paths relative to one product. Each needs an ID, name, URL, and a price with currency on the product or its variants."
      >
        <div className="space-y-5">
          <div className={grid}>
            {productFields.map(([key, label, placeholder]) => (
              <InputField
                key={key}
                label={label}
                required={key === "externalId" || key === "name" || key === "productUrl"}
                maxLength={key === "defaultCurrency" ? 3 : key === "productUrl" ? 1024 : 256}
                placeholder={placeholder}
                value={mapping[key] ?? ""}
                error={errors[key]}
                className={key === "defaultCurrency" ? "max-w-36" : undefined}
                list={key === "defaultCurrency" ? undefined : id + "-products"}
                hint={
                  key === "productUrl"
                    ? "Map a URL field, or enter a path like /courses/{id}. Cortex uses your Base URL and the mapped product ID."
                    : key === "defaultCurrency"
                      ? "Used when a currency is missing."
                      : undefined
                }
                onChange={(e) => update({ [key]: e.target.value })}
              />
            ))}
          </div>
          <Pairs
            label="Product attributes"
            valueLabel="Field path"
            paths={id + "-products"}
            pairs={mapping.attributes}
            error={errors.attributes}
            onChange={(attributes) => update({ attributes })}
          />
        </div>
      </FormSection>

      <FormSection
        divided
        title="Variants"
        description="Optional per-option pricing and stock, such as size or color."
      >
        <div className="space-y-4">
          <InputField
            label="Variants array"
            optional
            placeholder="variants"
            list={id + "-products"}
            value={mapping.variantsPath ?? ""}
            error={errors.variantsPath}
            className="max-w-md"
            hint="Use the array path inside a product to map options such as size and color."
            onChange={(e) => update({ variantsPath: e.target.value })}
          />
          {mapping.variantsPath?.trim() && (
            <>
              <p className="text-xs text-brand-ink-muted">
                Map each variant relative to the array item. Prices can inherit from the product.
                Inventory is separate.
              </p>
              <div className={grid}>
                {variantFields.map(([key, label, placeholder]) => (
                  <InputField
                    key={key}
                    label={label}
                    placeholder={placeholder}
                    list={id + "-variants"}
                    value={variant[key] ?? ""}
                    maxLength={256}
                    error={errors["variant." + key]}
                    onChange={(e) => editVariant({ [key]: e.target.value })}
                  />
                ))}
              </div>
              <Pairs
                label="Variant attributes"
                valueLabel="Field path"
                paths={id + "-variants"}
                pairs={variant.attributes}
                error={errors["variant.attributes"]}
                onChange={(attributes) => editVariant({ attributes })}
              />
            </>
          )}
        </div>
      </FormSection>
    </div>
  );
}
