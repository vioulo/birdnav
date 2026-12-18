-- AlterTable
ALTER TABLE `sites` ADD COLUMN `rating` DOUBLE NOT NULL DEFAULT 0,
    ADD COLUMN `rating_count` INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE `site_ratings` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `site_id` INTEGER NOT NULL,
    `user_id` INTEGER NOT NULL,
    `score` INTEGER NOT NULL,
    `comment` VARCHAR(500) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `site_ratings_site_id_user_id_key`(`site_id`, `user_id`),
    INDEX `site_ratings_user_id_created_at_idx`(`user_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `site_ratings` ADD CONSTRAINT `site_ratings_site_id_fkey` FOREIGN KEY (`site_id`) REFERENCES `sites`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `site_ratings` ADD CONSTRAINT `site_ratings_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill the cached aggregate from existing rows (none yet, but keeps re-runs consistent)
UPDATE `sites` s
LEFT JOIN (
    SELECT `site_id`, AVG(`score`) AS avg_score, COUNT(*) AS cnt
    FROM `site_ratings`
    GROUP BY `site_id`
) r ON r.`site_id` = s.`id`
SET s.`rating` = COALESCE(r.avg_score, 0),
    s.`rating_count` = COALESCE(r.cnt, 0);
