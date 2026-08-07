export interface TradingPartner {
  id: string;
  name: string;
  organizationName: string | null;
  mobileNumber: string;
  alternateMobileNumber: string | null;
  email: string | null;
  gstNumber: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  pincode: string | null;
  remarks: string | null;
  status: "ACTIVE" | "INACTIVE";
  createdAt: string;
  updatedAt: string;
}

export interface TradingPartnerPayload {
  name: string;
  organizationName?: string;
  mobileNumber: string;
  alternateMobileNumber?: string;
  email?: string;
  gstNumber?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  pincode?: string;
  remarks?: string;
}