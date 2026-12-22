-- |==============================================================|
--
-- Run this script with a privileged user (e.g. root or admin).
-- Script include basic settings and tips. 
-- Example: how to create users / privileges.
-- PS. No DELETE: the application should use status_id for soft delete.
--
-- You can replace 'localhost' with an IP address or with '%' symbol. 
-- IP address can be like 192.168.0.%. Be careful with the % symbol though!
--
-- |==============================================================|

CREATE USER IF NOT EXISTS '1ntdb_app'@'localhost'
    IDENTIFIED BY 'change-me';

CREATE USER IF NOT EXISTS '1ntdb_readonly'@'localhost'
    IDENTIFIED BY 'change-me-readonly';

CREATE USER IF NOT EXISTS '1ntdb_osp_dev'@'localhost'
    IDENTIFIED BY 'change-me-osp-dev';

GRANT SELECT, INSERT, UPDATE ON `system`.* TO '1ntdb_app'@'localhost';
GRANT SELECT, INSERT, UPDATE ON `main`.* TO '1ntdb_app'@'localhost';
GRANT SELECT, INSERT, UPDATE ON `products`.* TO '1ntdb_app'@'localhost';
GRANT SELECT, INSERT, UPDATE ON `fleet`.* TO '1ntdb_app'@'localhost';
GRANT SELECT, INSERT, UPDATE ON `work`.* TO '1ntdb_app'@'localhost';
GRANT SELECT, INSERT, UPDATE ON `osp`.* TO '1ntdb_app'@'localhost';
GRANT SELECT, INSERT, UPDATE ON `finance`.* TO '1ntdb_app'@'localhost';
GRANT SELECT, INSERT, UPDATE ON `miscellaneous`.* TO '1ntdb_app'@'localhost';
GRANT SELECT, INSERT, UPDATE ON `observations`.* TO '1ntdb_app'@'localhost';

GRANT DELETE ON `main`.`contact_persons` TO '1ntdb_app'@'localhost';
GRANT DELETE ON `main`.`contact_organizations` TO '1ntdb_app'@'localhost';
GRANT DELETE ON `main`.`contact_context` TO '1ntdb_app'@'localhost';
GRANT DELETE ON `main`.`contact_channels` TO '1ntdb_app'@'localhost';
GRANT DELETE ON `main`.`contact_addresses` TO '1ntdb_app'@'localhost';
GRANT DELETE ON `main`.`contact_relations` TO '1ntdb_app'@'localhost';

GRANT DELETE ON `main`.`location_postal_codes` TO '1ntdb_app'@'localhost';
GRANT DELETE ON `finance`.`expense_items` TO '1ntdb_app'@'localhost';
GRANT DELETE ON `finance`.`receipt_documents` TO '1ntdb_app'@'localhost';
GRANT DELETE ON `finance`.`order_documents` TO '1ntdb_app'@'localhost';

GRANT DELETE ON `system`.`saved_views` TO '1ntdb_app'@'localhost';

GRANT SELECT ON `system`.* TO '1ntdb_readonly'@'localhost';
GRANT SELECT ON `main`.* TO '1ntdb_readonly'@'localhost';
GRANT SELECT ON `products`.* TO '1ntdb_readonly'@'localhost';
GRANT SELECT ON `fleet`.* TO '1ntdb_readonly'@'localhost';
GRANT SELECT ON `work`.* TO '1ntdb_readonly'@'localhost';
GRANT SELECT ON `osp`.* TO '1ntdb_readonly'@'localhost';
GRANT SELECT ON `finance`.* TO '1ntdb_readonly'@'localhost';
GRANT SELECT ON `miscellaneous`.* TO '1ntdb_readonly'@'localhost';
GRANT SELECT ON `observations`.* TO '1ntdb_readonly'@'localhost';

GRANT SELECT, INSERT, UPDATE ON `osp`.* TO '1ntdb_osp_dev'@'localhost';

FLUSH PRIVILEGES;