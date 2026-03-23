import { mkdir, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { FileBox } from "file-box";

const DATA_URI_RE = /^data:([^;,]+)?(;base64)?,(.*)$/s;

const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "audio/mpeg": ".mp3",
  "audio/wav": ".wav",
  "audio/ogg": ".ogg",
  "video/mp4": ".mp4",
  "application/pdf": ".pdf",
};

function sanitizeFileName(name: string): string {
  return name.replace(/[^\w.\-]+/g, "_");
}

async function fileBoxFromDataUri(source: string, tempDir: string): Promise<FileBox> {
  const match = DATA_URI_RE.exec(source);
  if (!match) {
    throw new Error("Invalid data URI");
  }

  const mimeType = match[1] || "application/octet-stream";
  const isBase64 = Boolean(match[2]);
  const dataPart = match[3] || "";

  const buffer = isBase64
    ? Buffer.from(dataPart, "base64")
    : Buffer.from(decodeURIComponent(dataPart), "utf8");

  const ext = MIME_TO_EXT[mimeType] ?? ".bin";
  const filename = `owx_${Date.now()}_${Math.random().toString(36).slice(2, 8)}${ext}`;
  const fullDir = path.resolve(tempDir);
  const filePath = path.join(fullDir, filename);

  await mkdir(fullDir, { recursive: true });
  await writeFile(filePath, buffer);
  return FileBox.fromFile(filePath);
}

export async function resolveOutboundSource(
  source: string,
  cwd: string,
  tempDir = path.join(os.tmpdir(), "openweixin-outgoing"),
): Promise<FileBox> {
  const trimmed = source.trim();
  if (!trimmed) {
    throw new Error("Empty media source");
  }

  if (/^https?:\/\//i.test(trimmed)) {
    return FileBox.fromUrl(trimmed);
  }

  if (trimmed.startsWith("data:")) {
    return fileBoxFromDataUri(trimmed, tempDir);
  }

  const absolutePath = path.resolve(cwd, trimmed);
  return FileBox.fromFile(absolutePath);
}

