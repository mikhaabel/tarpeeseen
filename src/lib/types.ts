export type NeedCategory =
  | "Vaatteet"
  | "Lastentarvikkeet"
  | "Ruoka"
  | "Hygienia"
  | "Kodin tarvikkeet";

export type NeedUrgency = "normal" | "urgent";

export type DeliveryMethod = "posti" | "dropoff";

export type PledgeStatus = "promised" | "delivered" | "cancelled";

export type OrganizationStatus =
  | "pending"
  | "verified"
  | "rejected"
  | "suspended";

export interface Organization {
  id: string;
  name: string;
  yTunnus: string;
  district: string;
  address: string;
  postalCode: string;
  municipality: string;
  lat: number;
  lng: number;
  openingHours: string;
  contactEmail: string;
  description: string;
  postiContractId: string;
  verified: boolean;
  status?: OrganizationStatus;
}

export interface NeedItem {
  id: string;
  orgId: string;
  title: string;
  description: string;
  category: NeedCategory;
  quantityNeeded: number;
  quantityPromised: number;
  urgency: NeedUrgency;
  createdAt: string;
}

export interface Pledge {
  id: string;
  needId: string;
  orgId: string;
  donorName: string;
  donorEmail: string;
  quantity: number;
  deliveryMethod: DeliveryMethod;
  postiCode?: string;
  deliveryNote?: string;
  cancelToken?: string;
  reminderSentAt?: string;
  expiresAt?: string;
  autoExpiredAt?: string;
  status: PledgeStatus;
  createdAt: string;
}

export interface PostiCodeItem {
  id: string;
  orgId: string;
  code: string;
  status: "available" | "assigned";
  pledgeId?: string;
  createdAt: string;
}

export type ApplicationStatus = "pending" | "approved" | "rejected";

export interface OrganizationApplication {
  id: string;
  name: string;
  yTunnus: string;
  municipality: string;
  district: string;
  address: string;
  postalCode: string;
  lat?: number;
  lng?: number;
  openingHours: string;
  contactEmail: string;
  applicantEmail: string;
  description: string;
  postiContractId?: string;
  status: ApplicationStatus;
  rejectionReason?: string;
  reviewedAt?: string;
  createdOrgId?: string;
  createdAt: string;
}
