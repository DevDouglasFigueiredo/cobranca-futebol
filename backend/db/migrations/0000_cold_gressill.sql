CREATE TABLE `responsible_account` (
	`id` tinyint unsigned NOT NULL DEFAULT 1,
	`email` varchar(254) NOT NULL,
	`password_hash` varchar(255) NOT NULL,
	`version` int unsigned NOT NULL DEFAULT 1,
	CONSTRAINT `responsible_account_id` PRIMARY KEY(`id`),
	CONSTRAINT `single_responsible` CHECK(`responsible_account`.`id` = 1)
);
--> statement-breakpoint
CREATE TABLE `panel_session` (
	`id` varchar(128) NOT NULL,
	`data` json NOT NULL,
	`expires_at` bigint unsigned NOT NULL,
	`generation` varchar(128) NOT NULL,
	CONSTRAINT `panel_session_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `session_expiration` ON `panel_session` (`expires_at`);