import type { FastifyPluginAsync } from "fastify";

interface BotParams {
  botId: string;
}

interface ListMessagesQuery {
  limit?: number;
  cursor?: string;
}

interface CreateMessageBody {
  content: string;
}

export const messageRoutes: FastifyPluginAsync = async (app) => {
  app.get<{ Params: BotParams; Querystring: ListMessagesQuery }>(
    "/api/bots/:botId/messages",
    {
      onRequest: app.authenticate,
      schema: {
        querystring: {
          type: "object",
          additionalProperties: false,
          properties: {
            limit: { type: "integer", minimum: 1, maximum: 100, default: 50 },
            cursor: { type: "string", minLength: 1, maxLength: 1000 },
          },
        },
      },
    },
    async (request, reply) => {
      const bot = await app.repositories.bots.find(request.params.botId);
      if (!bot) return reply.code(404).send({ error: "机器人不存在" });

      try {
        return await app.repositories.messages.list(request.params.botId, {
          limit: request.query.limit ?? 50,
          ...(request.query.cursor ? { cursor: request.query.cursor } : {}),
        });
      } catch (error) {
        return reply.code(400).send({
          error: error instanceof Error ? error.message : "无效的消息游标",
        });
      }
    },
  );

  app.post<{ Params: BotParams; Body: CreateMessageBody }>(
    "/api/bots/:botId/messages",
    {
      onRequest: [app.authenticate, app.csrfProtection],
      schema: {
        body: {
          type: "object",
          additionalProperties: false,
          required: ["content"],
          properties: { content: { type: "string", minLength: 1, maxLength: 500 } },
        },
      },
    },
    async (request, reply) => {
      const bot = await app.repositories.bots.find(request.params.botId);
      if (!bot) return reply.code(404).send({ error: "机器人不存在" });
      if (bot.archivedAt) return reply.code(409).send({ error: "机器人已归档" });

      const content = request.body.content.trim();
      if (!content) return reply.code(400).send({ error: "content 不能为空" });

      const message = await app.repositories.messages.create({
        botId: bot.id,
        direction: "inbound",
        author: request.session.get("user")?.username ?? "admin",
        content,
      });
      return reply.code(201).send({ message });
    },
  );
};
