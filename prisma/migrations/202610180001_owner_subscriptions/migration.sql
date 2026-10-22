CREATE TABLE `OwnerSubscription` (
  `id` VARCHAR(191) NOT NULL,
  `userId` VARCHAR(191) NOT NULL,
  `cycle` VARCHAR(10) NOT NULL,
  `amount` INTEGER NOT NULL,
  `status` VARCHAR(12) NOT NULL DEFAULT 'PENDING',
  `startsAt` DATETIME(3) NULL,
  `endsAt` DATETIME(3) NULL,
  `reviewedById` VARCHAR(191) NULL,
  `reviewNote` TEXT NULL,
  `reviewedAt` DATETIME(3) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  INDEX `OwnerSubscription_userId_status_endsAt_idx`(`userId`, `status`, `endsAt`),
  INDEX `OwnerSubscription_status_createdAt_idx`(`status`, `createdAt`),
  PRIMARY KEY (`id`),
  CONSTRAINT `OwnerSubscription_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
