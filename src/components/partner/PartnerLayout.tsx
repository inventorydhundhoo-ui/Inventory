import { useState } from "react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../../context/AuthContext";
import { ChangePasswordModal } from "./ChangePasswordModal";
import { partnerPortalSettingsService } from "../../services/partnerPortalSettingsService";
import dhundhooLogo from "../../assets/dhundhoo-logo.png";

// Minimal, separate shell for the Trading Partner portal — deliberately does
// not reuse AppLayout/Sidebar, which are Admin-only navigation (spec §16).
export function PartnerLayout({ title, children }: { title: string; children: ReactNode }) {
  const { user, logout } = useAuth();
  const [showChangePassword, setShowChangePassword] = useState(false);

  // Cached for 5 minutes — greeting/support rarely change, and PartnerLayout
  // wraps every partner page, so this avoids refetching on every navigation.
  const { data: portalSettings } = useQuery({
    queryKey: ["partner-portal-settings"],
    queryFn: partnerPortalSettingsService.get,
    staleTime: 5 * 60 * 1000,
  });

  const greetingName = user?.fullName?.trim() || "Partner";
  const greetingMessage = portalSettings?.greetingMessage?.trim();
  const supportEmail = portalSettings?.supportEmail?.trim();
  const supportPhone = portalSettings?.supportPhone?.trim();
  const supportAddress = portalSettings?.supportAddress?.trim();
  const hasSupportDetails = Boolean(supportEmail || supportPhone || supportAddress);

  // Small inline stroke icons matching the existing Sidebar.tsx icon convention
  // (viewBox 0 0 20 20, stroke=currentColor, strokeWidth 1.75) — no icon library installed.
  const icons = {
    mail: (
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" className="h-4 w-4">
        <path d="M4 6h12v8H4V6Z" strokeWidth="1.75" strokeLinejoin="round" />
        <path d="M4 6l6 5 6-5" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
    phone: (
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" className="h-4 w-4">
        <path
          d="M6.5 4h1.7l1 2.6-1.4 1.4a7.5 7.5 0 0 0 3.7 3.7l1.4-1.4 2.6 1v1.7a1.6 1.6 0 0 1-1.7 1.6C9.3 14.2 5.8 10.7 5 6.2A1.6 1.6 0 0 1 6.5 4Z"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
    pin: (
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" className="h-4 w-4">
        <path d="M10 17s5-4.5 5-8.5A5 5 0 0 0 5 8.5C5 12.5 10 17 10 17Z" strokeWidth="1.75" strokeLinejoin="round" />
        <circle cx="10" cy="8.5" r="1.75" strokeWidth="1.75" />
      </svg>
    ),
    info: (
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" className="h-4 w-4">
        <circle cx="10" cy="10" r="7" strokeWidth="1.75" />
        <path d="M10 9v4.5" strokeWidth="1.75" strokeLinecap="round" />
        <path d="M10 6.75h.01" strokeWidth="1.75" strokeLinecap="round" />
      </svg>
    ),
  };

  return (
    <div className="min-h-screen bg-[#F7F7F7] flex flex-col lg:flex-row">
      <aside className="w-full lg:w-[280px] lg:min-h-screen bg-white border-b lg:border-b-0 lg:border-r border-[#E5E7EB] px-6 py-8 flex flex-col items-center gap-5">
        <Link to="/partner" className="w-full flex justify-center">
          <img
            src={dhundhooLogo}
            alt="Dhundhoo logo"
            className="max-h-[88px] w-full object-contain"
          />
        </Link>

        <div className="w-full text-center">
          <div className="text-lg font-bold text-slate-950">HI! {greetingName.toUpperCase()}</div>
          {greetingMessage && (
            <p className="mt-2 text-sm text-slate-500 leading-relaxed text-left break-words">
              {greetingMessage}
            </p>
          )}
        </div>

        {hasSupportDetails ? (
          <div className="w-full rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] p-4 text-sm text-left">
            {supportEmail && (
              <div className="flex items-start gap-3 pb-3 border-b border-slate-200 min-w-0">
                <span className="shrink-0 text-slate-400 mt-0.5">{icons.mail}</span>
                <a
                  href={`mailto:${supportEmail}`}
                  className="text-slate-900 font-medium hover:underline break-words min-w-0"
                >
                  {supportEmail}
                </a>
              </div>
            )}
            {supportPhone && (
              <div
                className={`flex items-start gap-3 py-3 min-w-0 ${
                  supportAddress ? "border-b border-slate-200" : ""
                } ${supportEmail ? "" : "pt-0"}`}
              >
                <span className="shrink-0 text-slate-400 mt-0.5">{icons.phone}</span>
                <a href={`tel:${supportPhone}`} className="text-slate-900 font-medium hover:underline">
                  {supportPhone}
                </a>
              </div>
            )}
            {supportAddress && (
              <div className={`flex items-start gap-3 min-w-0 ${supportEmail || supportPhone ? "pt-3" : ""}`}>
                <span className="shrink-0 text-slate-400 mt-0.5">{icons.pin}</span>
                <span className="text-slate-900 font-medium whitespace-pre-line break-words min-w-0">
                  {supportAddress}
                </span>
              </div>
            )}
          </div>
        ) : (
          <div className="w-full rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] p-4 text-sm text-left text-slate-500">
            Support information is currently unavailable.
          </div>
        )}

        <div className="w-full text-left">
          <div className="flex items-center gap-2">
            <span className="shrink-0 text-slate-400">{icons.info}</span>
            <span className="text-sm font-semibold text-slate-900">Need help?</span>
          </div>
          <p className="mt-1 text-xs text-slate-400 leading-relaxed">
            Our support team is here to help with questions about your batches or account access.
          </p>
        </div>

        <div className="hidden lg:block flex-1" />

        <p className="hidden lg:block text-[11px] text-slate-300">
          {user?.organizationName ?? "Dhundhoo"} Inventory Management
        </p>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="bg-white border-b border-[#E5E7EB] px-4 sm:px-6 py-4 flex flex-wrap items-center justify-end gap-3 sm:gap-4">
          <button
            onClick={() => setShowChangePassword(true)}
            className="text-sm font-semibold text-slate-700 hover:text-slate-950"
          >
            Change Password
          </button>
          <button
            onClick={logout}
            className="text-sm font-semibold text-slate-700 hover:text-slate-950"
          >
            Logout
          </button>
        </header>
        {showChangePassword && (
          <ChangePasswordModal onClose={() => setShowChangePassword(false)} />
        )}
        <main className="px-3 py-4 sm:px-4 sm:py-5 md:px-5 lg:px-6 lg:py-6 w-full max-w-[1600px] space-y-4 lg:space-y-6">
          {title && <h1 className="text-xl font-bold text-slate-900">{title}</h1>}
          {children}
        </main>
      </div>
    </div>
  );
}