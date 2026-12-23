import { useState } from "react";

export interface OneTimeCredential {
  customerName: string;
  username: string;
  temporaryPassword: string;
}

export function OneTimeCredentialModal({
  credential,
  onClose,
}: {
  credential: OneTimeCredential;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(
      `Login: ${credential.username}\nTemporary password: ${credential.temporaryPassword}`
    );
    setCopied(true);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-3 py-4 sm:px-4">
      <div className="max-h-[calc(100vh-2rem)] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-5 shadow-xl sm:p-6">
        <h2 className="text-lg font-bold text-slate-950">Customer Access Issued</h2>
        <p className="mt-1 text-sm text-slate-600 break-words">{credential.customerName}</p>
        <div className="mt-4 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Login</div>
            <div className="select-all break-all font-mono text-sm text-slate-950">{credential.username}</div>
          </div>
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Temporary password</div>
            <div className="select-all break-all font-mono text-sm text-slate-950">{credential.temporaryPassword}</div>
          </div>
        </div>
        <div className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-800">
          This password is shown only once
        </div>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={copy}
            className="rounded-xl border border-slate-300 px-4 py-2.5 font-semibold text-slate-700"
          >
            {copied ? "Copied" : "Copy Credentials"}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-slate-950 px-4 py-2.5 font-semibold text-white"
          >
            I have saved these credentials
          </button>
        </div>
      </div>
    </div>
  );
}
