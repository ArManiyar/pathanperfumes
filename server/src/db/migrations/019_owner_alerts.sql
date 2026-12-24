-- When the owner was emailed about a new order. NULL = not told yet: the 5-minute sweep tries again (services/ownerAlert.js).
ALTER TABLE orders ADD COLUMN owner_alerted_at DATETIME(3) NULL;
-- Orders from before this change are old news. Ones still awaiting payment stay NULL, so being paid later is announced.
UPDATE orders SET owner_alerted_at = created_at, updated_at = updated_at WHERE status <> 'awaiting';
