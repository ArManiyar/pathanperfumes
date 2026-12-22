-- The day the shop expects a shipped order to reach the customer, set when it is marked shipped.
-- Shown in the order bar on the site, in My orders and in the "on its way" email.
ALTER TABLE orders ADD COLUMN expected_delivery DATE NULL AFTER tracking_no;
