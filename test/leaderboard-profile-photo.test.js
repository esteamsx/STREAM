import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { leaderboardProfilePhoto } from "../services/leaderboard-profile-photo.js";

const route = await readFile(new URL("../routes/achievements.js", import.meta.url), "utf8");

test("XP leaderboard resolves stored image data through the existing avatar proxy", () => {
  const dataUrl = "data:image/png;base64,QUJD";
  const version = createHash("sha1").update(dataUrl).digest("hex").slice(0, 10);
  assert.equal(
    leaderboardProfilePhoto("admin_uid_123", { photoURL: dataUrl }),
    `/api/chess/avatar/admin_uid_123?v=${version}`,
  );
});

test("XP leaderboard preserves safe photo URLs and respects photo privacy", () => {
  assert.equal(
    leaderboardProfilePhoto("user_uid_123", { photoURL: "https://images.example/user.webp" }),
    "https://images.example/user.webp",
  );
  assert.equal(
    leaderboardProfilePhoto("user_uid_123", { photoURL: "data:image/png;base64,QUJD", showProfilePhoto: false }),
    null,
  );
  assert.equal(leaderboardProfilePhoto("user_uid_123", { photoURL: "javascript:alert(1)" }), null);
});

test("achievements leaderboard route uses the profile-photo resolver for each ranked account", () => {
  assert.match(route, /photo:\s*leaderboardProfilePhoto\(row\.uid,\s*profile\)/);
});
