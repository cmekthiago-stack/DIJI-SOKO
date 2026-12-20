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