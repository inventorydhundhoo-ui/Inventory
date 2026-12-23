import { NavLink } from "react-router-dom";

export interface TransactionSectionNavItem {
  label: string;
  path: string;
}

// Reused by the Purchase and Sales pages so the sub-workflow tab bar's markup,
// active-state, and accessibility behavior exist in exactly one place.
export const PURCHASE_SECTION_ITEMS: TransactionSectionNavItem[] = [
  { label: "Excel Purchase", path: "/purchase" },
  { label: "Add Stock", path: "/purchase/add-stock" },
  { label: "Purchase Return", path: "/purchase/returns" },
];

export const SALES_SECTION_ITEMS: TransactionSectionNavItem[] = [
  { label: "Excel Sale", path: "/sales" },
  { label: "Manual Sale", path: "/sales/manual" },
  { label: "Sales Return", path: "/sales/returns" },
];

export function TransactionSectionNav({ items }: { items: TransactionSectionNavItem[] }) {
  return (
    <nav aria-label="Section navigation" className="flex gap-1 overflow-x-auto overflow-y-hidden scrollbar-hide border-b border-gray-200">
      {items.map((item) => (
        <NavLink
          key={item.path}
          to={item.path}
          end
          className={({ isActive }) =>
            `shrink-0 whitespace-nowrap px-4 py-2.5 text-sm border-b-2 -mb-px transition-colors duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-950 ${
              isActive
                ? "border-slate-950 text-slate-950 font-semibold"
                : "border-transparent font-medium text-slate-500 hover:text-slate-900 hover:border-slate-300"
            }`
          }
        >
          {item.label}
        </NavLink>
      ))}
    </nav>
  );
}