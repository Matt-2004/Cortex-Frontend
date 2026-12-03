/**
 * Reads the backend and app URLs from environment variables.
 */
export const BACKEND_API_URL = process.env.NEXT_Backend_URL;

/** Base URL of this Next.js app — required for SSR fetch to /api/... routes */

export const DEFAULT_API_URL = process.env.NEXT_PUBLIC_API_URL;
