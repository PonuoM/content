-- Which channels a piece of content may be posted on (comma list of keys:
-- facebook,instagram,tiktok,youtube,line,shopee,lazada). NULL = not specified.
ALTER TABLE contents ADD COLUMN platforms VARCHAR(100) NULL DEFAULT NULL AFTER product_id;

-- Province the content was shot in / is about (Thai name, e.g. 'จันทบุรี'). NULL = not specified.
ALTER TABLE contents ADD COLUMN province VARCHAR(50) NULL DEFAULT NULL AFTER platforms;
CREATE INDEX idx_contents_province ON contents (province);
