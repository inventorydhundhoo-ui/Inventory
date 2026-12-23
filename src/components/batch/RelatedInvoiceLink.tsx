import { Link } from "react-router-dom";

interface RelatedInvoiceLinkProps {
  /** e.g. "sales" or "purchase" — must match an existing App.tsx batch-detail route segment. */
  batchType: "sales" | "purchase";
  /** Internal batch ID used for navigation. Never build this from the visible invoice number. */
  batchId: string | null | undefined;
  /** Human-readable invoice number shown to the user. */
  invoiceNumber: string | null | undefined;
}

/** Renders a clickable related-invoice reference, or "—" when the device/product
 *  was never sold (Purchase side) / has no recorded source invoice (Sales side). */
export function RelatedInvoiceLink({ batchType, batchId, invoiceNumber }: RelatedInvoiceLinkProps) {
  if (!batchId || !invoiceNumber) {
    return <span className="text-sm text-gray-400">—</span>;
  }

  const label = batchType === "sales" ? `Open Sales Invoice ${invoiceNumber}` : `Open Purchase Invoice ${invoiceNumber}`;

  return (
    <Link
      to={`/${batchType}/batch/${batchId}`}
      aria-label={label}
      className="text-sm text-slate-700 hover:text-slate-900 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-gray-400 rounded"
      onClick={(e) => e.stopPropagation()}
    >
      {invoiceNumber}
    </Link>
  );
}