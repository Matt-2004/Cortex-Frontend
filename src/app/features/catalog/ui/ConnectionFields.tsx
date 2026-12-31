/**
 * Step 1 fields for the catalog connection wizard: endpoint, authentication,
 * pagination, and optional live verification / search parameters.
 */
import { type Ref } from "react";
import { FormSection } from "@/app/features/console/ui/consoleUi";
import type { AuthenticationType, Pagination, QueryKey, Settings } from "../types/catalog.types";
import type { Draft, Errors } from "../utils/settings";
import { InputField, Pairs, SelectField, grid } from "./FormFields";

const queryLabels: [QueryKey, string, string][] = [
  ["category", "Category parameter", "category"],
  ["brand", "Brand parameter", "brand"],
  ["currency", "Currency parameter", "currency"],
  ["minPrice", "Minimum price parameter", "min_price"],
  ["maxPrice", "Maximum price parameter", "max_price"],
  ["inStock", "Availability parameter", "in_stock"],
];

export function ConnectionFields({
  draft,
  update,
  errors,
  secretRef,
  reusable,
  onSecretChange,
}: {
  draft: Draft;
  update: (patch: Partial<Draft>) => void;
  errors: Errors;
  secretRef: Ref<HTMLInputElement>;
  reusable: boolean;
  onSecretChange: () => void;
}) {
  const { authentication: auth, pagination, queryParameters: params } = draft;
  const page = (patch: Partial<Pagination>) => update({ pagination: { ...pagination, ...patch } });
  const secretLabel = auth.type === "Bearer" ? "Bearer token" : "API key";
  return (
    <div className="space-y-7">
      <FormSection
        title="Store endpoint"
        description="Where Cortex reads your product feed and how requests are authenticated."
      >
        <div className="space-y-5">
          <div className={grid}>
            <InputField
              label="Connection name"
              required
              placeholder="Online store"
              maxLength={120}
              value={draft.name}
              error={errors.name}
              onChange={(e) => update({ name: e.target.value })}
            />
            <SelectField
              label="Source"
              value={draft.sourceType}
              onChange={(e) => update({ sourceType: e.target.value as Settings["sourceType"] })}
            >
              <option value="RestApi">REST API</option>
              <option value="JsonFeed">JSON feed</option>
            </SelectField>
            <InputField
              label="Base URL"
              required
              type="url"
              maxLength={512}
              placeholder="https://shop.example"
              value={draft.baseUrl}
              hint="HTTPS origin only, without a path."
              error={errors.baseUrl}
              onChange={(e) => update({ baseUrl: e.target.value })}
            />
            <InputField
              label="Products path"
              required
              placeholder="/products"
              maxLength={1024}
              value={draft.productsPath}
              hint="Path to the product list, without a query string."
              error={errors.productsPath}
              onChange={(e) => update({ productsPath: e.target.value })}
            />
          </div>
          <div className={grid}>
            <SelectField
              label="Authentication"
              value={auth.type}
              onChange={(e) =>
                update({ authentication: { ...auth, type: e.target.value as AuthenticationType } })
              }
            >
              <option value="None">None (public)</option>
              <option value="ApiKey">API key</option>
              <option value="Bearer">Bearer token</option>
            </SelectField>
            {auth.type === "ApiKey" && (
              <InputField
                label="Header name"
                maxLength={64}
                placeholder="X-API-Key"
                error={errors.headerName}
                value={auth.headerName ?? ""}
                onChange={(e) => update({ authentication: { ...auth, headerName: e.target.value } })}
              />
            )}
            <div
              hidden={auth.type === "None"}
              className={auth.type === "ApiKey" ? "sm:col-span-2" : undefined}
            >
              <InputField
                label={secretLabel}
                ref={secretRef}
                type="password"
                autoComplete="new-password"
                placeholder={
                  reusable ? "Leave blank to keep the saved credential" : "Read-only credential"
                }
                hint={
                  reusable
                    ? "Leave blank to keep your saved credential. Re-enter it to test or preview."
                    : auth.type === "Bearer"
                      ? "Use a read-only token without the Bearer prefix."
                      : "Grant read-only access to products, prices and inventory."
                }
                maxLength={4096}
                onChange={onSecretChange}
                error={errors.secret}
              />
            </div>
            <SelectField
              label="Pagination"
              value={pagination.type}
              onChange={(e) => page({ type: e.target.value as Pagination["type"] })}
            >
              <option value="None">None (single response)</option>
              <option value="Page">Page number</option>
              <option value="Cursor">Cursor</option>
            </SelectField>
            {pagination.type !== "None" && (
              <>
                <InputField
                  label="Page size"
                  type="number"
                  min={1}
                  max={1000}
                  value={pagination.pageSize || ""}
                  error={errors.pageSize}
                  onChange={(e) => page({ pageSize: Number(e.target.value) })}
                />
                <InputField
                  label="Page size parameter"
                  optional
                  placeholder="limit"
                  maxLength={64}
                  error={errors.pageSizeParameter}
                  value={pagination.pageSizeParameter ?? ""}
                  hint="Leave blank for a fixed page size."
                  onChange={(e) => page({ pageSizeParameter: e.target.value })}
                />
                {pagination.type === "Page" ? (
                  <>
                    <InputField
                      label="Page parameter"
                      maxLength={64}
                      placeholder="page"
                      value={pagination.pageParameter ?? ""}
                      error={errors.pageParameter}
                      onChange={(e) => page({ pageParameter: e.target.value })}
                    />
                    <SelectField
                      label="First page"
                      value={pagination.firstPage}
                      onChange={(e) => page({ firstPage: Number(e.target.value) })}
                    >
                      <option value="1">1</option>
                      <option value="0">0</option>
                    </SelectField>
                  </>
                ) : (
                  <>
                    <InputField
                      label="Cursor parameter"
                      maxLength={64}
                      placeholder="cursor"
                      value={pagination.cursorParameter ?? ""}
                      error={errors.cursorParameter}
                      onChange={(e) => page({ cursorParameter: e.target.value })}
                    />
                    <InputField
                      label="Next cursor path"
                      placeholder="data.next"
                      value={pagination.nextCursorPath ?? ""}
                      hint="The last page must return null or an empty string."
                      error={errors.nextCursorPath}
                      onChange={(e) => page({ nextCursorPath: e.target.value })}
                    />
                  </>
                )}
              </>
            )}
          </div>
        </div>
      </FormSection>

      <FormSection
        divided
        title="Live prices and inventory"
        description="Leave both fields blank to use scheduled imports only."
      >
        <div className="space-y-4">
          <div className={grid}>
            <InputField
              label="Product detail path"
              optional
              placeholder="/products/{id}"
              value={draft.productDetailPath ?? ""}
              hint="Include {id} to check individual products."
              maxLength={1024}
              error={errors.productDetailPath}
              onChange={(e) => update({ productDetailPath: e.target.value })}
            />
            <InputField
              label="Search parameter"
              optional
              placeholder="q"
              maxLength={64}
              value={params.search ?? ""}
              hint="Enables direct searches on the store."
              error={errors["query.search"]}
              onChange={(e) => update({ queryParameters: { ...params, search: e.target.value } })}
            />
          </div>
          {(params.search?.trim() ||
            params.attributes.length > 0 ||
            queryLabels.some(([key]) => params[key])) && (
            <details className="pt-1">
              <summary className="cursor-pointer text-[13px] font-medium text-primary-700 hover:underline underline-offset-4">
                Live search filters
              </summary>
              <p className="my-3 text-xs text-brand-ink-muted">
                Use the query parameter names accepted by your store. Leave unsupported filters blank.
              </p>
              <div className={grid}>
                {queryLabels.map(([key, label, placeholder]) => (
                  <InputField
                    key={key}
                    label={label}
                    placeholder={placeholder}
                    maxLength={64}
                    error={errors["query." + key]}
                    value={params[key] ?? ""}
                    onChange={(e) =>
                      update({ queryParameters: { ...params, [key]: e.target.value } })
                    }
                  />
                ))}
                <div className="sm:col-span-2">
                  <Pairs
                    label="Live attributes"
                    valueLabel="Parameter name"
                    pairs={params.attributes}
                    error={errors["query.attributes"]}
                    onChange={(attributes) => update({ queryParameters: { ...params, attributes } })}
                  />
                </div>
              </div>
            </details>
          )}
        </div>
      </FormSection>
    </div>
  );
}
