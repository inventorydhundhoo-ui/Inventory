export interface ManualPurchaseLine {
  productCategoryId: string;
  manufacturerId: string;
  modelId: string;
  quantity: number;
  price?: number;
}

export interface ManualPurchasePayload {
  tradingPartnerId: string;
  invoiceNumber?: string;
  invoiceDate: string;
  lines: ManualPurchaseLine[];
}
