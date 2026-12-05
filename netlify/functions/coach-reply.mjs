// Owner's replies on the coaching page.
// GET  /api/coach-reply        -> { replies: { [postId]: { text, text_en, at } } }
// POST /api/coach-reply        -> { key, post, text, text_en }  (owner only; empty text removes the reply)
import { reply, store, isOwner, clean, validId } from "../lib/coach-shared.mjs";

export default async (req, context) => {
  const s = store(context, "coach-replies");
  if (req.method === "GET") {
    const r = (await s.get("all", { type: "json" })) || {};
    return reply({ replies: r });
  }
  if (req.method !== "POST") return reply({ error: "method_not_allowed" }, 405);
  let b = {};
  try { b = await req.json(); } catch { return reply({ error: "bad_request" }, 400); }
  if (!isOwner(b.key)) return reply({ error: "not_owner" }, 403);
  if (b.check) return reply({ ok: true });
  if (!validId(b.post)) return reply({ error: "bad_post" }, 400);
  for (let i = 0; i < 8; i++) {
    const cur = await s.getWithMetadata("all", { type: "json" });
    const all = (cur && cur.data) || {};
    const text = clean(b.text, 8000), text_en = clean(b.text_en, 8000);
    if (text) all[b.post] = { text, text_en, at: new Date().toISOString() };
    else delete all[b.post];
    const res = cur && cur.etag
      ? await s.setJSON("all", all, { onlyIfMatch: cur.etag })
      : await s.setJSON("all", all, { onlyIfNew: true });
    if (res.modified) return reply({ ok: true, reply: all[b.post] || null });
  }
  return reply({ error: "busy" }, 503);
};

export const config = { path: "/api/coach-reply" };
