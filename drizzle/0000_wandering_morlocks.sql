CREATE TABLE `bots` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`api_key_encrypted` text NOT NULL,
	`secret_encrypted` text NOT NULL,
	`enabled` integer DEFAULT true NOT NULL,
	`archived_at` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE INDEX `bots_archived_at_idx` ON `bots` (`archived_at`);--> statement-breakpoint
CREATE INDEX `bots_created_at_idx` ON `bots` (`created_at`);--> statement-breakpoint
CREATE TABLE `config_definitions` (
	`key` text PRIMARY KEY NOT NULL,
	`value_type` text NOT NULL,
	`default_value` text NOT NULL,
	`description` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	CONSTRAINT "config_definitions_value_type_check" CHECK("config_definitions"."value_type" in ('string', 'number', 'boolean', 'json'))
);
--> statement-breakpoint
CREATE TABLE `config_values` (
	`id` text PRIMARY KEY NOT NULL,
	`definition_key` text NOT NULL,
	`bot_id` text,
	`value` text NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`definition_key`) REFERENCES `config_definitions`(`key`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`bot_id`) REFERENCES `bots`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `config_values_global_key_unique` ON `config_values` (`definition_key`) WHERE "config_values"."bot_id" is null;--> statement-breakpoint
CREATE UNIQUE INDEX `config_values_bot_key_unique` ON `config_values` (`definition_key`,`bot_id`) WHERE "config_values"."bot_id" is not null;--> statement-breakpoint
CREATE INDEX `config_values_bot_id_idx` ON `config_values` (`bot_id`);--> statement-breakpoint
CREATE TABLE `messages` (
	`id` text PRIMARY KEY NOT NULL,
	`bot_id` text NOT NULL,
	`direction` text NOT NULL,
	`author` text NOT NULL,
	`content` text NOT NULL,
	`platform_message_id` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`bot_id`) REFERENCES `bots`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "messages_direction_check" CHECK("messages"."direction" in ('inbound', 'outbound', 'system'))
);
--> statement-breakpoint
CREATE INDEX `messages_bot_created_idx` ON `messages` (`bot_id`,`created_at`,`id`);--> statement-breakpoint
CREATE UNIQUE INDEX `messages_bot_platform_id_unique` ON `messages` (`bot_id`,`platform_message_id`) WHERE "messages"."platform_message_id" is not null;