import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import type { FastifyInstance } from "fastify";
import { sql } from "drizzle-orm";
import { buildApp } from "../src/server/app.js";
import type { AppConfig } from "../src/server/config.js";

const temporaryRoots: string[] = [];

after(async () => {
  await Promise.all(temporaryRoots.map((root) => rm(root, { recursive: true, force: true })));
});

async function createTestConfig(): Promise<AppConfig> {
  const root = await mkdtemp(join(tmpdir(), "qq-bot-test-"));
  temporaryRoots.push(root);
  return {
    host: "127.0.0.1",
    port: 0,
    isProduction: false,
    trustProxy: false,
    adminUsername: "admin",
    adminPassword: "correct-horse-battery-staple",
    sessionSecret: "test-session-secret-that-is-longer-than-32-characters",
    databasePath: join(root, "data", "db", "qq-bot.sqlite"),
    botCredentialsKey: Buffer.alloc(32, 7),
  };
}

function responseCookie(response: {
  headers: Record<string, string | string[] | number | undefined>;
}): string {
  const value = response.headers["set-cookie"];
  const line = Array.isArray(value) ? value[0] : value;
  return typeof line === "string" ? (line.split(";", 1)[0] ?? "") : "";
}

async function login(app: FastifyInstance) {
  const csrf = await app.inject({ method: "GET", url: "/api/auth/csrf" });
  const loginResponse = await app.inject({
    method: "POST",
    url: "/api/auth/login",
    headers: {
      cookie: responseCookie(csrf),
      "x-csrf-token": csrf.json().csrfToken as string,
    },
    payload: { username: "admin", password: "correct-horse-battery-staple" },
  });
  assert.equal(loginResponse.statusCode, 200);
  return {
    cookie: responseCookie(loginResponse),
    csrfToken: loginResponse.json().csrfToken as string,
  };
}

test("startup creates and repeatedly migrates a fresh SQLite database", async () => {
  const config = await createTestConfig();
  const first = await buildApp(config);
  const tables = first.database.all<{ name: string }>(
    sql`select name from sqlite_master where type = 'table'`,
  );
  assert.ok(tables.some((table) => table.name === "bots"));
  assert.ok(tables.some((table) => table.name === "config_definitions"));
  await first.close();

  const second = await buildApp(config);
  await second.close();
});

test("bot credentials are encrypted and bot messages stay isolated and persistent", async () => {
  const config = await createTestConfig();
  let app = await buildApp(config);
  const unauthorized = await app.inject({ method: "GET", url: "/api/bots" });
  assert.equal(unauthorized.statusCode, 401);

  let session = await login(app);
  const createBot = async (name: string, apiKey: string, secret: string) => {
    const response = await app.inject({
      method: "POST",
      url: "/api/bots",
      headers: { cookie: session.cookie, "x-csrf-token": session.csrfToken },
      payload: { name, apiKey, secret },
    });
    assert.equal(response.statusCode, 201);
    const body = response.json();
    assert.equal("apiKey" in body.bot, false);
    assert.equal("secret" in body.bot, false);
    return body.bot as { id: string };
  };

  const firstBot = await createBot("Alpha", "alpha-api-key", "alpha-secret");
  const secondBot = await createBot("Beta", "beta-api-key", "beta-secret");
  assert.deepEqual(await app.repositories.bots.getCredentials(firstBot.id), {
    apiKey: "alpha-api-key",
    secret: "alpha-secret",
  });

  const createdMessage = await app.inject({
    method: "POST",
    url: `/api/bots/${firstBot.id}/messages`,
    headers: { cookie: session.cookie, "x-csrf-token": session.csrfToken },
    payload: { content: "persistent message" },
  });
  assert.equal(createdMessage.statusCode, 201);

  const secondMessages = await app.inject({
    method: "GET",
    url: `/api/bots/${secondBot.id}/messages`,
    headers: { cookie: session.cookie },
  });
  assert.deepEqual(secondMessages.json().messages, []);
  await app.close();

  const databaseBytes = await readFile(config.databasePath);
  assert.equal(databaseBytes.includes(Buffer.from("alpha-api-key")), false);
  assert.equal(databaseBytes.includes(Buffer.from("alpha-secret")), false);

  app = await buildApp(config);
  session = await login(app);
  const persisted = await app.inject({
    method: "GET",
    url: `/api/bots/${firstBot.id}/messages`,
    headers: { cookie: session.cookie },
  });
  assert.equal(persisted.json().messages[0].content, "persistent message");
  await app.close();
});

test("config resolves bot override, global override and default; archive blocks writes", async () => {
  const config = await createTestConfig();
  const app = await buildApp(config);
  const session = await login(app);
  await app.repositories.config.upsertDefinition({
    key: "command_prefix",
    valueType: "string",
    defaultValue: "!",
    description: "Command prefix",
  });

  const botResponse = await app.inject({
    method: "POST",
    url: "/api/bots",
    headers: { cookie: session.cookie, "x-csrf-token": session.csrfToken },
    payload: { name: "Config Bot", apiKey: "api-key", secret: "secret" },
  });
  const botId = botResponse.json().bot.id as string;

  const initial = await app.inject({
    method: "GET",
    url: `/api/bots/${botId}/config`,
    headers: { cookie: session.cookie },
  });
  assert.equal(initial.json().config[0].source, "default");
  assert.equal(initial.json().config[0].effectiveValue, "!");

  await app.inject({
    method: "PUT",
    url: "/api/config/command_prefix",
    headers: { cookie: session.cookie, "x-csrf-token": session.csrfToken },
    payload: { value: "/" },
  });
  await app.inject({
    method: "PUT",
    url: `/api/bots/${botId}/config/command_prefix`,
    headers: { cookie: session.cookie, "x-csrf-token": session.csrfToken },
    payload: { value: "?" },
  });
  const botOverride = await app.repositories.config.list(botId);
  assert.equal(botOverride[0]?.source, "bot");
  assert.equal(botOverride[0]?.effectiveValue, "?");

  await app.inject({
    method: "DELETE",
    url: `/api/bots/${botId}/config/command_prefix`,
    headers: { cookie: session.cookie, "x-csrf-token": session.csrfToken },
  });
  const globalFallback = await app.repositories.config.list(botId);
  assert.equal(globalFallback[0]?.source, "global");
  assert.equal(globalFallback[0]?.effectiveValue, "/");

  await app.inject({
    method: "POST",
    url: `/api/bots/${botId}/archive`,
    headers: { cookie: session.cookie, "x-csrf-token": session.csrfToken },
  });
  const blocked = await app.inject({
    method: "PUT",
    url: `/api/bots/${botId}/config/command_prefix`,
    headers: { cookie: session.cookie, "x-csrf-token": session.csrfToken },
    payload: { value: "#" },
  });
  assert.equal(blocked.statusCode, 409);
  await app.close();
});
