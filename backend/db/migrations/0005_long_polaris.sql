CREATE TABLE `inbound_event` (
	`id` int unsigned AUTO_INCREMENT NOT NULL,
	`instance` varchar(100) NOT NULL,
	`message_id` varchar(255) NOT NULL,
	`action_id` varchar(36) NOT NULL,
	`received_at` bigint unsigned NOT NULL,
	CONSTRAINT `inbound_event_id` PRIMARY KEY(`id`),
	CONSTRAINT `one_inbound_event` UNIQUE(`instance`,`message_id`)
);
--> statement-breakpoint
CREATE TABLE `review_request` (
	`id` varchar(36) NOT NULL,
	`due_id` int unsigned NOT NULL,
	`active_due_id` int unsigned,
	`opened_at` bigint unsigned NOT NULL,
	`status` varchar(16) NOT NULL DEFAULT 'pending',
	`confirm_action_id` varchar(36) NOT NULL,
	`reject_action_id` varchar(36) NOT NULL,
	CONSTRAINT `review_request_id` PRIMARY KEY(`id`),
	CONSTRAINT `review_request_active_due_id_unique` UNIQUE(`active_due_id`),
	CONSTRAINT `review_request_confirm_action_id_unique` UNIQUE(`confirm_action_id`),
	CONSTRAINT `review_request_reject_action_id_unique` UNIQUE(`reject_action_id`)
);
--> statement-breakpoint
ALTER TABLE `member` ADD `phone_version` int unsigned DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `message_outbox` ADD `sent_phone_version` int unsigned;--> statement-breakpoint
ALTER TABLE `message_outbox` ADD `review_request_id` varchar(36);--> statement-breakpoint
ALTER TABLE `message_outbox` ADD `review_recipient` varchar(16);--> statement-breakpoint
ALTER TABLE `message_outbox` ADD CONSTRAINT `one_review_message_per_recipient` UNIQUE(`review_request_id`,`review_recipient`);--> statement-breakpoint
ALTER TABLE `review_request` ADD CONSTRAINT `review_request_due_id_monthly_due_id_fk` FOREIGN KEY (`due_id`) REFERENCES `monthly_due`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `message_outbox` ADD CONSTRAINT `message_outbox_review_request_id_review_request_id_fk` FOREIGN KEY (`review_request_id`) REFERENCES `review_request`(`id`) ON DELETE no action ON UPDATE no action;