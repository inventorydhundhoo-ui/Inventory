import { useState } from "react";
import axios from "axios";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import dhundhooLogo from "../assets/dhundhoo-logo.png";
import { PasswordInput } from "../components/common/PasswordInput";

const ROLE_HOME: Record<string, string> = {
  PLATFORM_ADMIN: "/platform/organizations",
  ADMIN: "/dashboard",
  TRADING_PARTNER: "/partner",
};

function destinationFor(user: { role: string; mustChangePassword?: boolean }): string | undefined {
  if (user.role === "TRADING_PARTNER" && user.mustChangePassword) {
    return "/partner/change-password";
  }
  return ROLE_HOME[user.role];
}

function loginError(error: unknown): string {
  if (axios.isAxiosError(error) && !error.response) {
    return "Unable to reach the server. Check the API or proxy configuration.";
  }
  return "Invalid username/email or password";
}

export default function Login() {
  const [usernameOrEmail, setUsernameOrEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { login, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const successMessage = (location.state as { message?: string } | null)?.message;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const user = await login({ usernameOrEmail: usernameOrEmail.trim(), password });
      const destination = destinationFor(user);
      if (!destination) {
        await logout();
        setError("This account role is not supported.");
        return;
      }
      navigate(destination, { replace: true });
    } catch (requestError) {
      setError(loginError(requestError));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F7F7F7] px-4 py-10">
      <form onSubmit={handleSubmit} className="bg-white border border-[#E5E7EB] rounded-3xl shadow-sm p-6 sm:p-8 w-full max-w-[360px] space-y-6">
        <div className="flex flex-col items-center gap-3 mb-4">
          <div className="w-[110px] h-[110px] flex items-center justify-center rounded-2xl bg-white border border-gray-200 p-3">
            <img src={dhundhooLogo} alt="Dhundhoo logo" className="max-h-[72px] max-w-full object-contain" />
          </div>
          <div className="text-center">
            <div className="font-semibold text-xl text-slate-950">DHUNDHOO</div>
            <div className="text-[11px] tracking-[0.22em] uppercase text-slate-500 mt-1">Inventory Management</div>
          </div>
        </div>
        {error && <div role="alert" className="bg-red-50 text-red-700 text-sm px-3 py-2 rounded">{error}</div>}
        {successMessage && !error && (
          <div role="status" className="bg-green-50 text-green-700 text-sm px-3 py-2 rounded">
            {successMessage}
          </div>
        )}
        <div>
          <label htmlFor="login-identity" className="block text-sm font-medium mb-1 text-slate-900">Username or Email</label>
          <input id="login-identity" value={usernameOrEmail} onChange={(event) => setUsernameOrEmail(event.target.value)} required autoComplete="username" className="w-full border border-[#D1D5DB] rounded-xl px-3 py-2 outline-none focus:border-slate-600 focus:ring-2 focus:ring-slate-200" />
        </div>
        <div>
          <label htmlFor="login-password" className="block text-sm font-medium mb-1 text-slate-900">Password</label>
          <PasswordInput id="login-password" value={password} onChange={(event) => setPassword(event.target.value)} required autoComplete="current-password" className="w-full border border-[#D1D5DB] rounded-xl px-3 py-2 outline-none focus:border-slate-600 focus:ring-2 focus:ring-slate-200" />
        </div>
        <button type="submit" disabled={submitting} className="w-full bg-slate-950 text-white rounded-xl py-3 font-semibold hover:bg-slate-800 disabled:opacity-50">
          {submitting ? "Signing in..." : "Login"}
        </button>
      </form>
    </div>
  );
}
