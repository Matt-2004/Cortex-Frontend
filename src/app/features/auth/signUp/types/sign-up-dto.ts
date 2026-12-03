/**
 * Shape of the sign-up request data from the older auth code: username, first
 * and last name, email and password.
 */
export interface SignUpDTO {
  username: string;
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  confirmPassword: string;
}
