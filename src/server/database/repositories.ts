import {
  and,
  desc,
  eq,
  isNull,
  lt,
  or,
} from "drizzle-orm";
import { randomUUID } from "node:crypto";
import type { CredentialCipher } from "./crypto.js";
import type { AppDatabase } from "./client.js";
import { bots, configDefinitions, configValues, messages } from "./schema.js";

export interface Bot {
  id: string;
  name: string;
  enabled: boolean;
  archivedAt: string | null;
  hasApiKey: true;
  hasSecret: true;
  createdAt: string;
  updatedAt: string;
}

export interface BotCredentials {
  apiKey: string;
  secret: string;
}

export interface Message {
  id: string;
  botId: string;
  direction: "inbound" | "outbound" | "system";
  author: string;
  content: string;
  platformMessageId: string | null;
  createdAt: string;
}

export type ConfigValueType = "string" | "number" | "boolean" | "json";

export interface ResolvedConfig {
  key: string;
  valueType: ConfigValueType;
  description: string | null;
  defaultValue: unknown;
  overrideValue: unknown | null;
  effectiveValue: unknown;
  source: "bot" | "global" | "default";
}

function now(): string {
  return new Date().toISOString();
}

function mapBot(row: typeof bots.$inferSelect): Bot {
  return {
    id: row.id,
    name: row.name,
    enabled: row.enabled,
    archivedAt: row.archivedAt,
    hasApiKey: true,
    hasSecret: true,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export class BotRepository {
  constructor(
    private readonly db: AppDatabase,
    private readonly cipher: CredentialCipher,
  ) {}

  async list(includeArchived = false): Promise<Bot[]> {
    const rows = includeArchived
      ? this.db.select().from(bots).orderBy(desc(bots.createdAt)).all()
      : this.db
          .select()
          .from(bots)
          .where(isNull(bots.archivedAt))
          .orderBy(desc(bots.createdAt))
          .all();
    return rows.map(mapBot);
  }

  async find(id: string): Promise<Bot | null> {
    const row = this.db.select().from(bots).where(eq(bots.id, id)).get();
    return row ? mapBot(row) : null;
  }

  async create(input: { name: string; apiKey: string; secret: string }): Promise<Bot> {
    const timestamp = now();
    const row = this.db
      .insert(bots)
      .values({
        id: randomUUID(),
        name: input.name,
        apiKeyEncrypted: this.cipher.encrypt(input.apiKey),
        secretEncrypted: this.cipher.encrypt(input.secret),
        enabled: true,
        createdAt: timestamp,
        updatedAt: timestamp,
      })
      .returning()
      .get();
    return mapBot(row);
  }

  async update(
    id: string,
    input: { name?: string; enabled?: boolean; apiKey?: string; secret?: string },
  ): Promise<Bot | null> {
    const values: Partial<typeof bots.$inferInsert> = { updatedAt: now() };
    if (input.name !== undefined) values.name = input.name;
    if (input.enabled !== undefined) values.enabled = input.enabled;
    if (input.apiKey !== undefined) values.apiKeyEncrypted = this.cipher.encrypt(input.apiKey);
    if (input.secret !== undefined) values.secretEncrypted = this.cipher.encrypt(input.secret);

    const row = this.db.update(bots).set(values).where(eq(bots.id, id)).returning().get();
    return row ? mapBot(row) : null;
  }

  async archive(id: string): Promise<Bot | null> {
    const timestamp = now();
    const row = this.db
      .update(bots)
      .set({ archivedAt: timestamp, enabled: false, updatedAt: timestamp })
      .where(eq(bots.id, id))
      .returning()
      .get();
    return row ? mapBot(row) : null;
  }

  async restore(id: string): Promise<Bot | null> {
    const row = this.db
      .update(bots)
      .set({ archivedAt: null, updatedAt: now() })
      .where(eq(bots.id, id))
      .returning()
      .get();
    return row ? mapBot(row) : null;
  }

  async getCredentials(id: string): Promise<BotCredentials | null> {
    const row = this.db
      .select({ apiKey: bots.apiKeyEncrypted, secret: bots.secretEncrypted })
      .from(bots)
      .where(eq(bots.id, id))
      .get();
    return row
      ? { apiKey: this.cipher.decrypt(row.apiKey), secret: this.cipher.decrypt(row.secret) }
      : null;
  }
}

interface MessageCursor {
  createdAt: string;
  id: string;
}

function decodeCursor(cursor: string): MessageCursor {
  try {
    const value = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")) as unknown;
    if (
      typeof value === "object" &&
      value !== null &&
      "createdAt" in value &&
      typeof value.createdAt === "string" &&
      "id" in value &&
      typeof value.id === "string"
    ) {
      return { createdAt: value.createdAt, id: value.id };
    }
  } catch {
    // Converted to a stable validation error below.
  }
  throw new Error("无效的消息游标");
}

function encodeCursor(message: Message): string {
  return Buffer.from(JSON.stringify({ createdAt: message.createdAt, id: message.id })).toString(
    "base64url",
  );
}

export class MessageRepository {
  constructor(private readonly db: AppDatabase) {}

  async list(
    botId: string,
    options: { limit: number; cursor?: string },
  ): Promise<{ messages: Message[]; nextCursor: string | null }> {
    const cursor = options.cursor ? decodeCursor(options.cursor) : null;
    const cursorFilter = cursor
      ? or(
          lt(messages.createdAt, cursor.createdAt),
          and(eq(messages.createdAt, cursor.createdAt), lt(messages.id, cursor.id)),
        )
      : undefined;
    const rows = this.db
      .select()
      .from(messages)
      .where(and(eq(messages.botId, botId), cursorFilter))
      .orderBy(desc(messages.createdAt), desc(messages.id))
      .limit(options.limit + 1)
      .all();
    const hasMore = rows.length > options.limit;
    const page = rows.slice(0, options.limit);
    return {
      messages: page,
      nextCursor: hasMore && page.length > 0 ? encodeCursor(page[page.length - 1]!) : null,
    };
  }

  async create(input: {
    botId: string;
    direction: Message["direction"];
    author: string;
    content: string;
    platformMessageId?: string;
  }): Promise<Message> {
    return this.db
      .insert(messages)
      .values({
        id: randomUUID(),
        botId: input.botId,
        direction: input.direction,
        author: input.author,
        content: input.content,
        ...(input.platformMessageId ? { platformMessageId: input.platformMessageId } : {}),
        createdAt: now(),
      })
      .returning()
      .get();
  }
}

function serializeConfig(type: ConfigValueType, value: unknown): string {
  switch (type) {
    case "string":
      if (typeof value !== "string") throw new Error("配置值必须是字符串");
      return value;
    case "number":
      if (typeof value !== "number" || !Number.isFinite(value)) throw new Error("配置值必须是有限数字");
      return String(value);
    case "boolean":
      if (typeof value !== "boolean") throw new Error("配置值必须是布尔值");
      return String(value);
    case "json": {
      const serialized = JSON.stringify(value);
      if (serialized === undefined) throw new Error("配置值必须是有效 JSON");
      return serialized;
    }
  }
}

function deserializeConfig(type: ConfigValueType, value: string): unknown {
  switch (type) {
    case "string":
      return value;
    case "number":
      return Number(value);
    case "boolean":
      return value === "true";
    case "json":
      return JSON.parse(value) as unknown;
  }
}

export class ConfigRepository {
  constructor(private readonly db: AppDatabase) {}

  async list(botId?: string): Promise<ResolvedConfig[]> {
    const definitions = this.db.select().from(configDefinitions).orderBy(configDefinitions.key).all();
    const globalRows = this.db.select().from(configValues).where(isNull(configValues.botId)).all();
    const botRows = botId
      ? this.db.select().from(configValues).where(eq(configValues.botId, botId)).all()
      : [];
    const globalByKey = new Map(globalRows.map((row) => [row.definitionKey, row]));
    const botByKey = new Map(botRows.map((row) => [row.definitionKey, row]));

    return definitions.map((definition) => {
      const botOverride = botByKey.get(definition.key);
      const globalOverride = globalByKey.get(definition.key);
      const selected = botOverride ?? globalOverride;
      const source: ResolvedConfig["source"] = botOverride
        ? "bot"
        : globalOverride
          ? "global"
          : "default";
      return {
        key: definition.key,
        valueType: definition.valueType,
        description: definition.description,
        defaultValue: deserializeConfig(definition.valueType, definition.defaultValue),
        overrideValue: selected
          ? deserializeConfig(definition.valueType, selected.value)
          : null,
        effectiveValue: deserializeConfig(
          definition.valueType,
          selected?.value ?? definition.defaultValue,
        ),
        source,
      };
    });
  }

  async set(key: string, value: unknown, botId?: string): Promise<ResolvedConfig | null> {
    const definition = this.db
      .select()
      .from(configDefinitions)
      .where(eq(configDefinitions.key, key))
      .get();
    if (!definition) return null;

    const serialized = serializeConfig(definition.valueType, value);
    const scopeFilter = botId
      ? and(eq(configValues.definitionKey, key), eq(configValues.botId, botId))
      : and(eq(configValues.definitionKey, key), isNull(configValues.botId));
    const existing = this.db.select().from(configValues).where(scopeFilter).get();
    const timestamp = now();

    if (existing) {
      this.db
        .update(configValues)
        .set({ value: serialized, updatedAt: timestamp })
        .where(eq(configValues.id, existing.id))
        .run();
    } else {
      this.db
        .insert(configValues)
        .values({
          id: randomUUID(),
          definitionKey: key,
          botId: botId ?? null,
          value: serialized,
          createdAt: timestamp,
          updatedAt: timestamp,
        })
        .run();
    }

    const parsed = deserializeConfig(definition.valueType, serialized);
    return {
      key: definition.key,
      valueType: definition.valueType,
      description: definition.description,
      defaultValue: deserializeConfig(definition.valueType, definition.defaultValue),
      overrideValue: parsed,
      effectiveValue: parsed,
      source: botId ? "bot" : "global",
    };
  }

  async remove(key: string, botId?: string): Promise<boolean> {
    const scopeFilter = botId
      ? and(eq(configValues.definitionKey, key), eq(configValues.botId, botId))
      : and(eq(configValues.definitionKey, key), isNull(configValues.botId));
    return this.db.delete(configValues).where(scopeFilter).run().changes > 0;
  }

  async upsertDefinition(input: {
    key: string;
    valueType: ConfigValueType;
    defaultValue: unknown;
    description?: string;
  }): Promise<void> {
    const timestamp = now();
    this.db
      .insert(configDefinitions)
      .values({
        key: input.key,
        valueType: input.valueType,
        defaultValue: serializeConfig(input.valueType, input.defaultValue),
        description: input.description ?? null,
        createdAt: timestamp,
        updatedAt: timestamp,
      })
      .onConflictDoUpdate({
        target: configDefinitions.key,
        set: {
          valueType: input.valueType,
          defaultValue: serializeConfig(input.valueType, input.defaultValue),
          description: input.description ?? null,
          updatedAt: timestamp,
        },
      })
      .run();
  }
}

export function createRepositories(db: AppDatabase, cipher: CredentialCipher) {
  return {
    bots: new BotRepository(db, cipher),
    messages: new MessageRepository(db),
    config: new ConfigRepository(db),
  };
}

export type Repositories = ReturnType<typeof createRepositories>;
