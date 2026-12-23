export type AuthRole = "PLATFORM_ADMIN" | "ADMIN" | "TRADING_PARTNER";

export interface AuthUser {
  id: string;
  username: string;
  email: string;
  fullName: string;
  role: AuthRole | string;
  mustChangePassword: boolean;
  tradingPartnerId?: string | null;
  organizationId?: string;
  organizationSlug?: string;
  organizationName?: string;
}

export interface LoginPayload { usernameOrEmail: string; password: string; }
export type PartnerLoginStage = "NOT_FOUND" | "NOT_ALLOWED" | "FIRST_TIME_SETUP" | "EXISTING_ACCOUNT";
export interface PartnerCheckEmailPayload { email: string; }
export interface PartnerCheckEmailResponse { stage: PartnerLoginStage; email?: string; }
export interface PartnerSetupPasswordPayload { email: string; password: string; confirmPassword: string; }
export interface PartnerChangePasswordPayload { currentPassword: string; newPassword: string; confirmNewPassword: string; }
export type PartnerForgotPasswordStage = "ELIGIBLE" | "NOT_ELIGIBLE";
export interface PartnerForgotPasswordCheckPayload { email: string; }
export interface PartnerForgotPasswordCheckResponse { stage: PartnerForgotPasswordStage; email?: string; }
export interface PartnerForgotPasswordResetPayload { email: string; newPassword: string; confirmPassword: string; }
