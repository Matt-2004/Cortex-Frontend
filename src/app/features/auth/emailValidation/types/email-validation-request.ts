/**
 * Types for the email form: which kind it is (verification or password reset)
 * and the email it sends.
 */
export type EmailValidationVariant = "verification" | "reset-password";

export interface EmailValidationRequest {
  email: string;
}
