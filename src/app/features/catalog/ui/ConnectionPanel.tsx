import { useState } from "react";
import { Pencil, Pause, Play } from "lucide-react";
import {
  Badge,
  buttonDanger,
  buttonPrimary,
  buttonSecondary,
  DetailList,
  DetailRow,
  Modal,
  Panel,
  PanelHeader,
  Spinner,
} from "@/app/features/console/ui/consoleUi";
import { useApiErrorHandler } from "@/app/shared/hooks/useApiErrorHandler";
import { catalogApi } from "../api/catalogApi";
import type { Integration } from "../types/catalog.types";
import { toggleRequest } from "../utils/settings";

export function ConnectionPanel({
  integration,
  onEdit,
  onChange,
  busy,
  setBusy,
}: {
  integration: Integration;
  onEdit: () => void;
  onChange: (next: Integration | null) => void;
  busy: boolean;
  setBusy: (value: boolean) => void;
}) {
  const [disconnect, setDisconnect] = useState(false);
  const handleError = useApiErrorHandler();
  const { authentication: auth, capabilities, pagination, isEnabled } = integration;
  const change = async (remove: boolean) => {
    if (busy) return;
    setBusy(true);
    try {
      if (remove) {
        await catalogApi.disconnect(integration.organizationId);
        onChange(null);
      } else {
        onChange(
          await catalogApi.save(integration.organizationId, toggleRequest(integration), true),
        );
      }
    } catch (error) {
      setDisconnect(false);
      handleError(error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(17rem,1fr)]">
      <Panel className="min-w-0 wrap-anywhere">
        <PanelHeader
          title="Store connection"
          actions={
            <button type="button" className={buttonPrimary} disabled={busy} onClick={onEdit}>
              <Pencil aria-hidden size={15} /> Edit connection
            </button>
          }
        />
        <DetailList>
          <DetailRow label="Connection">{integration.name}</DetailRow>
          <DetailRow label="Source">
            {integration.sourceType === "RestApi" ? "REST API" : "JSON feed"}
          </DetailRow>
          <DetailRow label="Base URL">
            <code>{integration.baseUrl}</code>
          </DetailRow>
          <DetailRow label="Products path">
            <code>{integration.productsPath}</code>
          </DetailRow>
          <DetailRow label="Authentication">
            {auth.type === "None"
              ? "Public"
              : auth.type === "Bearer"
                ? "Bearer token"
                : `API key · ${auth.headerName}`}
            {auth.hasCredentials && <Badge className="ml-2">Credential saved</Badge>}
          </DetailRow>
          <DetailRow label="Pagination">
            {pagination.type === "None"
              ? "Single response"
              : `${pagination.type} · ${pagination.pageSize} per page`}
          </DetailRow>
          <DetailRow label="Live checks">
            {capabilities.liveVerification ? (
              <code>{integration.productDetailPath}</code>
            ) : integration.productDetailPath ? (
              "Paused"
            ) : (
              "Add a product detail path to enable checks."
            )}
          </DetailRow>
          <DetailRow label="Live search">
            {capabilities.liveSearch ? (
              <>
                Search parameter <code>{integration.queryParameters.search}</code>
              </>
            ) : integration.queryParameters.search ? (
              "Paused"
            ) : (
              "Add a search parameter to enable live search."
            )}
          </DetailRow>
          <DetailRow label="Schedule">Every {integration.syncIntervalMinutes} minutes</DetailRow>
        </DetailList>
      </Panel>
      <Panel className="divide-y divide-brand-ink/10 px-5 text-sm">
        <div className="space-y-3 py-5">
          <h2 className="font-semibold">
            {isEnabled ? "Pause the connection" : "Resume the connection"}
          </h2>
          <p className="text-brand-ink-muted">
            {isEnabled
              ? "Pausing stops imports and live requests. Your team can still browse the last sync."
              : "Resuming starts a new import and restores configured live checks."}
          </p>
          <button
            type="button"
            className={buttonSecondary}
            disabled={busy}
            onClick={() => void change(false)}
          >
            {busy && !disconnect ? (
              <Spinner />
            ) : isEnabled ? (
              <Pause aria-hidden size={15} />
            ) : (
              <Play aria-hidden size={15} />
            )}
            {isEnabled ? "Pause connection" : "Resume connection"}
          </button>
        </div>
        <div className="space-y-3 py-5">
          <h2 className="font-semibold">Disconnect store</h2>
          <p className="text-brand-ink-muted">
            Permanently delete this connection, its saved credential, imported products, variants
            and sync history from Cortex.
          </p>
          <button
            type="button"
            disabled={busy}
            className={buttonDanger}
            onClick={() => setDisconnect(true)}
          >
            Disconnect store
          </button>
        </div>
      </Panel>
      <Modal
        open={disconnect}
        onClose={() => setDisconnect(false)}
        title="Disconnect this store?"
        description={
          <span className="wrap-anywhere">
            This will permanently delete the connection to {integration.name}, its credential,
            imported products, variants and sync history. Your store will be unchanged.
          </span>
        }
      >
        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            className={buttonSecondary}
            disabled={busy}
            onClick={() => setDisconnect(false)}
          >
            Cancel
          </button>
          <button
            type="button"
            className={buttonDanger}
            disabled={busy}
            onClick={() => void change(true)}
          >
            {busy && <Spinner />} Disconnect and delete
          </button>
        </div>
      </Modal>
    </div>
  );
}
