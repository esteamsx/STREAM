import { normalizeWebsite } from "./business-rules.js";

function fail(message, code) {
  return Object.assign(new Error(message), { status: 400, code });
}

/* Same rule the Promote page uses: https only, and only public addresses (assertPublicHttpUrl). Every redirect hop is checked again. */
export async function checkWebsiteActive(rawUrl, deps = {}) {
  const assertUrl = deps.assertUrl || (await import("./url-safety.js")).assertPublicHttpUrl;
  const doFetch = deps.fetch || fetch;
  let url = normalizeWebsite(rawUrl).url;
  if (!/^https:\/\//i.test(url)) throw fail("The website must start with https://", "business/bad-website");
  for (let hop = 0; hop < 4; hop += 1) {
    try { await assertUrl(url); } catch { throw fail("That website could not be reached or is not allowed. Check the address and try again.", "business/site-unreachable"); }
    let res;
    try {
      res = await doFetch(url, { method: "GET", redirect: "manual", signal: AbortSignal.timeout(7000), headers: { "User-Agent": "ESTeamsTV-BusinessCheck/1.0", Accept: "text/html,*/*" } });
    } catch {
      throw fail("That website did not respond. Make sure it is online and try again.", "business/site-unreachable");
    }
    try { if (res.body && res.body.cancel) await res.body.cancel(); } catch { /* body already closed */ }
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
      url = new URL(res.headers.get("location"), url).toString();
      if (!/^https:\/\//i.test(url)) throw fail("That website redirects to an insecure address.", "business/bad-website");
      continue;
    }
    const ok = res.status < 400 || [401, 403, 405, 429].includes(res.status);
    if (!ok) throw fail(`That website returned an error (${res.status}). Make sure it is online and try again.`, "business/site-unreachable");
    return { ok: true, status: res.status, finalUrl: url, checkedAt: Date.now() };
  }
  throw fail("That website redirects too many times.", "business/site-unreachable");
}
