// 🕵️ Late activation & fake EMI analysis — one shared dataset (aggregated cube built in the browser from the Excel).
const J = (s, o) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store" } });
export async function lateactAction(b, ctx) {
  const { store, app, t, rec } = ctx;
  if (b.action === "lact-get") {
    const d = await store.get("lact:data"), m = (await store.get("lact:meta")) || {};
    return J(200, { ok: true, data: d || null, upd: m.upd || 0, by: m.by || "" });
  }
  if (b.action === "lact-save") {
    if (app !== "admin") return J(403, { ok: false, error: "Only HO admins can save data for everyone." });
    const d = b.data;
    if (!d || d.v !== 1 || !Array.isArray(d.stores) || !d.cube || !Array.isArray(d.cube.n) || !d.na) return J(400, { ok: false, error: "That isn't a late-activation dataset." });
    if (JSON.stringify(d).length > 6e6) return J(400, { ok: false, error: "Too large." });
    await store.set("lact:data", d); await store.set("lact:meta", { upd: t, by: (rec && (rec.name || rec.username)) || "" });
    return J(200, { ok: true });
  }
  return J(400, { ok: false, error: "Unknown action" });
}
