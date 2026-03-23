import { OutboundChunk } from "../types.js";

const TOKEN_RE = /!\[([^\]]*)\]\(([^)]+)\)|\[(audio|video|file):([^\]]+)\]/g;

function pushTextChunk(chunks: OutboundChunk[], text: string): void {
  if (!text.trim()) {
    return;
  }
  chunks.push({ type: "text", text: text.trim() });
}

export function parseOutboundChunks(raw: string): OutboundChunk[] {
  const chunks: OutboundChunk[] = [];

  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = TOKEN_RE.exec(raw)) !== null) {
    const [fullMatch, imageAlt, imageSrc, mediaType, mediaSrc] = match;
    const start = match.index;

    if (start > lastIndex) {
      pushTextChunk(chunks, raw.slice(lastIndex, start));
    }

    if (imageSrc) {
      chunks.push({
        type: "image",
        source: imageSrc.trim(),
        alt: imageAlt?.trim() || undefined,
      });
    } else if (mediaType && mediaSrc) {
      chunks.push({
        type: mediaType as "audio" | "video" | "file",
        source: mediaSrc.trim(),
      });
    }

    lastIndex = start + fullMatch.length;
  }

  if (lastIndex < raw.length) {
    pushTextChunk(chunks, raw.slice(lastIndex));
  }

  if (chunks.length === 0 && raw.trim()) {
    chunks.push({ type: "text", text: raw.trim() });
  }

  return chunks;
}
