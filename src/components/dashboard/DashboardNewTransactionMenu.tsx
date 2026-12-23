import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

const OPTIONS: { label: string; to: string }[] = [
  { label: "New Purchase", to: "/purchase/add-stock" },
  { label: "New Sale", to: "/sales/manual" },
];

/**
 * Small self-contained accessible menu. Deliberately not using a menu library:
 * keyboard (Escape), outside-click, and navigation all close it.
 */
export function DashboardNewTransactionMenu() {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) return;

    function handleOutsideClick(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  function handleSelect(to: string) {
    setOpen(false);
    navigate(to);
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="min-h-[40px] rounded-lg bg-gray-900 px-4 text-sm font-medium text-white transition hover:bg-black"
      >
        + New Transaction
      </button>

      {open && (
        <div
          role="menu"
          aria-label="New transaction"
          className="absolute right-0 top-full z-30 mt-2 w-48 rounded-lg border border-gray-200 bg-white py-1 shadow-lg"
        >
          {OPTIONS.map((option) => (
            <button
              key={option.to}
              type="button"
              role="menuitem"
              onClick={() => handleSelect(option.to)}
              className="block min-h-[40px] w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-50"
            >
              {option.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}