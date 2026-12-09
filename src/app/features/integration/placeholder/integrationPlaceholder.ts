/**
 * Everything on the Integration page that stands in for backend data.
 *
 * The backend can't generate embed codes or check installations yet, so the
 * page shows an example snippet and a fixed status. Keeping every stand-in
 * here means the real integration replaces this one file's callers, not the
 * page design. Nothing here is a real URL, key or identifier.
 */
import type { ConnectionState } from "../types/integration.types";

/**
 * An illustrative snippet. The `YOUR_…` values are deliberately not URLs or
 * keys, so a copied example can't look like it works.
 */
export const EXAMPLE_EMBED_SNIPPET = `<!-- Cortex assistant (example only: not a working code yet) -->
<script
  src="YOUR_CORTEX_WIDGET_URL"
  data-site-key="YOUR_SITE_KEY"
  async
></script>`;

/** Until the backend can detect installations, nothing is ever detected. */
export const PLACEHOLDER_CONNECTION_STATE: ConnectionState = "not_installed";

/** False until the backend offers a verification endpoint. */
export const VERIFICATION_AVAILABLE = false;
