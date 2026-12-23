-- migration_add_purchased.sql — Samsung Store CRM
-- Adds the 'Purchased' option to the existing `interested` ENUM column
-- WITHOUT touching any existing rows.
--
-- Run once against an EXISTING database:
--   mysql -u root -p samsung_crm < server\migration_add_purchased.sql
--
-- New databases created from schema.sql already include 'Purchased',
-- so this migration is only needed for databases created before this change.

USE samsung_crm;

ALTER TABLE customers
  MODIFY COLUMN interested
  ENUM('Yes','No','Maybe','Purchased') NOT NULL DEFAULT 'Maybe';
