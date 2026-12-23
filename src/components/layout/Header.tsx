import { useOptionalAuth } from "../../context/AuthContext";
import { GlobalSearch } from "./GlobalSearch";

export function Header({ title, onMenuClick }: { title: string; onMenuClick: () => void }) {
  const { user, logout } = useOptionalAuth() ?? { user: null, logout: async () => undefined };

  return (
    <header className="sticky top-0 z-30 w-full bg-white/80 backdrop-blur-md border-b border-gray-200 shadow-sm">
      <div className="flex items-center gap-3 px-4 lg:px-6 h-14 lg:h-16">
        <button
          type="button"
          onClick={onMenuClick}
          aria-label="Open menu"
          aria-expanded={false}
          aria-controls="mobile-sidebar"
          className="lg:hidden shrink-0 h-10 w-10 flex items-center justify-center rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50"
        >
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" className="h-4 w-4">
            <path d="M4 6H16M4 10H16M4 14H16" strokeWidth="1.75" strokeLinecap="round" />
          </svg>
        </button>

        <div className="flex-1 min-w-0">
          <h1 className="truncate text-base lg:text-lg font-semibold text-gray-900">{title}</h1>
          {user?.organizationName && (
            <p className="hidden sm:block truncate text-xs text-gray-400">{user.organizationName}</p>
          )}
        </div>

        <div className="hidden lg:block lg:w-full lg:max-w-md">
          <GlobalSearch />
        </div>

        <div className="flex items-center gap-2 lg:gap-4 shrink-0">
          <div className="hidden sm:flex flex-col text-right min-w-0">
            <span className="text-sm font-medium text-gray-900 truncate max-w-[140px] lg:max-w-none">{user?.fullName}</span>
            <span className="hidden lg:block text-xs text-gray-400">{user?.role}</span>
          </div>
          <button
            onClick={logout}
            className="px-3 py-1.5 rounded-lg border border-gray-300 text-sm text-white bg-gray-900 hover:bg-black transition-colors shrink-0"
          >
            Logout
          </button>
        </div>
      </div>

      <div className="px-4 pb-3 lg:hidden">
        <GlobalSearch />
      </div>
    </header>
  );
}
