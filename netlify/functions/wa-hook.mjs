// 📞 BI Hotline on WhatsApp (Meta Cloud API webhook). GET = Meta's verification; POST = incoming messages → answered in the background.
import { getStore } from "@netlify/blobs";
import { waVerify } from "../lib/fx-core.mjs";

export default async (req) => {
  const blobs = getStore({ name: "bi-users", consistency: "strong" });
  const store = { get: (k) => blobs.get(k, { type: "json" }) };
  const u = new URL(req.url);
  if (req.method === "GET") {
    if (u.searchParams.get("hub.mode") === "subscribe" && (await waVerify(store, u.searchParams.get("hub.verify_token") || ""))) return new Response(u.searchParams.get("hub.challenge") || "", { status: 200 });
    return new Response("forbidden", { status: 403 });
  }
  let body = null; try { body = await req.json(); } catch (e) { return new Response("ok"); }
  const msgs = [];
  ((body && body.entry) || []).forEach((e) => ((e && e.changes) || []).forEach((c) => (((c && c.value) || {}).messages || []).forEach((m) => msgs.push(m))));
  if (msgs.length) {
    const base = Netlify.env.get("URL") || u.origin;
    try { await fetch(base + "/.netlify/functions/wahot-background", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ msgs: msgs.slice(0, 5) }) }); } catch (e) { }
  }
  return new Response("ok", { status: 200 });
};
export const config = { path: "/api/wa-hook" };
