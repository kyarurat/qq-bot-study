import Database from "better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { schema } from "./schema.js";

export function openDatabase(databasePath: string, migrationsFolder: string) {
  mkdirSync(dirname(databasePath), { recursive: true });

  const sqlite = new Database(databasePath);
  sqlite.pragma("foreign_keys = ON");
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("busy_timeout = 5000");

  const db = drizzle(sqlite, { schema });

  try {
    migrate(db, { migrationsFolder });
  } catch (error) {
    sqlite.close();
    throw error;
  }

  return { db, sqlite };
}

export type AppDatabase = ReturnType<typeof openDatabase>["db"];
