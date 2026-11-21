-- AlterTable Project: add boost & view analytics fields
ALTER TABLE `Project`
  ADD COLUMN `boostedUntil` DATETIME(3) NULL,
  ADD COLUMN `viewCount` INTEGER NOT NULL DEFAULT 0;

-- AlterTable Booking: add payment & digital contract fields
ALTER TABLE `Booking`
  ADD COLUMN `depositAmount` INTEGER NULL,
  ADD COLUMN `paymentStatus` VARCHAR(20) NOT NULL DEFAULT 'UNPAID',
  ADD COLUMN `contractNumber` VARCHAR(64) NULL,
  ADD COLUMN `contractSignerName` VARCHAR(191) NULL,
  ADD COLUMN `contractSignedAt` DATETIME(3) NULL;
CREATE UNIQUE INDEX `Booking_contractNumber_key` ON `Booking`(`contractNumber`);

-- CreateTable PasswordResetToken
CREATE TABLE `PasswordResetToken` (
  `id` VARCHAR(191) NOT NULL,
  `userId` VARCHAR(191) NOT NULL,
  `tokenHash` VARCHAR(64) NOT NULL,
  `expiresAt` DATETIME(3) NOT NULL,
  `usedAt` DATETIME(3) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `PasswordResetToken_tokenHash_key`(`tokenHash`),
  INDEX `PasswordResetToken_userId_expiresAt_idx`(`userId`, `expiresAt`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable Notification
CREATE TABLE `Notification` (
  `id` VARCHAR(191) NOT NULL,
  `userId` VARCHAR(191) NOT NULL,
  `type` VARCHAR(40) NOT NULL,
  `title` VARCHAR(191) NOT NULL,
  `message` TEXT NOT NULL,
  `link` VARCHAR(191) NULL,
  `readAt` DATETIME(3) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `Notification_userId_readAt_createdAt_idx`(`userId`, `readAt`, `createdAt`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable Payment
CREATE TABLE `Payment` (
  `id` VARCHAR(191) NOT NULL,
  `userId` VARCHAR(191) NOT NULL,
  `purpose` VARCHAR(24) NOT NULL,
  `referenceId` VARCHAR(191) NOT NULL,
  `provider` VARCHAR(24) NOT NULL,
  `providerRef` VARCHAR(191) NULL,
  `amount` INTEGER NOT NULL,
  `currency` VARCHAR(8) NOT NULL DEFAULT 'THB',
  `status` VARCHAR(20) NOT NULL DEFAULT 'PENDING',
  `receiptNumber` VARCHAR(64) NULL,
  `metadata` JSON NULL,
  `paidAt` DATETIME(3) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  UNIQUE INDEX `Payment_providerRef_key`(`providerRef`),
  UNIQUE INDEX `Payment_receiptNumber_key`(`receiptNumber`),
  INDEX `Payment_userId_createdAt_idx`(`userId`, `createdAt`),
  INDEX `Payment_purpose_referenceId_idx`(`purpose`, `referenceId`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `PasswordResetToken` ADD CONSTRAINT `PasswordResetToken_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `Notification` ADD CONSTRAINT `Notification_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `Payment` ADD CONSTRAINT `Payment_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

