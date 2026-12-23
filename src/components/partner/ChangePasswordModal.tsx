import { useState } from "react";
import axios from "axios";
import { authService } from "../../services/authService";
import { useAuth } from "../../context/AuthContext";
import { PasswordInput } from "../common/PasswordInput";
import { useNavigate } from "react-router-dom";
import { PASSWORD_POLICY_TEXT, strongPasswordError } from "../../lib/passwordPolicy";

function extractError(requestError: unknown, fallback: string): string {
  if (axios.isAxiosError(requestError)) {
    if (!requestError.response) return "Unable to reach the server. Check the API or proxy configuration.";
    return requestError.response.data?.error || fallback;
  }
  return fallback;
}

export function ChangePasswordModal({ onClose }: { onClose: () => void }) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { clearAuthentication } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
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
      setError(extractError(requestError, "Unable to change password. Please try again."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 px-3 py-4 sm:px-4">
      <form
        onSubmit={handleSubmit}
        className="max-h-[calc(100vh-2rem)] overflow-y-auto bg-white rounded-2xl shadow-lg p-5 sm:p-6 w-full max-w-[380px] space-y-4"
      >
        <h2 className="text-lg font-bold text-slate-900">Change Password</h2>

        {error && (
          <div className="bg-red-50 text-red-700 text-sm px-3 py-2 rounded">{error}</div>
        )}

        <div>
          <label htmlFor="modal-current-password" className="block text-sm font-medium mb-1 text-slate-900">Current Password</label>
          <PasswordInput
            id="modal-current-password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            required
            autoComplete="current-password"
            className="w-full border border-[#D1D5DB] bg-white text-slate-900 rounded-xl px-3 py-2 outline-none focus:border-slate-600 focus:ring-2 focus:ring-slate-200"
          />
        </div>
        <div>
          <label htmlFor="modal-new-password" className="block text-sm font-medium mb-1 text-slate-900">New Password</label>
          <PasswordInput
            id="modal-new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
            minLength={12}
            autoComplete="new-password"
            className="w-full border border-[#D1D5DB] bg-white text-slate-900 rounded-xl px-3 py-2 outline-none focus:border-slate-600 focus:ring-2 focus:ring-slate-200"
          />
        </div>
        <div>
          <label htmlFor="modal-confirm-password" className="block text-sm font-medium mb-1 text-slate-900">Confirm New Password</label>
          <PasswordInput
            id="modal-confirm-password"
            value={confirmNewPassword}
            onChange={(e) => setConfirmNewPassword(e.target.value)}
            required
            minLength={12}
            autoComplete="new-password"
            className="w-full border border-[#D1D5DB] bg-white text-slate-900 rounded-xl px-3 py-2 outline-none focus:border-slate-600 focus:ring-2 focus:ring-slate-200"
          />
        </div>

        <p className="text-xs text-slate-500">
          {PASSWORD_POLICY_TEXT} Changing your password will sign you out; customer access remains allowed.
        </p>

        <div className="flex flex-col-reverse gap-3 sm:flex-row">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="flex-1 border border-[#D1D5DB] text-slate-700 rounded-xl py-2.5 font-semibold hover:bg-gray-50 transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="flex-1 bg-slate-950 text-white rounded-xl py-2.5 font-semibold hover:bg-slate-800 transition-colors disabled:opacity-50"
          >
            {submitting ? "Changing..." : "Change Password"}
          </button>
        </div>
      </form>
    </div>
  );
}
