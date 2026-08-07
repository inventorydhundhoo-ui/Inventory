import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import dhundhooLogo from "../assets/dhundhoo-logo.png";

export default function Login() {
  const [usernameOrEmail, setUsernameOrEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await login({ usernameOrEmail, password });
      navigate("/dashboard");
    } catch {
      setError("Invalid username or password");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F7F7F7] px-4 py-10">
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-[#E5E7EB] rounded-3xl shadow-sm p-8 w-full max-w-[360px] space-y-6"
      >
        <div className="flex flex-col items-center gap-3 mb-4">
          <div className="w-[110px] h-[110px] flex items-center justify-center rounded-2xl bg-white border border-gray-200 p-3">
            <img src={dhundhooLogo} alt="Dhundhoo logo" className="max-h-[72px] max-w-full object-contain" />
          </div>
          <div className="text-center">
            <div className="font-semibold text-xl text-slate-950">DHUNDHOO</div>
            <div className="text-[11px] tracking-[0.22em] uppercase text-slate-500 mt-1">
              Inventory Management
            </div>
          </div>
        </div>

        {error && (
          <div className="bg-red-50 text-red-700 text-sm px-3 py-2 rounded">{error}</div>
        )}

        <div>
          <label className="block text-sm font-medium mb-1 text-slate-900">Username or Email</label>
          <input
            type="text"
            value={usernameOrEmail}
            onChange={(e) => setUsernameOrEmail(e.target.value)}
            required
            className="w-full border border-[#D1D5DB] bg-white text-slate-900 rounded-xl px-3 py-2 outline-none placeholder:text-slate-400 focus:border-slate-600 focus:ring-2 focus:ring-slate-200"
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-1 text-slate-900">Password</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="w-full border border-[#D1D5DB] bg-white text-slate-900 rounded-xl px-3 py-2 outline-none placeholder:text-slate-400 focus:border-slate-600 focus:ring-2 focus:ring-slate-200"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full bg-slate-950 text-white rounded-xl py-3 font-semibold hover:bg-slate-800 transition-colors disabled:opacity-50"
        >
          {submitting ? "Signing in..." : "Sign In"}
        </button>
      </form>
    </div>
  );
}