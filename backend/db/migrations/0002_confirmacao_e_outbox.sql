CREATE TABLE `send_attempt` (
	`id` int unsigned AUTO_INCREMENT NOT NULL,
	`job_id` int unsigned NOT NULL,
	`at` bigint unsigned NOT NULL,
	`result` varchar(16) NOT NULL,
	`message_id` varchar(255),
	CONSTRAINT `send_attempt_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `message_outbox` (
	`id` int unsigned AUTO_INCREMENT NOT NULL,
	`receipt_id` varchar(36) NOT NULL,
	`month` varchar(7),
	`state` varchar(16) NOT NULL DEFAULT 'pending',
	`attempts` int unsigned NOT NULL DEFAULT 0,
	`available_at` bigint unsigned NOT NULL,
	CONSTRAINT `message_outbox_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `payment` (
	`id` int unsigned AUTO_INCREMENT NOT NULL,
	`receipt_id` varchar(36) NOT NULL,
	`due_id` int unsigned NOT NULL,
	`month` varchar(7) NOT NULL,
	`amount_cents` int unsigned NOT NULL,
	CONSTRAINT `payment_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `payment_receipt` (
	`id` varchar(36) NOT NULL,
	`member_id` int unsigned NOT NULL,
	`actor` varchar(254) NOT NULL,
	`at` bigint unsigned NOT NULL,
	CONSTRAINT `payment_receipt_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `send_attempt` ADD CONSTRAINT `send_attempt_job_id_message_outbox_id_fk` FOREIGN KEY (`job_id`) REFERENCES `message_outbox`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `message_outbox` ADD CONSTRAINT `message_outbox_receipt_id_payment_receipt_id_fk` FOREIGN KEY (`receipt_id`) REFERENCES `payment_receipt`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `payment` ADD CONSTRAINT `payment_receipt_id_payment_receipt_id_fk` FOREIGN KEY (`receipt_id`) REFERENCES `payment_receipt`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `payment` ADD CONSTRAINT `payment_due_id_monthly_due_id_fk` FOREIGN KEY (`due_id`) REFERENCES `monthly_due`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `payment_receipt` ADD CONSTRAINT `payment_receipt_member_id_member_id_fk` FOREIGN KEY (`member_id`) REFERENCES `member`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `outbox_ready` ON `message_outbox` (`state`,`available_at`);--> statement-breakpoint
CREATE INDEX `outbox_month` ON `message_outbox` (`month`,`id`);