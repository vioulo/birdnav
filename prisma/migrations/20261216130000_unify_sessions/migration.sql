-- RenameTable
RENAME TABLE `admin_sessions` TO `sessions`;

-- AlterTable: every existing session belongs to a back-office admin, so the default backfills correctly.
ALTER TABLE `sessions`
    ADD COLUMN `audience` ENUM('ADMIN', 'USER') NOT NULL DEFAULT 'ADMIN';

-- CreateIndex
CREATE INDEX `sessions_audience_expires_at_idx` ON `sessions`(`audience`, `expires_at`);
