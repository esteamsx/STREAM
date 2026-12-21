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

test("the bot service uses GitHub source and preserves Heroku, PostgreSQL, and MongoDB deployment dependencies", () => {
  const pkg = JSON.parse(read("../bot-service/package.json"));
  assert.equal(pkg.dependencies["@google-cloud/storage"], undefined);
  assert.ok(pkg.dependencies.pg);
  assert.ok(pkg.dependencies.mongodb);
  const blueprint = read("../bot-service/render.yaml");
  for (const key of ["INTERNAL_API_KEY", "BOT_SESSION_MONGODB_URI", "DATABASE_URL", "HEROKU_API_KEY", "BOT_GITHUB_TOKEN"]) assert.ok(blueprint.includes(key), `render.yaml lacks ${key}`);
  assert.doesNotMatch(blueprint, /FIREBASE_STORAGE|FIREBASE_SERVICE_ACCOUNT|GOOGLE_CLOUD_PROJECT|mountPath/);
  assert.ok(fs.existsSync(new URL("../bot-service/github-source-store.js", import.meta.url)));
  assert.equal(fs.existsSync(new URL("../bot-service/firebase-source-store.js", import.meta.url)), false);
  assert.equal(fs.existsSync(new URL("../bot-service/railway.json", import.meta.url)), false);
});

test("ZIP upload and file-manager source paths are removed and the dashboard uses the existing Base URL editor pattern", () => {
  const service = read("../bot-service/bot-server.js");
  const routes = read("../routes/bot-hosting.js");
  const admin = read("../views/admin.js");
  assert.match(service, /\/internal\/admin\/source\/repository/);
  assert.match(routes, /\/api\/admin\/bot-source\/repository/);
  assert.doesNotMatch(service + routes, /bot-source\/upload|bot-source\/files|bot-source\/versions/);
  assert.match(admin, /id="srcRepoUrl"/);
  assert.match(admin, /class="cs-input"/);
  assert.match(admin, /csBaseUrl/);
  assert.doesNotMatch(admin, /id="srcZipFile"|id="srcFileList"|multipart\/form-data/);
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
