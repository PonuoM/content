-- Allow several provinces per work (comma list, filtered with FIND_IN_SET).
-- The old single-value index cannot cover a long VARCHAR and FIND_IN_SET never uses it, so drop it.
ALTER TABLE contents DROP INDEX idx_contents_province;
ALTER TABLE contents MODIFY COLUMN province VARCHAR(400) NULL DEFAULT NULL;
