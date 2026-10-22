ALTER TABLE `Project`
  ADD COLUMN `subdistrict` VARCHAR(191) NULL,
  ADD COLUMN `postalCode` VARCHAR(191) NULL,
  ADD COLUMN `contactName` VARCHAR(191) NULL,
  ADD COLUMN `contactPhone` VARCHAR(191) NULL;
UPDATE `Project` p JOIN `CondoSubmission` s ON s.`projectId` = p.`id`
SET p.`subdistrict` = s.`subdistrict`, p.`postalCode` = s.`postalCode`,
    p.`contactName` = s.`contactName`, p.`contactPhone` = s.`contactPhone`;
