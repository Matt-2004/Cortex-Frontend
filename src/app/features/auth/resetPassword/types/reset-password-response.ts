/**
 * Type of the response after setting a new password (older MainResponse
 * shape).
 */
import { MainResponse } from "@/app/shared/types/main-response";

export interface ResetPasswordResponse extends MainResponse<null> {}
