-- schema.sql — Samsung Store CRM database
-- Run once against your MySQL server:  mysql -u root -p < schema.sql

CREATE DATABASE IF NOT EXISTS samsung_crm
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE samsung_crm;

CREATE TABLE IF NOT EXISTS customers (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  name              VARCHAR(120)  NOT NULL,
  whatsapp_number   VARCHAR(30)   NOT NULL,
  address           VARCHAR(255)  DEFAULT '',
  budget            INT           DEFAULT NULL,
  model_interested  VARCHAR(120)  DEFAULT '',
  remarks           TEXT,
  interested        ENUM('Yes','No','Maybe','Purchased') NOT NULL DEFAULT 'Maybe',
  created_at        TIMESTAMP     DEFAULT CURRENT_TIMESTAMP,
  updated_at        TIMESTAMP     DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Optional: seed a few sample rows so the UI isn't empty on first run.
INSERT INTO customers (name, whatsapp_number, address, budget, model_interested, remarks, interested) VALUES
  ('Aarav Sharma', '9198765001', '12 MG Road, Bengaluru', 90000,  'Galaxy S24 Ultra', 'Wants trade-in for old S21.',        'Yes'),
  ('Priya Menon',  '9198765002', '45 Anna Salai, Chennai', 35000, 'Galaxy A55',       'Comparing with a competitor.',       'Maybe'),
  ('Rahul Verma',  '9198765003', '78 Park Street, Kolkata', 120000,'Galaxy Z Fold6',   'High-value customer.',               'Yes');
