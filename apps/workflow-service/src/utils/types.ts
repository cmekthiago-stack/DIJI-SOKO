
export type Workflow = {
  id: string;
  event_id: string | null;
  product_id: string;
  event_type: string;
  message: string;
  created_by: string;
  created_at: Date;
};

export type DomainEvent = {
  eventId?: string;
  eventType?: string;
  productId?: string;
  userId?: string;
  message?: string;
  timestamp?: string;
};