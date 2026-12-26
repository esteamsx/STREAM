import crypto from "crypto";

/**
 * GitHub's own documented webhook verification: HMAC-SHA256 of the raw request body, using a secret only this
 * website and the GitHub webhook configuration know. express.json()'s own `verify` hook (already set up for
 * every JSON route in server.js) captures req.rawBody -- the signature is computed over those exact bytes, never
 * over a re-serialized copy, which would not match GitHub's signature even for byte-identical JSON content.
 */
function validSignature(req, secret) {
  const header = req.get("x-hub-signature-256");
  if (!header || !req.rawBody || !secret) return false;
  const expected = "sha256=" + crypto.createHmac("sha256", secret).update(req.rawBody).digest("hex");
  const a = Buffer.from(header), b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function registerGitHubWebhookRoutes(app, { botServiceFetch, webhookSecret, watchedRepo, log = console }) {
  // Several commits pushed within a few seconds (a normal `git push` of a small branch) must produce ONE update
  // wave, not one per commit. Coalesced per repo; only the last commit of the burst is ever acted on.
  const pending = new Map();
  const DEBOUNCE_MS = 10_000;

  async function actOnPush(commitSha) {
    try {
      const refreshed = await botServiceFetch("/internal/bots/source/refresh", { method: "POST" });
      const sha = refreshed?.sha256 || commitSha;
      const result = await botServiceFetch("/internal/bots/notify-update", { method: "POST", body: JSON.stringify({ commitSha: sha }) });
      log.info?.(`[github-webhook] notified ${result.notified}/${result.total} active bot(s) of commit ${sha.slice(0, 7)} (${result.failed} failed)`);
    } catch (err) {
      log.error?.("[github-webhook] could not process push:", err && err.message);
    }
  }

  app.post("/api/webhooks/github", (req, res) => {
    // Answer GitHub immediately either way -- it retries on anything but a fast 2xx, and the real work happens
    // after the debounce window regardless.
    if (!validSignature(req, webhookSecret)) return res.status(401).json({ error: "Invalid signature." });

    const event = req.get("x-github-event");
    if (event === "ping") return res.json({ ok: true });
    if (event !== "push") return res.json({ ok: true, ignored: event || "unknown" });

    const payload = req.body || {};
    const repoFullName = payload.repository?.full_name;
    const ref = payload.ref;
    const commitSha = payload.after;
    if (!repoFullName || !commitSha || /^0{40}$/.test(commitSha)) return res.json({ ok: true, ignored: "no commit" }); // branch/tag deletion
    if (watchedRepo && repoFullName.toLowerCase() !== watchedRepo.toLowerCase()) return res.json({ ok: true, ignored: "unwatched repo" });
    if (ref && !/\/(main|master)$/.test(ref)) return res.json({ ok: true, ignored: "non-default branch" });

    const existing = pending.get(repoFullName);
    if (existing) clearTimeout(existing.timer);
    pending.set(repoFullName, {
      sha: commitSha,
      timer: setTimeout(() => { pending.delete(repoFullName); actOnPush(commitSha); }, DEBOUNCE_MS),
    });

    res.json({ ok: true, queued: true });
  });
}
