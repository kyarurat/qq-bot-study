import type { FastifyPluginAsync, FastifyReply } from "fastify";

interface ConfigParams {
  key: string;
}

interface BotConfigParams extends ConfigParams {
  botId: string;
}

interface ConfigBody {
  value: unknown;
}

async function setConfig(
  app: Parameters<FastifyPluginAsync>[0],
  reply: FastifyReply,
  key: string,
  value: unknown,
  botId?: string,
) {
  try {
    const config = await app.repositories.config.set(key, value, botId);
    return config ? { config } : reply.code(404).send({ error: "配置定义不存在" });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message.includes("FOREIGN KEY")) {
      return reply.code(404).send({ error: "机器人不存在" });
    }
    return reply.code(400).send({ error: message || "配置值不正确" });
  }
}

export const configRoutes: FastifyPluginAsync = async (app) => {
  app.get("/api/config", { onRequest: app.authenticate }, async () => ({
    config: await app.repositories.config.list(),
  }));

  app.put<{ Params: ConfigParams; Body: ConfigBody }>(
    "/api/config/:key",
    {
      onRequest: [app.authenticate, app.csrfProtection],
      schema: {
        body: {
          type: "object",
          additionalProperties: false,
          required: ["value"],
          properties: { value: {} },
        },
      },
    },
    async (request, reply) => setConfig(app, reply, request.params.key, request.body.value),
  );

  app.delete<{ Params: ConfigParams }>(
    "/api/config/:key",
    { onRequest: [app.authenticate, app.csrfProtection] },
    async (request) => ({ removed: await app.repositories.config.remove(request.params.key) }),
  );

  app.get<{ Params: { botId: string } }>(
    "/api/bots/:botId/config",
    { onRequest: app.authenticate },
    async (request, reply) => {
      const bot = await app.repositories.bots.find(request.params.botId);
      return bot
        ? { config: await app.repositories.config.list(bot.id) }
        : reply.code(404).send({ error: "机器人不存在" });
    },
  );

  app.put<{ Params: BotConfigParams; Body: ConfigBody }>(
    "/api/bots/:botId/config/:key",
    {
      onRequest: [app.authenticate, app.csrfProtection],
      schema: {
        body: {
          type: "object",
          additionalProperties: false,
          required: ["value"],
          properties: { value: {} },
        },
      },
    },
    async (request, reply) => {
      const bot = await app.repositories.bots.find(request.params.botId);
      if (!bot) return reply.code(404).send({ error: "机器人不存在" });
      if (bot.archivedAt) return reply.code(409).send({ error: "机器人已归档" });
      return setConfig(
        app,
        reply,
        request.params.key,
        request.body.value,
        request.params.botId,
      );
    },
  );

  app.delete<{ Params: BotConfigParams }>(
    "/api/bots/:botId/config/:key",
    { onRequest: [app.authenticate, app.csrfProtection] },
    async (request, reply) => {
      const bot = await app.repositories.bots.find(request.params.botId);
      if (!bot) return reply.code(404).send({ error: "机器人不存在" });
      if (bot.archivedAt) return reply.code(409).send({ error: "机器人已归档" });
      return {
        removed: await app.repositories.config.remove(request.params.key, request.params.botId),
      };
    },
  );
};
