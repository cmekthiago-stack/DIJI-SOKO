
export type ProductCondition = "NEW" | "USED";

export type ProductStatus =
  | "AVAILABLE"
  | "RESERVED"
  | "SOLD"
  | "REMOVED";

export type Task = {
  id: string;
  title: string;
  description: string;
  price: string | number;
  condition: ProductCondition;
  category_id: string;
  seller_id: string;
  status: ProductStatus;
  created_at: Date;
  updated_at: Date;
};
