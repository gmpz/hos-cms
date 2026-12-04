ALTER TABLE `cms_site_settings`
  ADD COLUMN `legacy_visit_total` INTEGER UNSIGNED NOT NULL DEFAULT 0,
  ADD COLUMN `legacy_visit_cutoff` DATE NULL,
  ADD COLUMN `legacy_visit_note` VARCHAR(500) NOT NULL DEFAULT '';
