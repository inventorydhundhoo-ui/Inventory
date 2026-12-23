import { useState } from "react";
import { PasswordInput } from "../common/PasswordInput";
import type { TemporaryPasswordRequest, TradingPartner } from "../../types/tradingPartner";
import { PASSWORD_POLICY_TEXT, strongPasswordError } from "../../lib/passwordPolicy";

export type CredentialOperation = "allow" | "reset";

export function TemporaryCredentialModal({
  partner,
  operation,
  submitting,
  serverError,
  onCancel,
  onSubmit,
}: {
  partner: TradingPartner;
  operation: CredentialOperation;
  submitting: boolean;
  serverError: string;
  onCancel: () => void;
  onSubmit: (request: TemporaryPasswordRequest) => void;
}) {
  const [mode, setMode] = useState<"generated" | "manual">("generated");
  const [manualPassword, setManualPassword] = useState("");
  const [validationError, setValidationError] = useState("");

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    if (mode === "manual") {
      const policyError = strongPasswordError(manualPassword);
      if (policyError) {
        setValidationError(policyError);
        return;
      }
    }
    setValidationError("");
    onSubmit(mode === "manual" ? { temporaryPassword: manualPassword } : {});
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-3 py-4 sm:px-4">
      <form
        aria-label={operation === "allow" ? "Issue customer access" : "Reset temporary password"}
        onSubmit={submit}
        className="max-h-[calc(100vh-2rem)] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-5 shadow-xl sm:p-6"
      >
        <h2 className="text-lg font-bold text-slate-950">
          {operation === "allow" ? "Issue Customer Access" : "Reset Temporary Password"}
        </h2>
        <div className="mt-3 rounded-xl bg-slate-50 p-3 text-sm min-w-0">
          <div className="font-semibold text-slate-900 break-words">{partner.name}</div>
          <div className="text-slate-600 break-all">{partner.email}</div>
        </div>

        <fieldset className="mt-5 space-y-3" disabled={submitting}>
          <legend className="text-sm font-semibold text-slate-900">Temporary password</legend>
          <label className="mt-2 flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-3">
            <input
              type="radio"
              name="credential-mode"
              value="generated"
              checked={mode === "generated"}
              onChange={() => setMode("generated")}
              className="mt-1"
            />
            <span>
              <span className="block text-sm font-semibold text-slate-900">Generate Secure Password</span>
              <span className="block text-xs text-slate-500">Generated securely by the server.</span>
            </span>
          </label>
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-3">
            <input
              type="radio"
              name="credential-mode"
              value="manual"
              checked={mode === "manual"}
              onChange={() => setMode("manual")}
              className="mt-1"
            />
            <span className="text-sm font-semibold text-slate-900">Manual Temporary Password</span>
          </label>
        </fieldset>

        {mode === "manual" && (
          <div className="mt-4">
            <label htmlFor="manual-temporary-password" className="block text-sm font-medium text-slate-900">
              Temporary password
            </label>
            <PasswordInput
              id="manual-temporary-password"
              value={manualPassword}
              onChange={(event) => setManualPassword(event.target.value)}
              autoComplete="new-password"
              disabled={submitting}
              autoFocus
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 outline-none focus:ring-2 focus:ring-slate-200"
            />
          </div>
        )}

        <p className="mt-3 text-xs leading-relaxed text-slate-500">{PASSWORD_POLICY_TEXT}</p>
        {(validationError || serverError) && (
          <div role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {validationError || serverError}
          </div>
        )}

        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="rounded-xl border border-slate-300 px-4 py-2.5 font-semibold text-slate-700 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-xl bg-slate-950 px-4 py-2.5 font-semibold text-white disabled:opacity-50"
          >
            {submitting ? "Issuing..." : operation === "allow" ? "Issue Access" : "Reset Password"}
          </button>
        </div>
      </form>
    </div>
  );
}
