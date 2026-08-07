export interface AuthUser {
  id: string;
  username: string;
  email: string;
  fullName: string;
  role: string;
}

export interface LoginPayload {
  usernameOrEmail: string;
  password: string;
}