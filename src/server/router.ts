import type { FastifyPluginAsync } from "fastify";
import { botRoutes } from "./routes/bots.js";
import { configRoutes } from "./routes/config.js";
import { messageRoutes } from "./routes/messages.js";

export const apiRoutes: FastifyPluginAsync = async (app) => {
  app.get("/api/health", async () => ({ status: "ok", time: new Date().toISOString() }));
  await app.register(botRoutes);
  await app.register(configRoutes);
  await app.register(messageRoutes);
};
