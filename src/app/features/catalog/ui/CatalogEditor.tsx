import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, FileUp, PlugZap } from "lucide-react";
import { clsx } from "clsx";
import {
  buttonGhost,
  buttonPrimary,
  buttonSecondary,
  Notice,
  Panel,
  PanelHeader,
  Spinner,
} from "@/app/features/console/ui/consoleUi";
import { useApiErrorHandler } from "@/app/shared/hooks/useApiErrorHandler";
import { isAbortError, toApiError } from "@/app/shared/utils/errors/apiError";
import type { ConnectionTest, Integration, Preview } from "../types/catalog.types";
import { catalogApi } from "../api/catalogApi";
import {
  canReuse,
  connectionErrors,
  connectionRequest,
  draftFrom,
  mappingErrors,
  settingsRequest,
  type Draft,
  type Errors,
} from "../utils/settings";
import { suggestMapping } from "../utils/sample";
import { importSettings } from "../utils/importSettings";
import { InputField, InlineError } from "./FormFields";
import { ConnectionFields } from "./ConnectionFields";
import { MappingFields } from "./MappingFields";
import { PreviewPanel, SamplePanel } from "./PreviewPanel";

const steps = ["Connection", "Mapping", "Review"];
type Task = "test" | "preview" | "save" | "load";

