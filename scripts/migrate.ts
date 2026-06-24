import { resolve } from "node:path";
import { openDatabase } from "../src/server/database/client.js";

const databasePath = resolve(process.cwd(), process.env.DATABASE_PATH ?? "./data/db/qq-bot.sqlite");
const migrationsFolder = resolve(process.cwd(), "drizzle");
const { sqlite } = openDatabase(databasePath, migrationsFolder);

sqlite.close();
console.log(`数据库迁移完成：${databasePath}`);
