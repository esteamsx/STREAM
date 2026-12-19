import { Readable, Transform, pipeline } from "node:stream";

const DEFAULT_IDLE_TIMEOUT_MS = 25_000;

function streamWithIdleTimeout(response, destination, label = "media", { idleTimeoutMs = DEFAULT_IDLE_TIMEOUT_MS, onError = (error, bytes, name) => console.warn("[movies] " + name + " stream ended after " + bytes + " bytes: " + (error.code || error.message)) } = {}) {
  const source = Readable.fromWeb(response.body);
  let transferred = 0;
  let idleTimer = null;
  const rawLength = response.headers.get("content-length");
  const expectedLength = rawLength !== null && /^\d+$/.test(String(rawLength)) ? Number(rawLength) : null;
  const monitor = new Transform({
    transform(chunk, encoding, callback) {
      transferred += chunk.length;
      if (idleTimer) clearTimeout(idleTimer);
      idleTimer = setTimeout(() => monitor.destroy(Object.assign(new Error("Upstream movie stream stopped sending data."), { code: "MOVIE_STREAM_IDLE_TIMEOUT" })), idleTimeoutMs);
      callback(null, chunk);
    },
    flush(callback) {
      if (idleTimer) clearTimeout(idleTimer);
      if (expectedLength !== null && transferred !== expectedLength) {
        callback(Object.assign(new Error("Upstream movie stream ended before the declared content length."), { code: "MOVIE_STREAM_TRUNCATED" }));
        return;
      }
      callback();
    },
  });
  idleTimer = setTimeout(() => monitor.destroy(Object.assign(new Error("Upstream movie stream did not begin sending data."), { code: "MOVIE_STREAM_IDLE_TIMEOUT" })), idleTimeoutMs);
  return new Promise((resolve) => {
    pipeline(source, monitor, destination, (error) => {
      if (idleTimer) clearTimeout(idleTimer);
      if (error && error.code !== "ERR_STREAM_PREMATURE_CLOSE") onError(error, transferred, label);
      resolve({ error: error || null, bytes: transferred });
    });
  });
}

export { DEFAULT_IDLE_TIMEOUT_MS, streamWithIdleTimeout };
