import type { FastifyPluginAsync, FastifyReply } from "fastify";

interface BotParams {
  botId: string;
}

interface ListBotsQuery {
  includeArchived?: boolean;
}

interface CreateBotBody {
  name: string;
  apiKey: string;
  secret: string;
}

interface UpdateBotBody {
  name?: string;
  enabled?: boolean;
  apiKey?: string;
  secret?: string;
}

async function requireBot(app: Parameters<FastifyPluginAsync>[0], botId: string, reply: FastifyReply) {
  const bot = await app.repositories.bots.find(botId);
  if (!bot) {
    await reply.code(404).send({ error: "机器人不存在" });
    return null;
  }
  return bot;
}

export const botRoutes: FastifyPluginAsync = async (app) => {
  app.get<{ Querystring: ListBotsQuery }>(
    "/api/bots",
    {
      onRequest: app.authenticate,
      schema: {
        querystring: {
          type: "object",
          additionalProperties: false,
          properties: { includeArchived: { type: "boolean", default: false } },
        },
      },
    },
    async (request) => ({
      bots: await app.repositories.bots.list(request.query.includeArchived ?? false),
    }),
  );

  app.post<{ Body: CreateBotBody }>(
    "/api/bots",
    {
      onRequest: [app.authenticate, app.csrfProtection],
      schema: {
        body: {
          type: "object",
          additionalProperties: false,
          required: ["name", "apiKey", "secret"],
          properties: {
            name: { type: "string", minLength: 1, maxLength: 100 },
            apiKey: { type: "string", minLength: 1, maxLength: 512 },
            secret: { type: "string", minLength: 1, maxLength: 512 },
          },
        },
      },
    },
    async (request, reply) => {
      const name = request.body.name.trim();
      if (!name) return reply.code(400).send({ error: "名称不能为空白字符" });
      const bot = await app.repositories.bots.create({
        name,
        apiKey: request.body.apiKey,
        secret: request.body.secret,
      });
      return reply.code(201).send({ bot });
    },
  );

  app.get<{ Params: BotParams }>(
    "/api/bots/:botId",
    { onRequest: app.authenticate },
    async (request, reply) => {
      const bot = await requireBot(app, request.params.botId, reply);
      return bot ? { bot } : reply;
    },
  );

  app.patch<{ Params: BotParams; Body: UpdateBotBody }>(
    "/api/bots/:botId",
    {
      onRequest: [app.authenticate, app.csrfProtection],
      schema: {
        body: {
          type: "object",
          additionalProperties: false,
          minProperties: 1,
          properties: {
            name: { type: "string", minLength: 1, maxLength: 100 },
            enabled: { type: "boolean" },
            apiKey: { type: "string", minLength: 1, maxLength: 512 },
            secret: { type: "string", minLength: 1, maxLength: 512 },
          },
        },
      },
    },
    async (request, reply) => {
      const current = await requireBot(app, request.params.botId, reply);
      if (!current) return reply;
      if (current.archivedAt) {
        return reply.code(409).send({ error: "请先恢复已归档的机器人" });
      }

      const name = request.body.name !== undefined ? request.body.name.trim() : undefined;
      if (name !== undefined && !name) {
        return reply.code(400).send({ error: "名称不能为空白字符" });
      }

      const bot = await app.repositories.bots.update(request.params.botId, {
        ...request.body,
        ...(name !== undefined ? { name } : {}),
      });
      if (!bot) return reply.code(404).send({ error: "机器人不存在" });
      return { bot };
    },
  );

  app.post<{ Params: BotParams }>(
    "/api/bots/:botId/archive",
    { onRequest: [app.authenticate, app.csrfProtection] },
    async (request, reply) => {
      const current = await requireBot(app, request.params.botId, reply);
      if (!current) return reply;
      const bot = current.archivedAt
        ? current
        : await app.repositories.bots.archive(request.params.botId);
      return { bot };
    },
  );

  app.post<{ Params: BotParams }>(
    "/api/bots/:botId/restore",
    { onRequest: [app.authenticate, app.csrfProtection] },
    async (request, reply) => {
      const current = await requireBot(app, request.params.botId, reply);
      if (!current) return reply;
      const bot = current.archivedAt
        ? await app.repositories.bots.restore(request.params.botId)
        : current;
      return { bot };
    },
  );
};
