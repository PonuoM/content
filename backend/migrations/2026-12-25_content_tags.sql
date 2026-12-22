-- Free-form tags on a work (YouTube-style), used for search and the tag filter.
-- Stored as a comma list of normalized tags, e.g. 'ใบเหลือง,ทุเรียน,รีวิว'. NULL = no tags. Additive only.
ALTER TABLE contents ADD COLUMN tags VARCHAR(600) NULL DEFAULT NULL AFTER province;
