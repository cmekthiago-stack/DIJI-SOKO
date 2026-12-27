export type Order = {
  id: string;
  buyer_id: string;
  product_id: string;
  amount: string;
  status: "PENDING" | "CONFIRMED" | "CANCELLED" | "COMPLETED" | "EXPIRED";
  expires_at: Date;
  created_at: Date;
  updated_at: Date;
};

export type FulfillmentStatus =
  | "AWAITING_SELLER"
  | "PROCESSING"
  | "READY_FOR_HANDOVER"
  | "COMPLETED";

export type FulfillmentMethod =
  | "SELLER_PICKUP"
  | "AGREED_MEETING"
  | "SELLER_DELIVERY";

export type OrderFulfillment = {
  id: string;
  order_id: string;
  status: FulfillmentStatus;
  fulfillment_method: FulfillmentMethod | null;
  buyer_confirmed_at: Date | null;
  seller_confirmed_at: Date | null;
  created_at: Date;
  updated_at: Date;
};