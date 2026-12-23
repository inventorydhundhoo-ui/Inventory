import { useId, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { MultiSelectDropdown } from "../common/MultiSelectDropdown";
import {
  reportService,
  type InventoryExportDetailLevel,
  type InventoryPartnerMode,
  type InventoryReportFilters,
} from "../../services/reportService";
import { productCategoryService } from "../../services/productCategoryService";
import type { ProductCategory } from "../../types/productCategory";

const STATUS_OPTIONS = [
  { value: "AVAILABLE", label: "Available" },
  { value: "LOW_STOCK", label: "Low Stock" },
  { value: "OUT_OF_STOCK", label: "Out of Stock" },
  { value: "SOLD", label: "Sold" },
  { value: "RETURNED", label: "Returned" },
  { value: "DAMAGED", label: "Damaged" },
];

const PRODUCT_TYPE_OPTIONS = [
  { value: "", label: "All" },
  { value: "SERIALIZED", label: "Serialized" },
  { value: "QUANTITY", label: "Quantity" },
];

const CURRENT_STOCK_STATUSES = new Set([
  "AVAILABLE",
  "LOW_STOCK",
  "OUT_OF_STOCK",
]);

function normalized(value: string) {
  return value.trim().toLowerCase();
}

function uniqueNames(names: string[]) {
  const byKey = new Map<string, string>();

  for (const name of names) {
    const trimmed = name.trim();
    if (trimmed && !byKey.has(normalized(trimmed))) {
      byKey.set(normalized(trimmed), trimmed);
    }
  }

  return Array.from(byKey.values()).sort((a, b) => a.localeCompare(b));
}

function categoriesInScope(
  categories: ProductCategory[] | undefined,
  categoryIds: string[]
) {
  if (!categories) return [];
  if (categoryIds.length === 0) return categories;

  const selected = new Set(categoryIds);
  return categories.filter((category) => selected.has(category.id));
}

function manufacturerNamesFor(
  categories: ProductCategory[] | undefined,
  categoryIds: string[]
) {
  return uniqueNames(
    categoriesInScope(categories, categoryIds).flatMap((category) =>
      (category.manufacturers ?? []).map((manufacturer) => manufacturer.name)
    )
  );
}

function modelNamesFor(
  categories: ProductCategory[] | undefined,
  categoryIds: string[],
  manufacturerNames: string[]
) {
  if (manufacturerNames.length === 0) return [];

  const selectedManufacturers = new Set(
    manufacturerNames.map((name) => normalized(name))
  );

  return uniqueNames(
    categoriesInScope(categories, categoryIds).flatMap((category) =>
      (category.manufacturers ?? [])
        .filter((manufacturer) =>
          selectedManufacturers.has(normalized(manufacturer.name))
        )
        .flatMap((manufacturer) =>
          (manufacturer.models ?? []).map((model) => model.name)
        )
    )
  );
}

function retainValidNames(selected: string[], valid: string[]) {
  const validKeys = new Set(valid.map((value) => normalized(value)));
  return selected.filter((value) => validKeys.has(normalized(value)));
}

function optional(values: string[]) {
  return values.length > 0 ? values : undefined;
}

function partnerModeForStatuses(statuses: string[]): InventoryPartnerMode {
  if (statuses.length === 0) return "TRADING_PARTNERS";

  if (statuses.every((status) => status === "SOLD")) {
    return "CUSTOMERS";
  }

  if (statuses.every((status) => CURRENT_STOCK_STATUSES.has(status))) {
    return "SUPPLIERS";
  }

  return "TRADING_PARTNERS";
}

function partnerLabels(mode: InventoryPartnerMode) {
  switch (mode) {
    case "SUPPLIERS":
      return {
        allLabel: "All Suppliers",
        selectedNoun: "Suppliers",
      };
    case "CUSTOMERS":
      return {
        allLabel: "All Customers",
        selectedNoun: "Customers",
      };
    default:
      return {
        allLabel: "All Trading Partners",
        selectedNoun: "Trading Partners",
      };
  }
}

interface InventoryReportFiltersPanelProps {
  onApply: (filters: InventoryReportFilters) => void;
  onClear: () => void;
  onExport: (detailLevel: InventoryExportDetailLevel) => void;
  exporting?: boolean;
}

export function InventoryReportFiltersPanel({
  onApply,
  onClear,
  onExport,
  exporting = false,
}: InventoryReportFiltersPanelProps) {
  const [draftFilters, setDraftFilters] = useState<InventoryReportFilters>({});
  const [detailLevel, setDetailLevel] =
    useState<InventoryExportDetailLevel>("SUMMARY");
  const [dateError, setDateError] = useState<string | null>(null);
  const dateId = useId();

  const { data: categories } = useQuery({
    queryKey: ["product-categories"],
    queryFn: productCategoryService.getAll,
  });

  const selectedCategoryIds = draftFilters.productCategoryIds ?? [];
  const selectedManufacturers = draftFilters.manufacturers ?? [];
  const selectedStatuses = draftFilters.statuses ?? [];

  const partnerMode = partnerModeForStatuses(selectedStatuses);
  const partnerText = partnerLabels(partnerMode);

  const manufacturerOptions = useMemo(
    () => manufacturerNamesFor(categories, selectedCategoryIds),
    [categories, selectedCategoryIds]
  );

  const modelOptions = useMemo(
    () =>
      modelNamesFor(
        categories,
        selectedCategoryIds,
        selectedManufacturers
      ),
    [categories, selectedCategoryIds, selectedManufacturers]
  );

  const { data: partnerOptions = [], isLoading: partnersLoading } = useQuery({
    queryKey: [
      "reports",
      "inventory",
      "filter-options",
      "partners",
      partnerMode,
    ],
    queryFn: () => reportService.getInventoryPartnerOptions(partnerMode),
  });

  const onStatusesChange = (statuses: string[]) => {
    setDraftFilters((previous) => {
      const previousMode = partnerModeForStatuses(previous.statuses ?? []);
      const nextMode = partnerModeForStatuses(statuses);

      return {
        ...previous,
        statuses: optional(statuses),
        partnerMode: nextMode,
        partnerIds:
          previousMode === nextMode ? previous.partnerIds : undefined,
      };
    });
  };

  const onCategoriesChange = (categoryIds: string[]) => {
    setDraftFilters((previous) => {
      const validManufacturers = manufacturerNamesFor(categories, categoryIds);
      const manufacturers = retainValidNames(
        previous.manufacturers ?? [],
        validManufacturers
      );
      const validModels = modelNamesFor(
        categories,
        categoryIds,
        manufacturers
      );
      const models = retainValidNames(
        previous.modelVersions ?? [],
        validModels
      );

      return {
        ...previous,
        productCategoryIds: optional(categoryIds),
        manufacturers: optional(manufacturers),
        modelVersions: optional(models),
      };
    });
  };

  const onManufacturersChange = (manufacturers: string[]) => {
    setDraftFilters((previous) => {
      const validModels = modelNamesFor(
        categories,
        previous.productCategoryIds ?? [],
        manufacturers
      );
      const models = retainValidNames(
        previous.modelVersions ?? [],
        validModels
      );

      return {
        ...previous,
        manufacturers: optional(manufacturers),
        modelVersions: optional(models),
      };
    });
  };

  const clearFilters = () => {
    setDraftFilters({});
    setDateError(null);
    onClear();
  };

  const applyFilters = () => {
    const { fromDate, toDate } = draftFilters;

    if (fromDate && toDate && fromDate > toDate) {
      setDateError("From Date cannot be later than To Date.");
      return;
    }

    setDateError(null);
    onApply({
      ...draftFilters,
      partnerMode,
    });
  };

  return (
    <form aria-label="Inventory filters" className="bg-white border border-gray-200 rounded-lg shadow-sm p-4 space-y-3"
      onSubmit={(event) => { event.preventDefault(); applyFilters(); }}>
      <div className="flex flex-wrap items-center gap-3">
        <input
          value={draftFilters.search ?? ""}
          onChange={(event) =>
            setDraftFilters((previous) => ({
              ...previous,
              search: event.target.value || undefined,
            }))
          }
          placeholder="Search manufacturer, model, IMEI, invoice..."
          className="form-control w-full sm:w-64"
        />

        <MultiSelectDropdown
          options={STATUS_OPTIONS}
          values={selectedStatuses}
          onChange={onStatusesChange}
          allLabel="All Statuses"
          selectedNoun="Statuses"
        />

        <MultiSelectDropdown
          options={(categories ?? []).map((category) => ({
            value: category.id,
            label: category.name,
          }))}
          values={selectedCategoryIds}
          onChange={onCategoriesChange}
          allLabel="All Categories"
          selectedNoun="Categories"
        />

        <MultiSelectDropdown
          options={manufacturerOptions.map((name) => ({
            value: name,
            label: name,
          }))}
          values={selectedManufacturers}
          onChange={onManufacturersChange}
          allLabel="All Manufacturers"
          selectedNoun="Manufacturers"
        />

        <MultiSelectDropdown
          options={modelOptions.map((name) => ({
            value: name,
            label: name,
          }))}
          values={draftFilters.modelVersions ?? []}
          onChange={(models) =>
            setDraftFilters((previous) => ({
              ...previous,
              modelVersions: optional(models),
            }))
          }
          allLabel="All Models"
          selectedNoun="Models"
          disabled={selectedManufacturers.length === 0}
        />

        <select
          value={draftFilters.productType ?? ""}
          onChange={(event) =>
            setDraftFilters((previous) => ({
              ...previous,
              productType: event.target.value || undefined,
            }))
          }
          className="form-control w-full sm:w-auto"
        >
          {PRODUCT_TYPE_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>

        <MultiSelectDropdown
          options={partnerOptions.map((partner) => ({
            value: partner.id,
            label: partner.name,
          }))}
          values={draftFilters.partnerIds ?? []}
          onChange={(partnerIds) =>
            setDraftFilters((previous) => ({
              ...previous,
              partnerIds: optional(partnerIds),
              partnerMode,
            }))
          }
          allLabel={
            partnersLoading ? "Loading Partners..." : partnerText.allLabel
          }
          selectedNoun={partnerText.selectedNoun}
          disabled={partnersLoading}
        />

        <input
          value={draftFilters.purchaseInvoice ?? ""}
          onChange={(event) =>
            setDraftFilters((previous) => ({
              ...previous,
              purchaseInvoice: event.target.value || undefined,
            }))
          }
          placeholder="Purchase Invoice"
          className="form-control w-full sm:w-40"
        />
      </div>

      <div className="flex items-center gap-3 flex-wrap">
        <button type="submit" className="btn-primary">
          Apply Filters
        </button>

        <button
          type="button"
          onClick={clearFilters}
          className="px-4 py-2 text-sm font-medium text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50"
        >
          Clear Filters
        </button>

        <div className="flex flex-col w-full sm:w-[180px]">
          <label htmlFor={dateId + "-from"} className="text-xs font-medium text-gray-500 mb-1">
            From Date
          </label>
          <input
            id={dateId + "-from"}
            type="date"
            value={draftFilters.fromDate ?? ""}
            onChange={(event) => {
              setDateError(null);
              setDraftFilters((previous) => ({
                ...previous,
                fromDate: event.target.value || undefined,
              }));
            }}
            className="form-control h-10 rounded-lg text-gray-900 w-full"
          />
        </div>

        <div className="flex flex-col w-full sm:w-[180px]">
          <label htmlFor={dateId + "-to"} className="text-xs font-medium text-gray-500 mb-1">
            To Date
          </label>
          <input
            id={dateId + "-to"}
            type="date"
            value={draftFilters.toDate ?? ""}
            onChange={(event) => {
              setDateError(null);
              setDraftFilters((previous) => ({
                ...previous,
                toDate: event.target.value || undefined,
              }));
            }}
            className="form-control h-10 rounded-lg text-gray-900 w-full"
          />
        </div>

        {dateError && (
          <div role="alert" className="w-full bg-red-50 text-red-700 text-sm px-3 py-2 rounded">
            {dateError}
          </div>
        )}

        <div className="flex-1" />

        <select
          value={detailLevel}
          onChange={(event) =>
            setDetailLevel(
              event.target.value as InventoryExportDetailLevel
            )
          }
          className="form-control w-full sm:w-auto"
        >
          <option value="SUMMARY">Summary</option>
          <option value="PRODUCT_DETAILS">Product Details</option>
          <option value="IMEI_DETAILS">IMEI Details</option>
        </select>

        <button
          type="button"
          onClick={() => onExport(detailLevel)}
          disabled={exporting}
          className="btn-primary disabled:opacity-50"
        >
          {exporting ? "Exporting…" : "Export Excel"}
        </button>
      </div>
    </form>
  );
}
