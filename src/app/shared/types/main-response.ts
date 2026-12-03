/**
 * Common response shape (success flag, message, data, status) used by the
 * older auth code and the toast provider.
 */
export interface MainResponse<T> {
  isSuccess: boolean;
  message: string;
  data: T;
  status: number;
}
