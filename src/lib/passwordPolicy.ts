export const PASSWORD_POLICY_TEXT =
  "At least 12 characters with uppercase, lowercase, a number, and a special character.";

export function strongPasswordError(password: string): string | null {
  if (password.length < 12) return PASSWORD_POLICY_TEXT;
  if (!/[A-Z]/.test(password)) return PASSWORD_POLICY_TEXT;
  if (!/[a-z]/.test(password)) return PASSWORD_POLICY_TEXT;
  if (!/[0-9]/.test(password)) return PASSWORD_POLICY_TEXT;
  if (!/[^A-Za-z0-9]/.test(password)) return PASSWORD_POLICY_TEXT;
  return null;
}
