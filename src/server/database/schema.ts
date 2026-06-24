import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

const timestamps = {
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
};

export const bots = sqliteTable(
  "bots",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    apiKeyEncrypted: text("api_key_encrypted").notNull(),
    secretEncrypted: text("secret_encrypted").notNull(),
    enabled: integer("enabled", { mode: "boolean" }).notNull().default(true),
    archivedAt: text("archived_at"),
    ...timestamps,
  },
  (table) => [
    index("bots_archived_at_idx").on(table.archivedAt),
    index("bots_created_at_idx").on(table.createdAt),
  ],
);

export const messages = sqliteTable(
  "messages",
  {
    id: text("id").primaryKey(),
    botId: text("bot_id")
      .notNull()
      .references(() => bots.id, { onDelete: "cascade" }),
    direction: text("direction", { enum: ["inbound", "outbound", "system"] }).notNull(),
    author: text("author").notNull(),
    content: text("content").notNull(),
    platformMessageId: text("platform_message_id"),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    check("messages_direction_check", sql`${table.direction} in ('inbound', 'outbound', 'system')`),
    index("messages_bot_created_idx").on(table.botId, table.createdAt, table.id),
    uniqueIndex("messages_bot_platform_id_unique")
      .on(table.botId, table.platformMessageId)
      .where(sql`${table.platformMessageId} is not null`),
  ],
);

export const configDefinitions = sqliteTable(
  "config_definitions",
  {
    key: text("key").primaryKey(),
    valueType: text("value_type", { enum: ["string", "number", "boolean", "json"] }).notNull(),
    defaultValue: text("default_value").notNull(),
    description: text("description"),
    ...timestamps,
  },
  (table) => [
    check(
      "config_definitions_value_type_check",
      sql`${table.valueType} in ('string', 'number', 'boolean', 'json')`,
    ),
  ],
);

export const configValues = sqliteTable(
  "config_values",
  {
    id: text("id").primaryKey(),
    definitionKey: text("definition_key")
      .notNull()
      .references(() => configDefinitions.key, { onDelete: "cascade" }),
    botId: text("bot_id").references(() => bots.id, { onDelete: "cascade" }),
    value: text("value").notNull(),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("config_values_global_key_unique")
      .on(table.definitionKey)
      .where(sql`${table.botId} is null`),
    uniqueIndex("config_values_bot_key_unique")
      .on(table.definitionKey, table.botId)
      .where(sql`${table.botId} is not null`),
    index("config_values_bot_id_idx").on(table.botId),
  ],
);

export const schema = { bots, messages, configDefinitions, configValues };
