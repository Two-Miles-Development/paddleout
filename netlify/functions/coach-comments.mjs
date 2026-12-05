// Visitor comments on each exchange of the coaching page.
// GET  /api/coach-comments?post=ID     -> { comments: [{ id, name, text, at }] }
// GET  /api/coach-comments?counts=1    -> { counts: { [postId]: n } }
// POST /api/coach-comments             -> { post, name, text, website }   (website = spam trap, must be empty)
// POST /api/coach-comments             -> { key, post, remove: commentId } (owner only: hide a comment)
import { reply, store, isOwner, clean, validId, hashIp } from "../lib/coach-shared.mjs";

const MAX_PER_DAY = 10;

async function update(s, key, fn) {
  for (let i = 0; i < 8; i++) {
    const cur = await s.getWithMetadata(key, { type: "json" });
    const next = fn((cur && cur.data) || []);
    const res = cur && cur.etag
      ? await s.setJSON(key, next, { onlyIfMatch: cur.etag })
      : await s.setJSON(key, next, { onlyIfNew: true });
    if (res.modified) return next;
    await new Promise((r) => setTimeout(r, 30 + Math.random() * 120));
  }
  throw new Error("busy");
}

export default async (req, context) => {
  const s = store(context, "coach-comments");
  const url = new URL(req.url);
  if (req.method === "GET") {
    if (url.searchParams.get("counts")) {
      const list = await s.list({ prefix: "post/" });
      const counts = {};
      for (const b of list.blobs) {
        const arr = (await s.get(b.key, { type: "json" })) || [];
        counts[b.key.slice(5)] = arr.length;
      }
      return reply({ counts });
    }
    const post = url.searchParams.get("post");
    if (!validId(post)) return reply({ error: "bad_post" }, 400);
    const arr = (await s.get("post/" + post, { type: "json" })) || [];
    return reply({ comments: arr });
  }
  if (req.method !== "POST") return reply({ error: "method_not_allowed" }, 405);
  let b = {};
  try { b = await req.json(); } catch { return reply({ error: "bad_request" }, 400); }
  if (!validId(b.post)) return reply({ error: "bad_post" }, 400);

  if (b.remove) {
    if (!isOwner(b.key)) return reply({ error: "not_owner" }, 403);
    try {
      const next = await update(s, "post/" + b.post, (arr) => arr.filter((c) => c.id !== b.remove));
      return reply({ ok: true, comments: next });
    } catch { return reply({ error: "busy" }, 503); }
  }

  if (b.website) return reply({ ok: true, comments: [] }); // spam trap: pretend success
  const text = clean(b.text, 1500), name = clean(b.name, 40);
  if (text.length < 2) return reply({ error: "too_short" }, 400);

  const day = new Date().toISOString().slice(0, 10);
  const capKey = "limit/" + day + "/" + hashIp(context, day);
  const used = Number(await s.get(capKey)) || 0;
  if (used >= MAX_PER_DAY) return reply({ error: "limit" }, 429);
  await s.set(capKey, String(used + 1));

  const c = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), name, text, at: new Date().toISOString() };
  try {
    const next = await update(s, "post/" + b.post, (arr) => arr.concat([c]).slice(-500));
    return reply({ ok: true, comments: next });
  } catch { return reply({ error: "busy" }, 503); }
};

export const config = { path: "/api/coach-comments" };
