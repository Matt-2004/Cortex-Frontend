/**
 * Adds Cortex's extra fields (Google sign-in summary and ID token) to
 * NextAuth's session types.
 */
import "next-auth";

declare module "next-auth" {
  interface Session {
    authSummary?: {
      provider?: string;
      type: "oidc";
      providerAccountId?: string;
      tokenType?: string;
      scope?: string;
      expiresAt?: number;
      hasAccessToken?: boolean;
      hasRefreshToken?: boolean;
      hasIdToken?: boolean;
    };
    /** Google ID token, sent to authApi.googleSession after Google sign-in. */
    idToken?: string;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    provider?: string;
    providerAccountId?: string;
    tokenType?: string;
    scope?: string;
    expiresAt?: number;
    hasAccessToken?: boolean;
    hasRefreshToken?: boolean;
    hasIdToken?: boolean;
    idToken?: string;
  }
}
