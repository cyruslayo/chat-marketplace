import test from "node:test";
import assert from "node:assert/strict";
import { bannerWrapped } from "../apps/local-guest/src/html-banner.js";
import { createHttpResponseLike } from "../packages/platform-core/src/http-fetch-shim.js";
import type { HttpResponseLike } from "../packages/platform-core/src/http-like.js";

test("2.1c: non-streaming writeHead + end(body) keeps identical behavior", async () => {
  const stream = createHttpResponseLike();
  stream.response.setHeader("Set-Cookie", ["a=1; HttpOnly", "b=2; Path=/"]);
  stream.response.writeHead(201, { "Content-Type": "application/json; charset=utf-8" });
  stream.response.end(JSON.stringify({ ok: true }));

  const response = await stream.done;
  assert.equal(response.status, 201);
  assert.deepEqual(response.headers.getSetCookie(), ["a=1; HttpOnly", "b=2; Path=/"]);
  assert.deepEqual(await response.json(), { ok: true });
});

test("2.1d: bannerWrapped passes write(chunk) through without buffering for non-HTML responses", async () => {
  const stream = createHttpResponseLike();
  const wrapped = bannerWrapped(stream.response, "POST", (html) => `${html}<!-- banner -->`);

  wrapped.writeHead(200, { "Content-Type": "text/event-stream; charset=utf-8" });
  const response = await Promise.race([
    stream.done,
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error("stream.done hung through bannerWrapped")), 500)),
  ]);

  const reader = response.body!.getReader();
  const decoder = new TextDecoder();

  wrapped.write("data: chunk-1\n\n");
  const first = await reader.read();
  assert.equal(first.done, false);
  assert.equal(decoder.decode(first.value), "data: chunk-1\n\n");

  wrapped.end();
  const finished = await reader.read();
  assert.equal(finished.done, true);
});

test("2.1d: bannerWrapped still buffers and transforms text/html responses", async () => {
  const writes: string[] = [];
  let endedBody: string | Buffer | undefined;
  const inner: HttpResponseLike = {
    headersSent: false,
    writeHead() { return this; },
    setHeader() { return this; },
    write(chunk) {
      writes.push(typeof chunk === "string" ? chunk : Buffer.from(chunk).toString("utf8"));
      return true;
    },
    end(body) {
      endedBody = body;
      return this;
    },
    destroy() { return this; },
  };
  const wrapped = bannerWrapped(inner, "GET", (html) => html.replace("<body>", "<body><banner/>"));
  wrapped.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
  wrapped.write("<body>");
  assert.equal(writes.length, 0, "HTML chunks are buffered, not flushed immediately");
  wrapped.end("hi</body>");
  assert.equal(Buffer.isBuffer(endedBody) ? endedBody.toString("utf8") : endedBody, "<body><banner/>hi</body>");
});
