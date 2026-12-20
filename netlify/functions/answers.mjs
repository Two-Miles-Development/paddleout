// Anonymous answers to "A Question from the Founder" (main page, #question).
// GET  /api/answers?q=ID                 -> { answers: [{ id, text, at }] }
// POST /api/answers  { q, text, name, website } -> adds an answer (name optional; empty = anonymous) (website = spam trap, must be empty)
// POST /api/answers  { key, q, remove }   -> owner hides an answer (OWNER_KEY in Netlify)
// Answers are only accepted while the question is open (start + days in content.json).
import { getStore } from "@netlify/blobs";
import { createHash, timingSafeEqual } from "node:crypto";

const MAX_PER_DAY = 5;
const reply = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
const validId = (s) => /^[a-z0-9-]{1,60}$/.test(String(s || ""));
function isOwner(key) {
  const real = process.env.OWNER_KEY || "";
  if (!real || !key) return false;
  return timingSafeEqual(createHash("sha256").update(String(key)).digest(), createHash("sha256").update(real).digest());
}
async function update(s, key, fn) {
  for (let i = 0; i < 8; i++) {
    const cur = await s.getWithMetadata(key, { type: "json" });
    const next = fn((cur && cur.data) || []);
    const res = cur && cur.etag ? await s.setJSON(key, next, { onlyIfMatch: cur.etag }) : await s.setJSON(key, next, { onlyIfNew: true });
    if (res.modified) return next;
    await new Promise((r) => setTimeout(r, 30 + Math.random() * 120));
  }
  throw new Error("busy");
}
async function questionOpen(req, id) {
  try {
    const r = await fetch(new URL("/content.json", req.url));
    if (!r.ok) return true;
    const d = await r.json();
    const q = (d.questions || []).find((x) => x.id === id);
    if (!q) return false;
    const end = new Date(q.start + "T00:00:00Z").getTime() + ((Number(q.days) || 14) + 1) * 86400000;
    return Date.now() < end;
  } catch { return true; }
}

export default async (req, context) => {
  const live = context && context.deploy && context.deploy.context === "production";
  const s = getStore({ name: live ? "answers" : "answers-preview", consistency: "strong" });
  if (req.method === "GET") {
    const q = new URL(req.url).searchParams.get("q");
    if (!validId(q)) return reply({ error: "bad_question" }, 400);
    let list = (await s.get("q/" + q, { type: "json" })) || [];
    // Deploy previews keep their own test answers; when a preview has none, show the live answers (read only).
    if (!live && !list.length) {
      try { list = (await getStore({ name: "answers", consistency: "strong" }).get("q/" + q, { type: "json" })) || []; } catch {}
    }
    return reply({ answers: list });
  }
  if (req.method !== "POST") return reply({ error: "method_not_allowed" }, 405);
  let b = {};
  try { b = await req.json(); } catch { return reply({ error: "bad_request" }, 400); }
  if (b.check) return isOwner(b.key) ? reply({ ok: true }) : reply({ error: "not_owner" }, 403);
  if (!validId(b.q)) return reply({ error: "bad_question" }, 400);
  if (b.remove) {
    if (!isOwner(b.key)) return reply({ error: "not_owner" }, 403);
    try { return reply({ ok: true, answers: await update(s, "q/" + b.q, (a) => a.filter((x) => x.id !== b.remove)) }); }
    catch { return reply({ error: "busy" }, 503); }
  }
  if (b.website) return reply({ ok: true, answers: [] });
  const text = String(b.text || "").replace(/\r\n?/g, "\n").trim().slice(0, 1500);
  if (text.length < 2) return reply({ error: "too_short" }, 400);
  if (!(await questionOpen(req, b.q))) return reply({ error: "closed" }, 403);
  const day = new Date().toISOString().slice(0, 10);
  const who = createHash("sha256").update(day + "|" + ((context && context.ip) || "")).digest("hex").slice(0, 24);
  const capKey = "limit/" + day + "/" + who;
  const used = Number(await s.get(capKey)) || 0;
  if (used >= MAX_PER_DAY) return reply({ error: "limit" }, 429);
  await s.set(capKey, String(used + 1));
  const name = String(b.name || "").replace(/\s+/g, " ").trim().slice(0, 30);
  // Optional small icon: a JPEG made in the browser (about 96x96). Anything else is ignored.
  const icon = typeof b.icon === "string" && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(b.icon) && b.icon.length < 40000 ? b.icon : "";
  const a = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), name, icon, text, at: new Date().toISOString() };
  try { return reply({ ok: true, answers: await update(s, "q/" + b.q, (arr) => arr.concat([a]).slice(-1000)) }); }
  catch { return reply({ error: "busy" }, 503); }
};
export const config = { path: "/api/answers" };
