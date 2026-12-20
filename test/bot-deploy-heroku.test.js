import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (path) => fs.readFileSync(new URL(path, import.meta.url), "utf8");
const site = read("../server.js") + "\n" + read("../routes/bot-hosting.js");

test("the site's bot routes no longer read or write Firestore for deployments or the deploy API key", () => {
  assert.doesNotMatch(site, /botDeployments|botServiceSettings|BOT_DEPLOY_API_KEY_SETTINGS/);
});

test("deploy API key and service-bot lookup go through the bot service's internal API", () => {
  assert.match(site, /botServiceFetch\("\/internal\/admin\/deploy-api-key"\)/);
  assert.match(site, /botServiceFetch\("\/internal\/admin\/deploy-api-key", \{ method: "POST"/);
  assert.match(site, /botServiceFetch\("\/internal\/bots\/connected"\)/);
});

test("every bot-service route the site calls exists in the bot service", () => {
  const service = read("../bot-service/bot-server.js");
  const called = new Set([...site.matchAll(/botServiceFetch\(\s*[`"](\/internal\/[^`"?$]*)/g)].map((m) => m[1].replace(/\/$/, "")));
  assert.ok(called.size > 8);
  for (const route of called) {
    const pattern = route.replace(/\/(?:bots)\/$/, "/bots");
    const exists = service.includes(`"${pattern}"`) || service.includes(`"${pattern}/`) || service.includes(`${pattern}/:`) || /\/internal\/bots\/$/.test(route);
    assert.ok(exists, `bot service lacks ${route}`);
  }
});

test("the bot service has no Firebase dependency and ships a Render blueprint with a persistent disk for uploaded bot source", () => {
  const pkg = JSON.parse(read("../bot-service/package.json"));
  assert.equal(pkg.dependencies["firebase-admin"], undefined);
  assert.ok(pkg.dependencies.pg);
  const blueprint = read("../bot-service/render.yaml");
  for (const key of ["INTERNAL_API_KEY", "BOT_SESSION_MONGODB_URI", "BOT_SOURCE_DIR", "SITE_BASE_URL", "mountPath"]) assert.ok(blueprint.includes(key), `render.yaml lacks ${key}`);
  assert.equal(fs.existsSync(new URL("../bot-service/bot-firebase.js", import.meta.url)), false);
  assert.equal(fs.existsSync(new URL("../bot-service/github-source.js", import.meta.url)), false);
  assert.equal(fs.existsSync(new URL("../bot-service/railway.json", import.meta.url)), false);
});

test("plan is resolved on the server and the browser cannot supply it", () => {
  const routes = read("../routes/bot-hosting.js");
  assert.match(routes, /plan: planOf\(req\)/);
  assert.doesNotMatch(routes, /req\.body\??\.plan|req\.query\.plan/);
  const view = read("../views/deploy-bot.js");
  assert.doesNotMatch(view, /plan:\s*['"]|plan=/, "the page never sends a plan");
});

test("the deploy page and its status vocabulary are unchanged by the migration", () => {
  const view = read("../views/deploy-bot.js");
  for (const status of ["downloading", "extracting", "installing", "starting", "pairing", "connected", "needs_repair", "disconnected"]) assert.ok(view.includes(status), status);
  assert.doesNotMatch(view, /herokuapp|HEROKU_API_KEY/);
});
