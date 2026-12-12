// 🕵️ Late activation & fake EMI analysis — one shared dataset (aggregated cube built in the browser from the Excel).
// Stored gzip+base64 ("gz") when the browser can compress, else as JSON ("data").
const J = (s, o) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store" } });
export async function lateactAction(b, ctx) {
  const { store, app, t, rec } = ctx;
  if (b.action === "lact-get") {
    const m = (await store.get("lact:meta")) || {};
    if (m.gz) return J(200, { ok: true, gz: await store.get("lact:gz"), upd: m.upd || 0, by: m.by || "" });
    return J(200, { ok: true, data: (await store.get("lact:data")) || null, upd: m.upd || 0, by: m.by || "" });
  }
  if (b.action === "lact-save") {
    if (app !== "admin") return J(403, { ok: false, error: "Only HO admins can save data for everyone." });
    const by = (rec && (rec.name || rec.username)) || "";
    if (typeof b.gz === "string") {
      if (b.gz.length > 5.5e6 || !/^[A-Za-z0-9+/=]+$/.test(b.gz.slice(0, 2000))) return J(400, { ok: false, error: "Too large or not a data pack." });
      await store.set("lact:gz", b.gz); await store.set("lact:data", null); await store.set("lact:meta", { upd: t, by, gz: true });
      return J(200, { ok: true });
    }
    const d = b.data;
    if (!d || !(d.v >= 1) || !Array.isArray(d.stores) || !d.cube || !Array.isArray(d.cube.n) || !d.na) return J(400, { ok: false, error: "That isn't a late-activation dataset." });
    if (JSON.stringify(d).length > 6e6) return J(400, { ok: false, error: "Too large." });
    await store.set("lact:data", d); await store.set("lact:gz", null); await store.set("lact:meta", { upd: t, by });
    return J(200, { ok: true });
  }
  return J(400, { ok: false, error: "Unknown action" });
}
