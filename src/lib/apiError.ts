import axios from "axios";

type ApiErrorBody = { error?: string; message?: string };

export function apiErrorMessage(error: unknown, fallback: string): string {
  if (!axios.isAxiosError<ApiErrorBody>(error)) return fallback;
  return error.response?.data?.error ?? error.response?.data?.message ?? fallback;
}

// Compatibility name used by existing pages.
export const getApiErrorMessage = apiErrorMessage;
