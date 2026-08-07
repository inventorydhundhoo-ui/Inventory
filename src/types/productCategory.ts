export interface CategoryModel {
  id: string;
  name: string;
}

export interface CategoryManufacturer {
  id: string;
  name: string;
  models: CategoryModel[];
}

export interface ProductCategory {
  id: string;
  name: string;
  description: string | null;
  manufacturers: CategoryManufacturer[];
  manufacturersCount: number;
  modelsCount: number;
  defaultWarrantyMonths: number | null;
  lowStockThreshold: number | null;
  imeiRequired: boolean;
  active: boolean;
  /** true when this category has no manufacturers, or any manufacturer has zero models —
   *  show the "Category setup incomplete" warning and block it from Add Stock until fixed. */
  setupIncomplete: boolean;
  createdAt: string;
  updatedAt: string;
}

// ---- payload shapes sent to the API ----

export interface ModelPayload {
  /** Include the existing id when editing a model so the rename preserves its identity. Omit for a new model. */
  id?: string;
  name: string;
}

export interface ManufacturerPayload {
  /** Include the existing id when editing a manufacturer so the rename preserves its identity. Omit for a new one. */
  id?: string;
  name: string;
  models: ModelPayload[];
}

export interface ProductCategoryPayload {
  name: string;
  description?: string;
  manufacturers: ManufacturerPayload[];
  defaultWarrantyMonths?: number;
  lowStockThreshold: number;
  imeiRequired: boolean;
}