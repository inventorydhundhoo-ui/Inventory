import { useEffect, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import dhundhooLogo from "../../assets/dhundhoo-logo.png";
import { SidebarCollapsibleGroup, type SidebarChildItem } from "./SidebarCollapsibleGroup";

// Every icon below is unchanged from the original flat Sidebar.tsx — only where each
// item lives in the tree has moved, not its icon or its path.
const icons = {
  dashboard: (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" className="h-4 w-4">
      <path d="M4 14V6M8 14V9M12 14V11M16 14V7" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  ),
  inventory: (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" className="h-4 w-4">
      <path d="M4 7.5L10 4.5L16 7.5V14.5L10 17.5L4 14.5V7.5Z" strokeWidth="1.75" strokeLinejoin="round" />
      <path d="M4 7.5L10 10.5L16 7.5" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  ),
  purchase: (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" className="h-4 w-4">
      <path d="M5 7H16L15 13H8L5 7Z" strokeWidth="1.75" strokeLinejoin="round" />
      <path d="M7 13H8.5M12 13H13.5" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  ),
  addStock: (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" className="h-4 w-4">
      <path d="M10 5V15M5 10H15" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  purchaseReturn: (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" className="h-4 w-4">
      <path d="M12 7H5L6 13H13L12 7Z" strokeWidth="1.75" strokeLinejoin="round" />
      <path d="M9 4L5 7L9 10" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  sales: (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" className="h-4 w-4">
      <path d="M4 12L8 8L12 12L16 8" strokeWidth="1.75" strokeLinecap="round" />
      <path d="M4 16H16" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  ),
  manualSale: (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" className="h-4 w-4">
      <path d="M10 5V15M5 10H15" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  salesReturn: (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" className="h-4 w-4">
      <path d="M4 8L8 12L12 8L16 12" strokeWidth="1.75" strokeLinecap="round" />
      <path d="M4 16H16" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  ),
  tradingPartners: (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" className="h-4 w-4">
      <path d="M6 8C7.1046 8 8 7.1046 8 6C8 4.8954 7.1046 4 6 4C4.8954 4 4 4.8954 4 6C4 7.1046 4.8954 8 6 8Z" strokeWidth="1.75" />
      <path d="M14 12C15.1046 12 16 11.1046 16 10C16 8.8954 15.1046 8 14 8C12.8954 8 12 8.8954 12 10C12 11.1046 12.8954 12 14 12Z" strokeWidth="1.75" />
      <path d="M8 6H12" strokeWidth="1.75" strokeLinecap="round" />
      <path d="M8 10H12" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  ),
  productCategories: (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" className="h-4 w-4">
      <path d="M5 6H15" strokeWidth="1.75" strokeLinecap="round" />
      <path d="M5 10H11" strokeWidth="1.75" strokeLinecap="round" />
      <path d="M5 14H9" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  ),
  reports: (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" className="h-4 w-4">
      <path d="M6 14H8V10H6V14Z" strokeWidth="1.75" strokeLinecap="round" />
      <path d="M10 14H12V7H10V14Z" strokeWidth="1.75" strokeLinecap="round" />
      <path d="M14 14H16V11H14V14Z" strokeWidth="1.75" strokeLinecap="round" />
      <path d="M4 16H16" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  ),
  settings: (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" className="h-4 w-4">
      <path d="M10 13.5C11.3807 13.5 12.5 12.3807 12.5 11C12.5 9.61929 11.3807 8.5 10 8.5C8.61929 8.5 7.5 9.61929 7.5 11C7.5 12.3807 8.61929 13.5 10 13.5Z" strokeWidth="1.75" />
      <path d="M15.5 11C15.5 10.034 15.2591 9.10469 14.8204 8.27086L16.25 6.5L14.5 4.75L12.7291 6.17957C11.8953 5.74091 10.966 5.5 10 5.5C9.03402 5.5 8.10469 5.74091 7.27086 6.17957L5.5 4.75L3.75 6.5L5.17957 8.27086C4.74091 9.10469 4.5 10.034 4.5 11C4.5 11.966 4.74091 12.8953 5.17957 13.7291L3.75 15.5L5.5 17.25L7.27086 15.8204C8.10469 16.2591 9.03402 16.5 10 16.5C10.966 16.5 11.8953 16.2591 12.7291 15.8204L14.5 17.25L16.25 15.5L14.8204 13.7291C15.2591 12.8953 15.5 11.966 15.5 11Z" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  // "Manage" is a new group-level icon (a simple folder/grid glyph) — every item inside
  // it keeps its own original icon; this one is only for the collapsed group row itself.
  manage: (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" className="h-4 w-4">
      <rect x="4" y="4" width="5" height="5" rx="1" strokeWidth="1.75" />
      <rect x="11" y="4" width="5" height="5" rx="1" strokeWidth="1.75" />
      <rect x="4" y="11" width="5" height="5" rx="1" strokeWidth="1.75" />
      <rect x="11" y="11" width="5" height="5" rx="1" strokeWidth="1.75" />
    </svg>
  ),
};

const topLevelItems: SidebarChildItem[] = [
  { label: "Dashboard", path: "/dashboard", icon: icons.dashboard },
  { label: "Inventory", path: "/inventory", icon: icons.inventory },
];

const bottomLevelItems: SidebarChildItem[] = [
  { label: "Reports", path: "/reports", icon: icons.reports },
];

const purchaseGroupItems: SidebarChildItem[] = [
  { label: "Purchase", path: "/purchase", icon: icons.purchase },
  { label: "Add Stock", path: "/add-stock", icon: icons.addStock },
  { label: "Purchase Return", path: "/purchase-return", icon: icons.purchaseReturn },
];

const salesGroupItems: SidebarChildItem[] = [
  { label: "Sales", path: "/sales", icon: icons.sales },
  { label: "Manual Sale", path: "/manual-sale", icon: icons.manualSale },
  { label: "Sales Return", path: "/sales-return", icon: icons.salesReturn },
];

const manageGroupItems: SidebarChildItem[] = [
  { label: "Trading Partners", path: "/trading-partners", icon: icons.tradingPartners },
  { label: "Product Categories", path: "/product-categories", icon: icons.productCategories },
  { label: "Settings", path: "/settings", icon: icons.settings },
];

type GroupId = "purchase" | "sales" | "manage";

function groupForPath(pathname: string): GroupId | null {
  if (purchaseGroupItems.some((item) => item.path === pathname)) return "purchase";
  if (salesGroupItems.some((item) => item.path === pathname)) return "sales";
  if (manageGroupItems.some((item) => item.path === pathname)) return "manage";
  return null;
}

export function Sidebar() {
  const location = useLocation();

  // Whichever group contains the current page starts expanded — covers both a fresh
  // page load and a direct URL navigation (typing /settings in the address bar, etc.).
  const [expandedGroup, setExpandedGroup] = useState<GroupId | null>(() => groupForPath(location.pathname));

  // If the route changes to a page inside a different group (link click, back/forward,
  // programmatic navigation), keep that group's section open — same accordion rule,
  // just re-applied whenever the active page itself changes.
  useEffect(() => {
    const activeGroup = groupForPath(location.pathname);
    if (activeGroup) setExpandedGroup(activeGroup);
  }, [location.pathname]);

  const toggleGroup = (id: GroupId) => {
    setExpandedGroup((current) => (current === id ? null : id));
  };

  const topLevelLinkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 px-4 py-3 rounded-xl text-sm transition-colors duration-200 ${
      isActive
        ? "text-slate-950 font-medium border-l-2 border-slate-950 bg-[#F7F7F7]"
        : "text-slate-700 hover:bg-[#F5F5F5]"
    }`;

  return (
    <aside className="w-[250px] h-screen sticky left-0 top-0 flex flex-col py-6 bg-white border-r border-[#E5E7EB] overflow-y-auto shrink-0">
      <div className="px-6 mb-8 flex items-center gap-3">
        <div className="w-[54px] h-[54px] flex items-center justify-center rounded-lg bg-white border border-gray-200">
          <img src={dhundhooLogo} alt="Dhundhoo logo" className="max-h-[36px] max-w-full object-contain" />
        </div>
        <div className="flex flex-col">
          <span className="font-semibold text-sm text-slate-950">DHUNDHOO</span>
          <span className="text-[10px] uppercase tracking-[0.22em] text-slate-500 mt-0.5">Inventory Management</span>
        </div>
      </div>

      <nav className="flex-1 px-4 space-y-1">
        {topLevelItems.map((item) => (
          <NavLink key={item.path} to={item.path} className={topLevelLinkClass}>
            <span className="text-slate-700">{item.icon}</span>
            <span>{item.label}</span>
          </NavLink>
        ))}

        <SidebarCollapsibleGroup
          label="Purchase"
          icon={icons.purchase}
          items={purchaseGroupItems}
          expanded={expandedGroup === "purchase"}
          onToggle={() => toggleGroup("purchase")}
        />

        <SidebarCollapsibleGroup
          label="Sales"
          icon={icons.sales}
          items={salesGroupItems}
          expanded={expandedGroup === "sales"}
          onToggle={() => toggleGroup("sales")}
        />

        <SidebarCollapsibleGroup
          label="Manage"
          icon={icons.manage}
          items={manageGroupItems}
          expanded={expandedGroup === "manage"}
          onToggle={() => toggleGroup("manage")}
        />

        {bottomLevelItems.map((item) => (
          <NavLink key={item.path} to={item.path} className={topLevelLinkClass}>
            <span className="text-slate-700">{item.icon}</span>
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}