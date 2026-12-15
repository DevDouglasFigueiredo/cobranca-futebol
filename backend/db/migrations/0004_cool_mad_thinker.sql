ALTER TABLE `message_outbox` MODIFY COLUMN `receipt_id` varchar(36);--> statement-breakpoint
ALTER TABLE `operation` ADD `schedule` json;--> statement-breakpoint
ALTER TABLE `message_outbox` ADD `due_id` int unsigned;--> statement-breakpoint
ALTER TABLE `message_outbox` ADD `slot_at` bigint unsigned;--> statement-breakpoint
ALTER TABLE `message_outbox` ADD `action_id` varchar(36);--> statement-breakpoint
ALTER TABLE `message_outbox` ADD CONSTRAINT `message_outbox_action_id_unique` UNIQUE(`action_id`);--> statement-breakpoint
ALTER TABLE `message_outbox` ADD CONSTRAINT `one_charge_per_due_slot` UNIQUE(`due_id`,`slot_at`);--> statement-breakpoint
ALTER TABLE `message_outbox` ADD CONSTRAINT `message_outbox_due_id_monthly_due_id_fk` FOREIGN KEY (`due_id`) REFERENCES `monthly_due`(`id`) ON DELETE no action ON UPDATE no action;