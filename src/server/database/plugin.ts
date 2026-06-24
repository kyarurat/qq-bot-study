import type { FastifyPluginAsync } from "fastify";
import fastifyPlugin from "fastify-plugin";
import { fileURLToPath } from "node:url";
import type { AppConfig } from "../config.js";
import { openDatabase, type AppDatabase } from "./client.js";
import { CredentialCipher } from "./crypto.js";
import { createRepositories, type Repositories } from "./repositories.js";

declare module "fastify" {
  interface FastifyInstance {
    database: AppDatabase;
    repositories: Repositories;
  }
}

export function createDatabasePlugin(config: AppConfig): FastifyPluginAsync {
  return fastifyPlugin(
    async (app) => {
      const migrationsFolder = fileURLToPath(new URL("../../../drizzle", import.meta.url));
      const { db, sqlite } = openDatabase(config.databasePath, migrationsFolder);
      const repositories = createRepositories(db, new CredentialCipher(config.botCredentialsKey));

      app.decorate("database", db);
      app.decorate("repositories", repositories);
      app.addHook("onClose", async () => {
        sqlite.close();
      });
    },
    { name: "database" },
  );
}
