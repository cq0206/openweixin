export type Role = "system" | "user" | "assistant";

export type ChatContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };

export type ChatMessage = {
  role: Role;
  content: string | ChatContentPart[];
};

export type OutboundChunk =
  | { type: "text"; text: string }
  | { type: "image"; source: string; alt?: string }
  | { type: "audio"; source: string }
  | { type: "video"; source: string }
  | { type: "file"; source: string };

export type BridgeEvent = {
  chatId: string;
  senderId: string;
  senderName: string;
  text: string;
  content: string | ChatContentPart[];
  replyText: (text: string) => Promise<void>;
  replyChunks: (chunks: OutboundChunk[]) => Promise<void>;
};

export type BridgeGateway = {
  start: (onEvent: (event: BridgeEvent) => Promise<void>) => Promise<void>;
};
