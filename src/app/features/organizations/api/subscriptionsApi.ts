/**
 * Browser client for the Cortex plans and subscriptions API, via our
 * /api/plans and /api/organizations/{id}/subscription/* proxies. Every method
 * throws `ApiError` on failure; pass it to useApiErrorHandler.
 *
 * Checkout and the portal only return the Stripe URL; the caller sends the
 * browser there.
 */

import { apiRequest } from "@/app/shared/utils/API/apiClient";
import type {
  BillingRedirectDto,
  PlanDto,
  StartCheckoutRequest,
  SubscriptionDto,
} from "../types/subscription.types";

const subscription = (organizationId: string) =>
  `/api/organizations/${encodeURIComponent(organizationId)}/subscription`;

const PLANS_CACHE_TTL_MS = 5 * 60 * 1000;
let cachedPlans: { data: PlanDto[]; expiresAt: number } | null = null;
let inFlightPlans: Promise<PlanDto[]> | null = null;

function loadPlans(): Promise<PlanDto[]> {
  if (cachedPlans && Date.now() < cachedPlans.expiresAt) {
    return Promise.resolve(cachedPlans.data);
  }
  if (!inFlightPlans) {
    // Do not bind a single caller's AbortSignal to the shared in-flight request,
    // so React Strict Mode's unmount/remount reuses the one request instead of
    // aborting and firing a duplicate hit to /api/plans.
    inFlightPlans = apiRequest<PlanDto[]>("/api/plans")
      .then((data) => {
        cachedPlans = { data, expiresAt: Date.now() + PLANS_CACHE_TTL_MS };
        return data;
      })
      .finally(() => {
        inFlightPlans = null;
      });
  }
  return inFlightPlans;
}

export const subscriptionsApi = {
  /** The plan catalog, in display order. Public: no session needed. */
  plans: (signal?: AbortSignal): Promise<PlanDto[]> => {
    const request = loadPlans();
    if (!signal) return request;
    if (signal.aborted) {
      return Promise.reject(new DOMException("Aborted", "AbortError"));
    }
    return new Promise<PlanDto[]>((resolve, reject) => {
      const onAbort = () =>
        reject(new DOMException("Aborted", "AbortError"));
      signal.addEventListener("abort", onAbort, { once: true });
      request.then(
        (data) => {
          signal.removeEventListener("abort", onAbort);
          resolve(data);
        },
        (err) => {
          signal.removeEventListener("abort", onAbort);
          reject(err);
        },
      );
    });
  },

  /** The organization's plan, status and usage. 403 for plain members. */
  get: (organizationId: string, signal?: AbortSignal) =>
    apiRequest<SubscriptionDto>(subscription(organizationId), {
      auth: true,
      signal,
    }),

  /**
   * Owners only. 200 → { url } for Stripe Checkout. 400 free plan |
   * 404 unknown plan | 409 already subscribed (use the portal instead).
   */
  startCheckout: (organizationId: string, body: StartCheckoutRequest) =>
    apiRequest<BillingRedirectDto>(`${subscription(organizationId)}/checkout`, {
      method: "POST",
      body,
      auth: true,
    }),

  /**
   * Owners only. 200 → { url } for the Stripe customer portal. 404 when the
   * organization has never checked out.
   */
  openPortal: (organizationId: string) =>
    apiRequest<BillingRedirectDto>(`${subscription(organizationId)}/portal`, {
      method: "POST",
      auth: true,
    }),
};
