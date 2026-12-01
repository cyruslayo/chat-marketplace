import assert from "node:assert/strict";
import test from "node:test";
import { createSseFrameParser, type SseFrame } from "../apps/local-guest/src/turn-stream.js";

test("createSseFrameParser parses frames split across arbitrary chunk boundaries", () => {
  const frames: SseFrame[] = [];
  const parser = createSseFrameParser((frame) => frames.push(frame));

  parser.push("event: turn.star");
  parser.push("ted\ndata: {\"turnId\":");
  parser.push("\"t1\"}\n\nevent: tool.started\r\ndata: {\"label\":\"Checking");
  parser.push(" verified stays…\"}\r\n\r\n");
  parser.push(": keepalive comment\n\n");
  parser.push("data: {\"ok\":true}");
  parser.finish();

  assert.deepEqual(frames, [
    { event: "turn.started", data: "{\"turnId\":\"t1\"}" },
    { event: "tool.started", data: "{\"label\":\"Checking verified stays…\"}" },
    { event: "message", data: "{\"ok\":true}" },
  ]);
});
