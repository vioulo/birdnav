-- Backfill before the column default changes: every existing account is an administrator.
-- Running this before the ALTER below prevents new front-end users from inheriting admin access.
UPDATE `users` SET `role` = 'ADMIN';

-- AlterTable
ALTER TABLE `users` MODIFY `role` ENUM('USER', 'EDITOR', 'ADMIN') NOT NULL DEFAULT 'USER';

-- AlterTable
ALTER TABLE `users`
    ADD COLUMN `email` VARCHAR(191) NULL,
    ADD COLUMN `email_verified_at` DATETIME(3) NULL,
    ADD COLUMN `display_name` VARCHAR(120) NULL,
    ADD COLUMN `slug` VARCHAR(120) NULL,
    ADD COLUMN `bio` VARCHAR(500) NULL,
    ADD COLUMN `avatar_url` VARCHAR(500) NULL,
    ADD COLUMN `status` ENUM('ACTIVE', 'SUSPENDED', 'DELETED') NOT NULL DEFAULT 'ACTIVE',
    ADD COLUMN `profile_visibility` ENUM('PRIVATE', 'PUBLIC') NOT NULL DEFAULT 'PRIVATE';

-- CreateIndex
CREATE UNIQUE INDEX `users_email_key` ON `users`(`email`);

-- CreateIndex
CREATE UNIQUE INDEX `users_slug_key` ON `users`(`slug`);
