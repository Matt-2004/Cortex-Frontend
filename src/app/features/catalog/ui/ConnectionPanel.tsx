/**
 * Read-only store connection overview with actions to edit, pause/resume, or
 * disconnect the organization's product catalog integration.
 */
import { useState } from "react";
import { Pencil, Pause, Play } from "lucide-react";
import {
  Badge,
  DetailList,
  DetailRow,
  FormSection,
  Modal,
  Spinner,
  buttonDanger,
  buttonPrimary,
  buttonSecondary,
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
    <div className="max-w-4xl space-y-8">
      <FormSection
        layout="split"
        title="Store connection"
        description="Endpoint, authentication, and sync settings for your connected catalog."
        actions={
          <button type="button" className={buttonPrimary} disabled={busy} onClick={onEdit}>
            <Pencil aria-hidden size={15} /> Edit connection
          </button>
        }
      >
        <div className="min-w-0 wrap-anywhere">
          <DetailList>
            <DetailRow label="Connection" flush>
              {integration.name}
            </DetailRow>
            <DetailRow label="Source" flush>
              {integration.sourceType === "RestApi" ? "REST API" : "JSON feed"}
            </DetailRow>
            <DetailRow label="Base URL" flush>
              <code className="font-receipt text-[13px]">{integration.baseUrl}</code>
            </DetailRow>
            <DetailRow label="Products path" flush>
              <code className="font-receipt text-[13px]">{integration.productsPath}</code>
            </DetailRow>
            <DetailRow label="Authentication" flush>
              {auth.type === "None"
                ? "Public"
                : auth.type === "Bearer"
                  ? "Bearer token"
                  : `API key · ${auth.headerName}`}
              {auth.hasCredentials && <Badge className="ml-2">Credential saved</Badge>}
            </DetailRow>
            <DetailRow label="Pagination" flush>
              {pagination.type === "None"
                ? "Single response"
                : `${pagination.type} · ${pagination.pageSize} per page`}
            </DetailRow>
            <DetailRow label="Live checks" flush>
              {capabilities.liveVerification ? (
                <code className="font-receipt text-[13px]">{integration.productDetailPath}</code>
              ) : integration.productDetailPath ? (
                "Paused"
              ) : (
                "Add a product detail path to enable checks."
              )}
            </DetailRow>
            <DetailRow label="Live search" flush>
              {capabilities.liveSearch ? (
                <>
                  Search parameter{" "}
                  <code className="font-receipt text-[13px]">
                    {integration.queryParameters.search}
                  </code>
                </>
              ) : integration.queryParameters.search ? (
                "Paused"
              ) : (
                "Add a search parameter to enable live search."
              )}
            </DetailRow>
            <DetailRow label="Schedule" flush>
              Every {integration.syncIntervalMinutes} minutes
            </DetailRow>
          </DetailList>
        </div>
      </FormSection>

      <FormSection
        layout="split"
        divided
        title={isEnabled ? "Pause the connection" : "Resume the connection"}
        description={
          isEnabled
            ? "Pausing stops imports and live requests. Your team can still browse the last sync."
            : "Resuming starts a new import and restores configured live checks."
        }
      >
        <div>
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
      </FormSection>

      <FormSection
        layout="split"
        divided
        title="Disconnect store"
        description="Permanently delete this connection, its saved credential, imported products, variants and sync history from Cortex."
      >
        <div>
          <button
            type="button"
            disabled={busy}
            className={buttonDanger}
            onClick={() => setDisconnect(true)}
          >
            Disconnect store
          </button>
        </div>
      </FormSection>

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
