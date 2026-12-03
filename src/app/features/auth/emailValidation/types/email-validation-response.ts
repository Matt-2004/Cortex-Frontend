/**
 * Type of the response after sending a reset or verification email (older
 * MainResponse shape).
 */
import { MainResponse } from "@/app/shared/types/main-response";

export interface EmailValidationResponse extends MainResponse<null> {}
