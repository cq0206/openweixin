import { mkdir } from "node:fs/promises";
import path from "node:path";
import { types } from "wechaty";
import { ChatContentPart } from "../types.js";

type ParsedIncoming = {
  text: string;
  content: string | ChatContentPart[];
};

function mimeByFileName(filename: string): string {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".gif")) return "image/gif";
  return "image/jpeg";
}

async function readMessageText(message: any): Promise<string> {
  if (message.room() && typeof message.mentionText === "function") {
    const mentionText = await message.mentionText();
    if (typeof mentionText === "string") {
      return mentionText.trim();
    }
  }
  return String(message.text?.() ?? "").trim();
}

function sanitizeFileName(name: string): string {
  return name.replace(/[^\w.\-]+/g, "_");
}

async function saveIncomingFile(fileBox: any, mediaDir: string): Promise<string> {
  await mkdir(mediaDir, { recursive: true });
  const filename = sanitizeFileName(fileBox.name || `incoming_${Date.now()}.bin`);
  const target = path.join(path.resolve(mediaDir), `${Date.now()}_${filename}`);
  await fileBox.toFile(target, true);
  return target;
}

export async function parseIncomingMessage(message: any, mediaDir: string): Promise<ParsedIncoming> {
  const msgType = message.type();
  const text = await readMessageText(message);

  if (msgType === types.Message.Text) {
    return {
      text,
      content: text,
    };
  }

  if (msgType === types.Message.Image) {
    const fileBox = await message.toFileBox();
    const fileName = fileBox.name || "image.jpg";
    const mimeType = mimeByFileName(fileName);
    const imageBuffer = await fileBox.toBuffer();

    const parts: ChatContentPart[] = [];
    if (text) {
      parts.push({ type: "text", text });
    }
    parts.push({
      type: "image_url",
      image_url: {
        url: `data:${mimeType};base64,${imageBuffer.toString("base64")}`,
      },
    });

    return {
      text,
      content: parts,
    };
  }

  if (
    msgType === types.Message.Audio
    || msgType === types.Message.Video
    || msgType === types.Message.Attachment
  ) {
    const fileBox = await message.toFileBox();
    const filePath = await saveIncomingFile(fileBox, mediaDir);
    const fileSummary = [
      `用户发送了媒体文件: ${fileBox.name || "unknown"}`,
      `类型: ${types.Message[msgType] || msgType}`,
      `本地临时路径: ${filePath}`,
    ].join("\n");

    return {
      text,
      content: text ? `${text}\n\n${fileSummary}` : fileSummary,
    };
  }

  const fallback = text || `收到暂未处理的微信消息类型: ${types.Message[msgType] || msgType}`;
  return {
    text,
    content: fallback,
  };
}

