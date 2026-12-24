-- The size a perfume opens on in the store. NULL = the smallest one in stock.
ALTER TABLE products ADD COLUMN default_size_ml INT NULL;
