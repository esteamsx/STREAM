import test from "node:test";
import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import { FirebaseSourceStore } from "../firebase-source-store.js";
import { loadConfig } from "../config.js";
import { makeZip, botFiles } from "./helpers/zip-builder.js";

// These are mocked/offline tests. They do not prove Firebase credentials,
// bucket IAM, Heroku deployment, or network connectivity.
test("Firebase source storage reports durable configuration without local disk", () => {
  const config = loadConfig({ INTERNAL_API_KEY: "test", BOT_WORK_DIR: os.tmpdir() });
  const fakeBucket = { file() { throw new Error("network must not be used"); } };
  const source = new FirebaseSourceStore({ bucketName: "mock-project.appspot.com", bucket: fakeBucket, store: {}, config });
  const status = source.storageStatus();
  assert.equal(status.provider, "firebase-storage");
  assert.equal(status.ready, true);
  assert.equal(status.persistent, true);
  assert.match(status.path, /^gs:\/\/mock-project\.appspot\.com\//);
});

test("Firebase source storage validates an archive in a temporary workspace", () => {
  const config = loadConfig({ INTERNAL_API_KEY: "test", BOT_HEROKU_STACK: "cnb", BOT_WORK_DIR: path.join(os.tmpdir(), "esbot-test-work") });
  const source = new FirebaseSourceStore({ bucketName: "mock-project.appspot.com", bucket: {}, store: {}, config });
  const info = source.inspectArchive(makeZip(botFiles()));
  assert.ok(info.entries.some((entry) => entry.rel === "package.json"));
  assert.equal(info.packageName, "demo-bot");
});
