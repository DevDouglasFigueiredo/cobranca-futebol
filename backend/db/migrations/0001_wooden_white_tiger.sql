CREATE TABLE `monthly_due` (
	`id` int unsigned AUTO_INCREMENT NOT NULL,
	`member_id` int unsigned NOT NULL,
	`month` varchar(7) NOT NULL,
	`name` varchar(100) NOT NULL,
	`position` int unsigned NOT NULL,
	`amount_cents` int unsigned NOT NULL,
	`due_date` varchar(10) NOT NULL,
	`status` varchar(30) NOT NULL DEFAULT 'pendente',
	CONSTRAINT `monthly_due_id` PRIMARY KEY(`id`),
	CONSTRAINT `one_due_per_member_month` UNIQUE(`member_id`,`month`)
);
--> statement-breakpoint
CREATE TABLE `member` (
	`id` int unsigned AUTO_INCREMENT NOT NULL,
	`name` varchar(100) NOT NULL,
	`phone` varchar(15) NOT NULL,
	`start_month` varchar(7) NOT NULL,
	`end_month` varchar(7),
	`names` json NOT NULL,
	`responsible` tinyint,
	CONSTRAINT `member_id` PRIMARY KEY(`id`),
	CONSTRAINT `member_responsible_unique` UNIQUE(`responsible`),
	CONSTRAINT `responsible_marker` CHECK(`member`.`responsible` IS NULL OR `member`.`responsible` = 1)
);
--> statement-breakpoint
CREATE TABLE `operation` (
	`id` tinyint NOT NULL,
	`settings` json,
	`start_locked` tinyint NOT NULL DEFAULT 0,
	CONSTRAINT `operation_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `pix_audit` (
	`id` int unsigned AUTO_INCREMENT NOT NULL,
	`actor` varchar(254) NOT NULL,
	`at` bigint unsigned NOT NULL,
	`previous` varchar(140),
	`current` varchar(140) NOT NULL,
	CONSTRAINT `pix_audit_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `monthly_due` ADD CONSTRAINT `monthly_due_member_id_member_id_fk` FOREIGN KEY (`member_id`) REFERENCES `member`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
INSERT INTO operation (id, start_locked) VALUES (1, 0);