export function CatalogEditor({
  org,
  saved,
  onSaved,
  onCancel,
  onDirty,
  onSaving,
}: {
  org: string;
  saved?: Integration;
  onSaved: (settings: Integration) => void;
  onCancel?: () => void;
  onDirty: (dirty: boolean) => void;
  onSaving: (saving: boolean) => void;
}) {
  const [draft, setDraft] = useState(() => draftFrom(saved));
  const [step, setStep] = useState(0);
  const [sample, setSample] = useState<ConnectionTest | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [suggest, setSuggest] = useState(!saved);
  const [task, setTask] = useState<Task | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState("");
  const [loaded, setLoaded] = useState(false);
  const secret = useRef<HTMLInputElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const active = useRef<AbortController | null>(null);
  const handleError = useApiErrorHandler();
  const reusable = canReuse(draft, saved);

  useEffect(() => () => active.current?.abort(), []);

  const move = (index: number, issues: Errors = {}) => {
    setStep(index);
    setErrors(issues);
    setFailure("");
    requestAnimationFrame(() => {
      const target =
        Object.keys(issues).length &&
        form.current?.querySelector<HTMLElement>('[aria-invalid="true"], [role="alert"]');
      if (target) {
        target.closest("details")?.setAttribute("open", "");
        target.focus({ preventScroll: true });
        target.scrollIntoView({ block: "center" });
      } else {
        form.current
          ?.querySelector<HTMLElement>("[aria-current=step]")
          ?.focus({ preventScroll: true });
        document.getElementById("console-main")?.scrollTo({ top: 0 });
      }
    });
  };

  const update = (patch: Partial<Draft>) => {
    if (("authentication" in patch || "baseUrl" in patch) && secret.current)
      secret.current.value = "";
    if (
      "authentication" in patch ||
      "baseUrl" in patch ||
      "pagination" in patch ||
      "productsPath" in patch
    )
      setSample(null);
    setDraft((current) => ({ ...current, ...patch }));
    onDirty(true);
    if ("mapping" in patch) setSuggest(false);
    if (!("isEnabled" in patch || "syncIntervalMinutes" in patch)) setPreview(null);
    setFailure("");
    setErrors({});
  };

  const loadFile = async (selected: File) => {
    if (task) return;
    setTask("load");
    setLoaded(false);
    setFailure("");
    try {
      const settings = selected.size <= 65536 ? importSettings(await selected.text()) : null;
      if (!settings) {
        setFailure("Choose a valid Cortex catalog settings JSON file up to 64 KB.");
        return;
      }
      if (!secret.current) return;
      setDraft(draftFrom(settings));
      secret.current.value =
        settings.authentication.type === "None" ? "" : (settings.authentication.value ?? "");
      setSample(null);
      setPreview(null);
      setErrors({});
      onDirty(true);
      setSuggest(false);
      setLoaded(true);
      move(0);
    } catch {
      setFailure("The settings file could not be read.");
    } finally {
      setTask(null);
    }
  };

  const run = async (action: "test" | "preview" | "save") => {
    if (task) return;
    const value = draft.authentication.type === "None" ? "" : (secret.current?.value ?? "");
    const connection = connectionErrors(
      draft,
      value,
      action === "save" && reusable,
      action === "test",
    );
    if (Object.keys(connection).length) {
      if (reusable && !value && action !== "save")
        connection.secret =
          "Re-enter the saved credential for a test or preview. You can save edits without it.";
      move(0, connection);
      return;
    }
    if (action !== "test") {
      const mapping = mappingErrors(draft);
      if (Object.keys(mapping).length) {
        move(1, mapping);
        return;
      }
      const minutes = draft.syncIntervalMinutes;
      if (!Number.isInteger(minutes) || minutes < 5 || minutes > 10080) {
        move(2, { interval: "Choose a whole number between 5 and 10,080 minutes." });
        return;
      }
    }

    const controller = new AbortController();
    active.current = controller;
    setTask(action);
    if (action === "save") onSaving(true);
    setFailure("");
    setErrors({});
    if (action === "test") setSample(null);
    if (action !== "save") setPreview(null);
    try {
      if (action === "test") {
        const data = await catalogApi.test(org, connectionRequest(draft, value), controller.signal);
        if (controller.signal.aborted) return;
        setSample(data);
        const mapping = suggest && suggestMapping(data);
        if (mapping) setDraft((prev) => ({ ...prev, mapping }));
      } else if (action === "preview") {
        const data = await catalogApi.preview(
          org,
          settingsRequest(draft, value),
          controller.signal,
        );
        if (controller.signal.aborted) return;
        setPreview(data);
        if (data.errors.length) {
          const fields: Errors = {};
          const cursor = data.errors.find((issue) => issue.field === "pagination.nextCursorPath");
          for (const issue of data.errors) fields[issue.field] ??= issue.message;
          if (cursor) move(0, { nextCursorPath: cursor.message });
          else move(1, fields);
        } else move(2);
      } else {
        const settings = await catalogApi.save(org, settingsRequest(draft, value), !!saved);
        if (!controller.signal.aborted) onSaved(settings);
      }
    } catch (error) {
      if (controller.signal.aborted || isAbortError(error)) return;
      const api = toApiError(error);
      if (api.sessionExpired) handleError(api);
      else {
        setFailure([api.message, ...Object.values(api.fieldErrors)].join(" "));
        requestAnimationFrame(() =>
          form.current?.querySelector('[role="alert"]')?.scrollIntoView({ block: "center" }),
        );
      }
    } finally {
      if (!controller.signal.aborted) {
        setTask(null);
        if (action === "save") onSaving(false);
      }
    }
  };

  const browse = (
    <button className={buttonGhost} type="button" onClick={() => file.current?.click()}>
      <FileUp aria-hidden size={16} /> Load JSON
    </button>
  );
  const test = (
    <button type="button" className={buttonSecondary} onClick={() => void run("test")}>
      {task === "test" ? <Spinner /> : <PlugZap aria-hidden size={16} />} Test connection
    </button>
  );
  const previewButton = (
    <button
      type="button"
      className={step === 1 && !reusable ? buttonPrimary : buttonSecondary}
      onClick={() => void run("preview")}
    >
      {task === "preview" && <Spinner />}{" "}
      {step === 2 && preview ? "Refresh preview" : "Preview products"}
    </button>
  );
  const busy = task !== null;
  return (
    <form
      ref={form}
      autoComplete="off"
      noValidate
      aria-busy={busy}
      onSubmit={(e) => {
        e.preventDefault();
        if (step === 0) void run("test");
        else if (step === 1) void run("preview");
        else void run("save");
      }}
    >
      <fieldset
        className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,1.85fr)_minmax(19rem,1fr)]"
        disabled={busy}
      >
        <legend className="sr-only">Catalog settings</legend>
        <Panel className="min-w-0">
          <PanelHeader
            title={saved ? "Edit connection" : "Connect a store"}
            actions={
              <>
                {onCancel && (
                  <button type="button" onClick={onCancel} className={buttonGhost}>
                    Cancel
                  </button>
                )}
                {step === 0 && browse}
              </>
            }
          />
          <input
            type="file"
            accept=".json,application/json"
            aria-label="Catalog settings file"
            ref={file}
            hidden
            onChange={(e) => {
              const selected = e.target.files?.[0];
              e.target.value = "";
              if (selected) void loadFile(selected);
            }}
          />
          {failure && (
            <div className="p-4">
              <InlineError>{failure}</InlineError>
            </div>
          )}
          <nav
            aria-label="Connection setup"
            className="flex border-b border-brand-ink/10 px-3 sm:px-5"
          >
            {steps.map((name, i) => (
              <button
                key={name}
                type="button"
                onClick={() => move(i)}
                aria-current={step === i ? "step" : undefined}
                className={clsx(
                  "flex flex-1 items-center justify-center gap-1.5 border-b-2 py-3 text-xs font-medium sm:gap-2 sm:text-sm",
                  step === i
                    ? "border-brand-teal text-brand-ink"
                    : "border-transparent text-brand-ink-muted hover:bg-brand-mist",
                )}
              >
                <span
                  aria-hidden
                  className={clsx(
                    "hidden size-5 items-center justify-center rounded-full text-xs sm:flex",
                    step === i ? "bg-primary-700 text-white" : "bg-brand-wash",
                  )}
                >
                  {i + 1}
                </span>
                {name}
              </button>
            ))}
          </nav>
          <div hidden={step !== 0}>
            {loaded && (
              <div className="px-5 pt-4">
                <Notice>
                  Settings loaded locally. Check the store address and credential before sending a
                  request.
                </Notice>
              </div>
            )}
            <ConnectionFields
              draft={draft}
              update={update}
              errors={step === 0 ? errors : {}}
              secretRef={secret}
              reusable={reusable}
              onSecretChange={() => {
                setSample(null);
                update({});
              }}
            />
          </div>
          {step === 1 && (
            <MappingFields
              mapping={draft.mapping}
              detail={!!draft.productDetailPath?.trim()}
              sample={sample}
              errors={errors}
              update={(patch) => update({ mapping: { ...draft.mapping, ...patch } })}
            />
          )}
          {step === 2 && (
            <div className="space-y-4 p-5">
              <div className="space-y-1.5 text-sm wrap-anywhere">
                <h3 className="font-semibold">{draft.name || "Unnamed connection"}</h3>
                <p className="font-receipt text-xs text-brand-ink-muted">
                  {draft.baseUrl.replace(/\/$/, "")}
                  {draft.productsPath}
                </p>
                <p className="text-brand-ink-muted">
                  {draft.isEnabled ? (
                    <>
                      {draft.productDetailPath?.trim()
                        ? "Live checks enabled"
                        : "No product detail endpoint"}{" "}
                      ·{" "}
                      {draft.queryParameters.search?.trim()
                        ? "Live search enabled"
                        : "Stored search only"}
                    </>
                  ) : (
                    "Live requests paused"
                  )}
                </p>
              </div>
              <InputField
                type="number"
                label="Sync interval (minutes)"
                min={5}
                max={10080}
                hint="Between 5 minutes and 7 days."
                value={draft.syncIntervalMinutes || ""}
                error={errors.interval}
                onChange={(e) => update({ syncIntervalMinutes: Number(e.target.value) })}
              />
              <label className="flex items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={draft.isEnabled}
                  className="size-4 accent-primary-700"
                  onChange={(e) => update({ isEnabled: e.target.checked })}
                />{" "}
                Enable sync and live requests
              </label>
              <p className="text-sm text-brand-ink-muted">
                {draft.isEnabled
                  ? "Saving starts an import. Each complete sync retires products missing from the store."
                  : "The connection stays paused. Any previously imported products remain available."}
              </p>
              {!preview && (
                <Notice>
                  {reusable
                    ? "Previewing needs the credential again. Leave it blank to save with the existing one."
                    : "Preview the mapping before you save to check prices and inventory."}
                </Notice>
              )}
              {preview?.errors.length ? (
                <Notice tone="warning">
                  The preview contains rejected items. Check the mapping before importing.
                </Notice>
              ) : null}
              {previewButton}
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-brand-ink/10 p-4">
            {step === 0 ? (
              test
            ) : (
              <button type="button" className={buttonSecondary} onClick={() => move(step - 1)}>
                Back
              </button>
            )}
            {step === 0 ? (
              <button type="button" className={buttonPrimary} onClick={() => move(1)}>
                Map fields <ArrowRight aria-hidden size={15} />
              </button>
            ) : step === 1 ? (
              <>
                {previewButton}
                {reusable && (
                  <button type="button" className={buttonPrimary} onClick={() => move(2)}>
                    Review settings <ArrowRight aria-hidden size={15} />
                  </button>
                )}
              </>
            ) : (
              <button key="save" type="submit" className={buttonPrimary}>
                {task === "save" ? <Spinner /> : <Check aria-hidden size={16} />}
                {saved ? "Save changes" : "Connect catalog"}
              </button>
            )}
          </div>
          {sample && step === 0 && (
            <p className="px-4 pb-4 text-sm text-status-success-text" role="status">
              Connection successful. Review the field mapping next.
            </p>
          )}
        </Panel>
        <aside
          className={clsx(
            "min-w-0 space-y-4 xl:sticky xl:top-5 xl:max-h-[calc(100dvh-3rem)] xl:overflow-y-auto",
            step === 2 && preview && "order-first xl:order-last",
          )}
        >
          {preview && <PreviewPanel preview={preview} />}
          {step === 2 && !preview && (
            <Panel className="space-y-2 p-5 text-sm wrap-anywhere">
              <h3 className="font-semibold">Import settings</h3>
              <p className="text-brand-ink-muted">
                {draft.sourceType === "RestApi" ? "REST API" : "JSON feed"} ·{" "}
                {draft.pagination.type === "None"
                  ? "Single response"
                  : draft.pagination.type + " pagination"}
              </p>
              <p>
                Products · <code>{draft.mapping.itemsPath || "Root array"}</code>
              </p>
              <p>
                Product ID · <code>{draft.mapping.externalId || "Missing"}</code>
              </p>
              <p>
                Product name · <code>{draft.mapping.name || "Missing"}</code>
              </p>
              {draft.mapping.variantsPath && (
                <p>
                  Variants · <code>{draft.mapping.variantsPath}</code>
                </p>
              )}
            </Panel>
          )}
          {step !== 2 && (
            <SamplePanel
              sample={sample}
              suggested={suggest && !!sample && !!suggestMapping(sample)}
            />
          )}
        </aside>
      </fieldset>
    </form>
  );
}
