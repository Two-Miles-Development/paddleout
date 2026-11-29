// Cheer counter for the top page ("Send a cheer" button).
// GET  /api/cheer -> { total }
// POST /api/cheer -> adds one cheer, returns { total }
// The total is kept in Netlify Blobs. Deploy previews use a separate store,
// so testing on a preview never changes the live number.
import { getStore } from "@netlify/blobs";
import { createHash } from "node:crypto";

// The page allows one cheer per day per browser. This is a safety net against
// someone sending many requests directly (people on the same office network
// share an address, so it is not set to 1).
const MAX_PER_ADDRESS_PER_DAY = 20;

const reply = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

async function readTotal(store) {
  const r = await store.getWithMetadata("total", { type: "json" });
  if (!r) return { total: 0, etag: null };
  return { total: Number(r.data && r.data.total) || 0, etag: r.etag || null };
}

export default async (req, context) => {
  const live = context && context.deploy && context.deploy.context === "production";
  const store = getStore({ name: live ? "cheers" : "cheers-preview", consistency: "strong" });

  if (req.method === "GET") {
    const { total } = await readTotal(store);
    return reply({ total });
  }
  if (req.method !== "POST") return reply({ error: "method_not_allowed" }, 405);

  // Per-address daily safety cap (the address is stored only as a one-way hash).
  const day = new Date().toISOString().slice(0, 10);
  const who = createHash("sha256").update(day + "|" + ((context && context.ip) || "")).digest("hex").slice(0, 24);
  const capKey = "limit/" + day + "/" + who;
  const used = Number(await store.get(capKey)) || 0;
  if (used >= MAX_PER_ADDRESS_PER_DAY) {
    const { total } = await readTotal(store);
    return reply({ total, limited: true }, 429);
  }
  await store.set(capKey, String(used + 1));

  // Add one, retrying if two people press at the same moment.
  for (let i = 0; i < 8; i++) {
    const { total, etag } = await readTotal(store);
    const next = total + 1;
    const res = etag
      ? await store.setJSON("total", { total: next }, { onlyIfMatch: etag })
      : await store.setJSON("total", { total: next }, { onlyIfNew: true });
    if (res.modified) return reply({ total: next });
    await new Promise((r) => setTimeout(r, 40 + Math.random() * 160));
  }
  return reply({ error: "busy" }, 503);
};

export const config = { path: "/api/cheer" };
