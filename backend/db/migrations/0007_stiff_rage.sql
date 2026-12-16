ALTER TABLE `member` ADD `charges_paused` tinyint unsigned DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `member` ADD `charges_resumed_at` bigint unsigned DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `message_outbox` ADD `reminder_date` varchar(10);--> statement-breakpoint
ALTER TABLE `message_outbox` ADD CONSTRAINT `message_outbox_reminder_date_unique` UNIQUE(`reminder_date`);