ALTER TABLE `Project`
 ADD COLUMN `developer` VARCHAR(191) NULL,
 ADD COLUMN `completionYear` INTEGER NULL,
 ADD COLUMN `totalBuildings` INTEGER NULL,
 ADD COLUMN `totalFloors` INTEGER NULL,
 ADD COLUMN `totalUnits` INTEGER NULL,
 ADD COLUMN `constructionStatus` VARCHAR(191) NULL,
 ADD COLUMN `tenure` VARCHAR(191) NULL,
 ADD COLUMN `listingType` VARCHAR(191) NOT NULL DEFAULT 'SALE',
 ADD COLUMN `rentalPrice` DECIMAL(14,2) NULL,
 ADD COLUMN `commonFee` DECIMAL(14,2) NULL,
 ADD COLUMN `depositMonths` INTEGER NULL,
 ADD COLUMN `minimumLeaseMonths` INTEGER NULL,
 ADD COLUMN `availableFrom` DATETIME(3) NULL,
 ADD COLUMN `contactRole` VARCHAR(191) NULL,
 ADD COLUMN `contactEmail` VARCHAR(191) NULL,
 ADD COLUMN `contactLine` VARCHAR(191) NULL,
 ADD COLUMN `publicContactFields` JSON NULL,
 ADD COLUMN `countryCode` VARCHAR(191) NULL,
 ADD COLUMN `provinceCode` VARCHAR(191) NULL,
 ADD COLUMN `districtCode` VARCHAR(191) NULL,
 ADD COLUMN `subdistrictCode` VARCHAR(191) NULL,
 ADD COLUMN `duplicateKey` VARCHAR(64) NULL,
 ADD COLUMN `lastVerifiedAt` DATETIME(3) NULL,
 ADD COLUMN `lastVerifiedBy` VARCHAR(191) NULL;
CREATE UNIQUE INDEX `Project_duplicateKey_key` ON `Project` (`duplicateKey`);
ALTER TABLE `CondoSubmission`
 ADD COLUMN `details` JSON NULL,
 ADD COLUMN `countryCode` VARCHAR(191) NULL,
 ADD COLUMN `provinceCode` VARCHAR(191) NULL,
 ADD COLUMN `districtCode` VARCHAR(191) NULL,
 ADD COLUMN `subdistrictCode` VARCHAR(191) NULL,
 ADD COLUMN `duplicateKey` VARCHAR(64) NULL;
CREATE UNIQUE INDEX `CondoSubmission_duplicateKey_key` ON `CondoSubmission` (`duplicateKey`);
ALTER TABLE `Room`
 ADD COLUMN `listingType` VARCHAR(191) NOT NULL DEFAULT 'SALE',
 ADD COLUMN `rentalPrice` DECIMAL(14,2) NULL,
 ADD COLUMN `commonFee` DECIMAL(14,2) NULL,
 ADD COLUMN `depositMonths` INTEGER NULL,
 ADD COLUMN `minimumLeaseMonths` INTEGER NULL,
 ADD COLUMN `availableFrom` DATETIME(3) NULL,
 ADD COLUMN `furnishing` VARCHAR(191) NULL,
 ADD COLUMN `balconySqm` DOUBLE NULL,
 ADD COLUMN `parkingSpaces` INTEGER NULL;
ALTER TABLE `Booking` ADD COLUMN `transactionType` VARCHAR(191) NOT NULL DEFAULT 'SALE';
CREATE TABLE `AuditLog` (
 `id` VARCHAR(191) NOT NULL, `actorId` VARCHAR(191) NULL, `actorName` VARCHAR(191) NOT NULL,
 `entity` VARCHAR(191) NOT NULL, `recordId` VARCHAR(191) NOT NULL, `action` VARCHAR(191) NOT NULL,
 `reason` TEXT NULL, `before` JSON NULL, `after` JSON NULL,
 `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 PRIMARY KEY (`id`), INDEX `AuditLog_entity_recordId_createdAt_idx` (`entity`,`recordId`,`createdAt`), INDEX `AuditLog_createdAt_idx` (`createdAt`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE `PrivateDocument` (
 `id` VARCHAR(191) NOT NULL, `projectId` VARCHAR(191) NOT NULL, `name` VARCHAR(191) NOT NULL,
 `category` VARCHAR(191) NOT NULL, `mimeType` VARCHAR(191) NOT NULL, `size` INTEGER NOT NULL,
 `content` LONGBLOB NOT NULL, `uploadedById` VARCHAR(191) NOT NULL,
 `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 PRIMARY KEY (`id`), INDEX `PrivateDocument_projectId_createdAt_idx` (`projectId`,`createdAt`),
 CONSTRAINT `PrivateDocument_projectId_fkey` FOREIGN KEY (`projectId`) REFERENCES `Project` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
