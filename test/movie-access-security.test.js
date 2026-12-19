import test from "node:test";
import assert from "node:assert/strict";
import { Writable } from "node:stream";
import {
  PLAYBACK_GRANT_TTL_MS,
  normalizedSelection,
  signMoviePlaybackGrant,
  verifyMoviePlaybackGrant,
} from "../services/movie-access-grants.js";
import { streamWithIdleTimeout } from "../services/movie-stream-pipeline.js";

const key = "focused-test-signing-key";
const selection = normalizedSelection({
  subjectId: "subject_123",
  slug: "example-movie",
  season: 1,
  episode: 2,
  resolution: "720p",
});

test("movie grants are scoped to user, selection, action, and expiry", () => {
  const now = 1_000_000;
  const token = signMoviePlaybackGrant({ uid: "user-a", selection, action: "play", key, now });
  assert.ok(token);
  assert.equal(verifyMoviePlaybackGrant(token, { uid: "user-a", selection, action: "play", key, now: now + 1 }), true);
  assert.equal(verifyMoviePlaybackGrant(token, { uid: "user-b", selection, action: "play", key, now: now + 1 }), false);
  assert.equal(verifyMoviePlaybackGrant(token, { uid: "user-a", selection, action: "download", key, now: now + 1 }), false);
  assert.equal(verifyMoviePlaybackGrant(token, { uid: "user-a", selection: { ...selection, resolution: "1080" }, action: "play", key, now: now + 1 }), false);
  assert.equal(verifyMoviePlaybackGrant(token, { uid: "user-a", selection, action: "play", key, now: now + PLAYBACK_GRANT_TTL_MS }), false);

  const changedPayload = (token[0] === "A" ? "B" : "A") + token.slice(1);
  assert.equal(verifyMoviePlaybackGrant(changedPayload, { uid: "user-a", selection, action: "play", key, now: now + 1 }), false);
});

test("movie selection normalization rejects invalid identifiers and unsupported resolutions", () => {
  assert.equal(normalizedSelection({ subjectId: "x", slug: "example", season: 1, episode: 1, resolution: "360" }), null);
  assert.equal(normalizedSelection({ subjectId: "subject_123", slug: "example", season: 1, episode: 1, resolution: "2160" }), null);
});

test("stream monitor ends an upstream response that stalls after sending initial bytes", async () => {
  const body = new ReadableStream({
    start(controller) { controller.enqueue(new Uint8Array([1, 2, 3])); },
  });
  const response = new Response(body, { headers: { "content-length": "3" } });
  const received = [];
  const destination = new Writable({ write(chunk, encoding, callback) { received.push(...chunk); callback(); } });
  const result = await streamWithIdleTimeout(response, destination, "test", { idleTimeoutMs: 25, onError() {} });
  assert.equal(result.error?.code, "MOVIE_STREAM_IDLE_TIMEOUT");
  assert.deepEqual(received, [1, 2, 3]);
});

test("stream monitor detects a response truncated before its declared content length", async () => {
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array([1, 2]));
      controller.close();
    },
  });
  const response = new Response(body, { headers: { "content-length": "5" } });
  const received = [];
  const destination = new Writable({ write(chunk, encoding, callback) { received.push(...chunk); callback(); } });
  const result = await streamWithIdleTimeout(response, destination, "test", { idleTimeoutMs: 250, onError() {} });
  assert.equal(result.error?.code, "MOVIE_STREAM_TRUNCATED");
  assert.deepEqual(received, [1, 2]);
});
