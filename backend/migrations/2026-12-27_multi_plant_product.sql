-- Several plants / products per work. plant_id / product_id stay as the first (main) one,
-- so reports and old code keep working; the full lists live in these comma columns.
ALTER TABLE contents ADD COLUMN plant_ids VARCHAR(120) NULL DEFAULT NULL AFTER product_id,
                     ADD COLUMN product_ids VARCHAR(120) NULL DEFAULT NULL AFTER plant_ids;
UPDATE contents SET plant_ids = CAST(plant_id AS CHAR) WHERE plant_id IS NOT NULL AND plant_ids IS NULL;
UPDATE contents SET product_ids = CAST(product_id AS CHAR) WHERE product_id IS NOT NULL AND product_ids IS NULL;
