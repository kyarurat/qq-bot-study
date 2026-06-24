import type { FastifyPluginAsync } from "fastify";

interface Message {
  id: number;
  author: string;
  content: string;
  createdAt: string;
}

interface CreateMessageBody {
  content: string;
}

const messages: Message[] = [
  {
    id: 1,
    author: "system",
    content: "这里暂时是本地消息。以后可以把 QQ 收到的事件写入这里。",
    createdAt: new Date().toISOString(),
  },
];

let nextMessageId = 2;

export const apiRoutes: FastifyPluginAsync = async (app) => {
  app.get("/api/health", async () => ({ status: "ok", time: new Date().toISOString() }));

  app.get(
    "/api/messages",
    { onRequest: app.authenticate },
    async () => ({ messages }),
  );

  app.post<{ Body: CreateMessageBody }>(
    "/api/messages",
    {
      onRequest: [app.authenticate, app.csrfProtection],
      schema: {
        body: {
          type: "object",
          additionalProperties: false,
          required: ["content"],
          properties: {
            content: { type: "string", minLength: 1, maxLength: 500 },
          },
        },
      },
    },
    async (request, reply) => {
      const content = request.body.content.trim();

      if (!content) {
        return reply.code(400).send({ error: "content 不能为空" });
      }

      const message: Message = {
        id: nextMessageId++,
        author: request.session.get("user")?.username ?? "admin",
        content,
        createdAt: new Date().toISOString(),
      };

      messages.push(message);
      return reply.code(201).send({ message });
    },
  );
};
