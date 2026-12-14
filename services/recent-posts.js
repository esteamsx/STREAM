const FIELDS = ["uid", "createdAt", "visibility", "moderationStatus", "moderationReviewedAt", "text"];
const WINDOW = 100;
const DELTA_EVERY_MS = 2 * 60 * 1000;
const RELOAD_EVERY_MS = 3 * 60 * 60 * 1000;

export function createRecentPosts({ db, now = () => Date.now() } = {}) {
  let rows = [];
  let loadedAt = null;
  let checkedAt = 0;
  let inflight = null;

  const toRows = (snap) => snap.docs.map((d) => ({ id: d.id, ...d.data() }));

  async function refresh() {
    const posts = db.collection("posts");
    const t = now();
    if (loadedAt === null || t - loadedAt >= RELOAD_EVERY_MS || !rows.length) {
      rows = toRows(await posts.orderBy("createdAt", "desc").limit(WINDOW).select(...FIELDS).get());
      loadedAt = t;
    } else {
      const fresh = toRows(await posts.where("createdAt", ">", rows[0].createdAt).orderBy("createdAt", "desc").limit(WINDOW).select(...FIELDS).get());
      if (fresh.length) rows = [...fresh, ...rows].slice(0, WINDOW);
    }
    checkedAt = t;
  }

  async function list() {
    if (loadedAt === null || now() - checkedAt >= DELTA_EVERY_MS) {
      if (!inflight) inflight = refresh().finally(() => { inflight = null; });
      await inflight;
    }
    return rows;
  }

  return { list };
}
