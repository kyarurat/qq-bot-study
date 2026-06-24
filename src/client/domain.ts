export interface Bot {
  id: string;
  name: string;
  enabled: boolean;
  archivedAt: string | null;
  hasApiKey: boolean;
  hasSecret: boolean;
  createdAt: string;
  updatedAt: string;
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

export interface ResolvedConfig {
  key: string;
  valueType: "string" | "number" | "boolean" | "json";
  description: string | null;
  defaultValue: unknown;
  overrideValue: unknown | null;
  effectiveValue: unknown;
  source: "bot" | "global" | "default";
}
