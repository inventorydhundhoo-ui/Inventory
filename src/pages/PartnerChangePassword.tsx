import { useRef, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { PasswordInput } from "../components/common/PasswordInput";
import { useAuth } from "../context/AuthContext";
import { PASSWORD_POLICY_TEXT, strongPasswordError } from "../lib/passwordPolicy";
import { authService } from "../services/authService";

function requestErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    if (!error.response) return "Unable to reach the server. Please try again.";
    return error.response.data?.error ?? "Unable to change password. Please try again.";
  }
  return "Unable to change password. Please try again.";
}

export default function PartnerChangePassword() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const { user, clearAuthentication } = useAuth();
  const navigate = useNavigate();

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submittingRef.current) return;
    setError("");
    if (!currentPassword) {
      setError("Current temporary password is required.");
      return;
    }
    const policyError = strongPasswordError(newPassword);
    if (policyError) {
      setError(policyError);
      return;
    }
    if (newPassword === currentPassword) {
      setError("New password must be different from the current password.");
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setError("New passwords do not match.");
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    try {
      await authService.changePartnerPassword({ currentPassword, newPassword, confirmNewPassword });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
      clearAuthentication();
      navigate("/login", {
        replace: true,
        state: { message: "Password changed successfully. Sign in using your new password." },
      });
    } catch (requestError) {
      setError(requestErrorMessage(requestError));
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 sm:py-12">
      <form
        onSubmit={submit}
        className="mx-auto w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"
      >
        <h1 className="text-2xl font-bold text-slate-950">Set Your New Password</h1>
        <p className="mt-2 break-words text-sm text-slate-600">
          {user?.fullName ? `${user.fullName}, ` : ""}replace the temporary password before using the customer portal.
        </p>

        {error && <div role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}

        <div className="mt-5 space-y-4">
          <div>
            <label htmlFor="current-temporary-password" className="block text-sm font-medium text-slate-900">
              Current Temporary Password
            </label>
            <PasswordInput
              id="current-temporary-password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              required
              autoComplete="current-password"
              autoFocus
              disabled={submitting}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 outline-none focus:ring-2 focus:ring-slate-200"
            />
          </div>
          <div>
            <label htmlFor="new-partner-password" className="block text-sm font-medium text-slate-900">New Password</label>
            <PasswordInput
              id="new-partner-password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              required
              minLength={12}
              autoComplete="new-password"
              disabled={submitting}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 outline-none focus:ring-2 focus:ring-slate-200"
            />
          </div>
          <div>
            <label htmlFor="confirm-partner-password" className="block text-sm font-medium text-slate-900">Confirm New Password</label>
            <PasswordInput
              id="confirm-partner-password"
              value={confirmNewPassword}
              onChange={(event) => setConfirmNewPassword(event.target.value)}
              required
              minLength={12}
              autoComplete="new-password"
              disabled={submitting}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 outline-none focus:ring-2 focus:ring-slate-200"
            />
          </div>
        </div>

        <p className="mt-4 text-xs leading-relaxed text-slate-500">{PASSWORD_POLICY_TEXT}</p>
        <button
          type="submit"
          disabled={submitting}
          className="mt-6 w-full rounded-xl bg-slate-950 py-3 font-semibold text-white disabled:opacity-50"
        >
          {submitting ? "Changing Password..." : "Change Password"}
        </button>
      </form>
    </main>
  );
}
