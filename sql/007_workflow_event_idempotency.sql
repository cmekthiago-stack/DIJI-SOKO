
ALTER TABLE product_workflows
ADD COLUMN event_id UUID;

CREATE UNIQUE INDEX idx_product_workflows_event_id
ON product_workflows(event_id);
