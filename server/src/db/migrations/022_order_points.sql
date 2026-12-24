-- What an order has to do with points: how many paid for part of it (₹1 each, taken off the total), and how many it brings once
-- delivered. The second is fixed when the order is placed, so a later change of the rate never changes what a customer was told.
ALTER TABLE orders
  ADD COLUMN points_used INT NOT NULL DEFAULT 0 AFTER discount,
  ADD COLUMN points_earn INT NOT NULL DEFAULT 0 AFTER points_used;
