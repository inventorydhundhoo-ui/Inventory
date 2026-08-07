// A device selected for a serialized (IMEI-required) line. inventoryItemId is the
// stable identifier used to prevent the same physical device being selected in more
// than one product row; imeiOrSerialNumber is kept alongside it purely for display
// and because that's what the backend API ultimately accepts.
export interface SelectedDevice {
  inventoryItemId: string;
  imeiOrSerialNumber: string;
  purchaseInvoiceNumber?: string | null;
}

export interface ManualSaleLine {
  productCategoryId: string;
  productCategoryName: string;

  manufacturerId: string;
  manufacturerName: string;

  modelId: string;
  modelVersion: string;

  imeiRequired: boolean;

  selectedDevices: SelectedDevice[]; // used when imeiRequired
  quantity?: number;                 // used when !imeiRequired
  price?: number;
}

export interface ManualSalePayload {
  tradingPartnerId: string;
  invoiceNumber?: string;
  saleDate?: string; // yyyy-MM-dd
  remark?: string;
  lines: {
    productCategoryId: string;
    manufacturerId: string;
    modelId: string;
    imeiOrSerialNumbers?: string[];
    quantity?: number;
    price?: number;
  }[];
}