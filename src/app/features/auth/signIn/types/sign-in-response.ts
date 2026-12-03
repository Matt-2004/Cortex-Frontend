/**
 * Types for sign-in responses and session tokens from the older auth code.
 */
import { MainResponse } from "@/app/shared/types/main-response";

export interface Tokens {
  accessToken: string;
  refreshToken: string;
}

export interface LoginDTO {
  usernameOrEmail: string;
  password: string;
}

export interface SignInResponse extends MainResponse<Tokens | null> {}
