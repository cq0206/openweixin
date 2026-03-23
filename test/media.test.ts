import test from "node:test";
import assert from "node:assert/strict";
import { parseOutboundChunks } from "../src/media/protocol.js";

test("parses text and image chunks", () => {
  const chunks = parseOutboundChunks("你好![图](https://example.com/a.jpg)收到了");
  assert.equal(chunks.length, 3);
  assert.deepEqual(chunks[0], { type: "text", text: "你好" });
  assert.equal(chunks[1].type, "image");
  assert.deepEqual(chunks[2], { type: "text", text: "收到了" });
});

test("parses file/audio/video protocol", () => {
  const chunks = parseOutboundChunks("[audio:https://a.com/x.mp3] [video:/tmp/v.mp4] [file:/tmp/a.pdf]");
  assert.equal(chunks.length, 3);
  assert.equal(chunks[0].type, "audio");
  assert.equal(chunks[1].type, "video");
  assert.equal(chunks[2].type, "file");
});

