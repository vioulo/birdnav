-- Track when a site became visible on the front end.
ALTER TABLE `sites` ADD COLUMN `published_at` DATETIME(3) NULL;

-- Existing published rows were live from creation; hidden rows have no publish time.
UPDATE `sites`
SET `published_at` = `created_at`
WHERE `is_published` = 1;
