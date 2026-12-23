export type PartnerBatchType = "PURCHASE" | "SALES";

export interface PartnerBatchSummary {
  batchId: string;
  batchType: PartnerBatchType;
  batchNumber: string;
  invoiceNumber: string | null;
  date: string | null;
  itemCount: number;
  status: string | null;
}

export interface PartnerBatchDeviceRow {
  productCategoryName: string;
  manufacturer: string | null;
  modelVersion: string | null;
  imeiOrSerialNumber: string | null;
  status: string | null;
  price: number | null;
}

export interface PartnerBatchQuantityRow {
  productCategoryName: string;
  manufacturer: string | null;
  modelVersion: string | null;
  quantity: number | null;
}

export interface PartnerBatchDetail {
  batchId: string;
  batchNumber: string;
  batchType: PartnerBatchType;
  invoiceNumber: string | null;
  invoiceStatus: string | null;
  invoiceDate: string | null;
  uploadedAt: string | null;
  devices: PartnerBatchDeviceRow[];
  quantityProducts: PartnerBatchQuantityRow[];
}

export interface PartnerBatchFilters {
  type?: "ALL" | "PURCHASE" | "SALE";
  fromDate?: string;
  toDate?: string;
  invoice?: string;
  categoryId?: string;
  manufacturer?: string;
  model?: string;
}

export interface PartnerFilterManufacturerOption {
  name: string;
  models: string[];
}

export interface PartnerFilterCategoryOption {
  id: string;
  name: string;
  manufacturers: PartnerFilterManufacturerOption[];
}