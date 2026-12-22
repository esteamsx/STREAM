// Structure checks for the redesigned pages (no browser needed). Behaviour is covered by the headless-browser run described in the implementation report.
import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { renderDeployBot } from "../views/deploy-bot.js";
import { renderAdmin } from "../views/admin.js";

const scripts = (html) => [...html.matchAll(/<script nonce="__CSP_NONCE__">([\s\S]*?)<\/script>/g)].map((m) => m[1]);

test("deployment page: two navigation boxes, sheets, no server-name or inline number fields", () => {
  const html = renderDeployBot({});
  assert.match(html, /id="navServers"/);
  assert.match(html, /id="navDeploy"/);
  assert.match(html, /id="serversOverlay"/);
  assert.match(html, /id="deployOverlay"/);
  assert.doesNotMatch(html, /id="botLabel"|Server label/);
  assert.doesNotMatch(html, /id="botNumber"/);
  assert.doesNotMatch(html, /30 Days Server|My Premium Server/);
  for (const code of scripts(html)) assert.doesNotThrow(() => new vm.Script(code));
});

test("deployment page keeps the existing server-management tabs and the rollover flow", () => {
  const html = renderDeployBot({});
  for (const tab of ["overview", "console", "power", "settings", "activity"]) assert.match(html, new RegExp(`data-tab="${tab}"`));
  assert.match(html, /id="rolloverOverlay"/);
  assert.match(html, /\/api\/bots\/' \+ b\.id \+ '\/deploy|'\/api\/bots\/' \+ b\.id \+ '\/deploy'/);
  assert.match(html, /\/api\/server-claims/);
});

test("deployment page never sends a label or a phone number when buying a server", () => {
  const html = renderDeployBot({});
  assert.match(html, /api\('POST', '\/api\/server-claims', \{ planId: selected\.id \}\)/);
});

test("admin page: category boxes replace the sidebar, every existing card is still present", () => {
  const html = renderAdmin({});
  assert.doesNotMatch(html, /class="ad-sidebar"/);
  assert.match(html, /Admin category navigation/);
  const ids = ["maintenanceCard", "pageLocksCard", "pushCard", "weeklyActivityReviewCard", "achAdminCard", "coinsCard", "fakeCoinsCard", "bonusCard", "giveawayCard", "tpCodeCard", "movieApiCodeCard", "withdrawalsCard", "cryptoDepositsCard", "businessCard", "businessPremiumUsers", "usersCard", "bannedCard", "verifyCard", "promoReviewsCard", "faceIdsCard", "deviceBansCard", "crlogCard", "csCard", "adsCard", "botsCard", "srcCard", "storageCard", "dbUsageCard"];
  for (const id of ids) {
    assert.match(html, new RegExp(`id="${id}"`), `${id} still exists`);
    assert.match(html, new RegExp(`'${id}'`), `${id} is assigned to a category`);
  }
  for (const code of scripts(html)) assert.doesNotThrow(() => new vm.Script(code));
});
