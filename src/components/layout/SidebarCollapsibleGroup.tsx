import type { ReactNode } from "react";
import { NavLink, useLocation } from "react-router-dom";

export interface SidebarChildItem {
  label: string;
  path: string;
  icon: ReactNode;
}

interface SidebarCollapsibleGroupProps {
  label: string;
  icon: ReactNode;
  items: SidebarChildItem[];
  expanded: boolean;
  onToggle: () => void;
}

/** Reusable accordion section for the sidebar — used for Purchase, Sales, and Manage so
 *  the expand/collapse, chevron rotation, and active-state logic exist in exactly one place. */
export function SidebarCollapsibleGroup({ label, icon, items, expanded, onToggle }: SidebarCollapsibleGroupProps) {
  const location = useLocation();
  const isGroupActive = items.some(
    (item) => location.pathname === item.path || location.pathname.startsWith(`${item.path}/`)
  );

  return (
    <div>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm transition-colors duration-200 ${
          isGroupActive
            ? "text-slate-950 font-medium bg-[#F7F7F7]"
            : "text-slate-700 hover:bg-[#F5F5F5]"
        }`}
      >
        <span className="text-slate-700">{icon}</span>
        <span className="flex-1 text-left">{label}</span>
        <svg
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          className={`h-3.5 w-3.5 shrink-0 transition-transform duration-200 ${expanded ? "rotate-90" : ""}`}
        >
          <path d="M7.5 5L12.5 10L7.5 15" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {/* grid-rows [0fr -> 1fr] trick: animates height smoothly without measuring pixels in JS */}
      <div className={`grid transition-[grid-template-rows] duration-300 ease-in-out ${expanded ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
        <div className="overflow-hidden">
          <div className="pt-1 pb-1 space-y-1">
            {items.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                className={({ isActive }) =>
                  `flex items-center gap-3 pl-9 pr-4 py-2.5 rounded-xl text-sm transition-colors duration-200 ${
                    isActive
                      ? "text-slate-950 font-medium border-l-2 border-slate-950 bg-[#F7F7F7]"
                      : "text-slate-600 hover:bg-[#F5F5F5]"
                  }`
                }
              >
                <span className="text-slate-700">{item.icon}</span>
                <span>{item.label}</span>
              </NavLink>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}