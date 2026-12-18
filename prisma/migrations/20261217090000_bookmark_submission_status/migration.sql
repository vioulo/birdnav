-- AlterEnum: submission review status is now carried by bookmarks too.
ALTER TABLE `submissions`
  MODIFY `status` ENUM('NONE', 'PENDING', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'PENDING';

-- AlterTable
ALTER TABLE `bookmarks`
  ADD COLUMN `submission_status` ENUM('NONE', 'PENDING', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'NONE',
  ADD COLUMN `submitted_at` DATETIME(3) NULL,
  ADD COLUMN `reviewed_at` DATETIME(3) NULL,
  ADD COLUMN `reviewed_by_id` INTEGER NULL,
  ADD COLUMN `review_note` VARCHAR(500) NULL;

-- Backfill the latest legacy submission state onto its bookmark.
UPDATE `bookmarks` `b`
JOIN `submissions` `s` ON `s`.`bookmark_id` = `b`.`id`
SET
  `b`.`submission_status` = `s`.`status`,
  `b`.`submitted_at` = `s`.`created_at`,
  `b`.`reviewed_at` = `s`.`reviewed_at`,
  `b`.`reviewed_by_id` = `s`.`reviewed_by_id`,
  `b`.`review_note` = `s`.`review_note`,
  `b`.`site_id` = COALESCE(`b`.`site_id`, `s`.`site_id`)
WHERE `s`.`id` = (
  SELECT MAX(`latest`.`id`)
  FROM `submissions` `latest`
  WHERE `latest`.`bookmark_id` = `b`.`id`
);

-- CreateIndex
CREATE INDEX `bookmarks_submissionStatus_submittedAt_idx`
  ON `bookmarks`(`submission_status`, `submitted_at`);

-- AddForeignKey
ALTER TABLE `bookmarks`
  ADD CONSTRAINT `bookmarks_reviewed_by_id_fkey`
  FOREIGN KEY (`reviewed_by_id`) REFERENCES `users`(`id`)
  ON DELETE SET NULL ON UPDATE CASCADE;

-- Public catalog entries are canonical by URL.
CREATE UNIQUE INDEX `sites_url_key` ON `sites`(`url`);
