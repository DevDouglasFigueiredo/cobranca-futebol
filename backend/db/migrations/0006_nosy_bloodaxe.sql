ALTER TABLE `message_outbox` ADD `review_notice_version` int unsigned DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `review_request` ADD `resolved_at` bigint unsigned;--> statement-breakpoint
ALTER TABLE `review_request` ADD `resolved_by_member_id` int unsigned;--> statement-breakpoint
ALTER TABLE `review_request` ADD `notice_version` int unsigned DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `message_outbox` ADD CONSTRAINT `one_review_message_per_version` UNIQUE(`review_request_id`,`review_recipient`,`review_notice_version`);--> statement-breakpoint
ALTER TABLE `message_outbox` DROP INDEX `one_review_message_per_recipient`;--> statement-breakpoint
ALTER TABLE `review_request` ADD CONSTRAINT `review_request_resolved_by_member_id_member_id_fk` FOREIGN KEY (`resolved_by_member_id`) REFERENCES `member`(`id`) ON DELETE no action ON UPDATE no action;
