// Shared helpers for the coaching page functions.
import { getStore } from "@netlify/blobs";
import { createHash, timingSafeEqual } from "node:crypto";

export const reply = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

// Deploy previews use separate stores so testing never touches the live data.
export function store(context, name) {
  const live = context && context.deploy && context.deploy.context === "production";
  return getStore({ name: live ? name : name + "-preview", consistency: "strong" });
}

// The owner's password is the OWNER_KEY environment variable set in Netlify.
export function isOwner(key) {
  const real = process.env.OWNER_KEY || "";
  if (!real || !key) return false;
  const a = createHash("sha256").update(String(key)).digest();
  const b = createHash("sha256").update(real).digest();
  return timingSafeEqual(a, b);
}

export const clean = (s, max) => String(s == null ? "" : s).replace(/\r\n?/g, "\n").trim().slice(0, max);
export const validId = (s) => /^[a-z0-9-]{1,60}$/.test(String(s || ""));
export const hashIp = (context, salt) =>
  createHash("sha256").update(salt + "|" + ((context && context.ip) || "")).digest("hex").slice(0, 24);
