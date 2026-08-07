import { useAuth } from "../../context/AuthContext";
import { GlobalSearch } from "./GlobalSearch";

export function Header({ title }: { title: string }) {
  const { user, logout } = useAuth();

  return (
    <header className="h-16 w-full sticky top-0 z-50 bg-white/80 backdrop-blur-md border-b border-gray-200 flex justify-between items-center px-6 gap-6 shadow-sm">
      <h1 className="text-lg font-semibold text-gray-900 shrink-0">{title}</h1>

      <GlobalSearch />

      <div className="flex items-center gap-4 shrink-0">
        <div className="flex flex-col text-right">
          <span className="text-sm font-medium text-gray-900">{user?.fullName}</span>
          <span className="text-xs text-gray-400">{user?.role}</span>
        </div>
        <button
          onClick={logout}
          className="px-3 py-1.5 rounded-lg border border-gray-300 text-sm text-white bg-gray-900 hover:bg-black transition-colors"
        >
          Logout
        </button>
      </div>
    </header>
  );
}