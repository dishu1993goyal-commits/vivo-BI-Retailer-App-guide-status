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
  if (b.action === "lact-ai") {   // 🤖 AI dashboard: short summary + key insights + next actions from the filtered numbers
    const { askAI, env, aiFetch } = ctx;
    if (!askAI) return J(500, { ok: false, error: "AI not available" });
    const sys = `You are vivo India's Business Innovation analyst. You get numbers on EMI (consumer finance) phone sales at Reliance stores (Digital stores and Jio stores) and how late the phones were activated. "Suspected fake EMI" = activated after 3 days or never activated; never activated = the clearest fake cases.
Reply ONLY with JSON: {"summary":"2-3 sentences for top management with the key numbers","insights":[{"title":"short headline","detail":"1-2 sentences with numbers (state / partner / store / format / month)","sev":"high|medium|low"}],"actions":[{"action":"one concrete corrective action","owner":"who"}]}
5-7 insights covering state-wise, partner-wise, store-wise / format, store type (Digital vs Jio) and trend. 4-5 actions. Use only the numbers given; no greetings.`;
    const r = await askAI(env, "Write the AI dashboard summary, key insights and actions for these numbers.", String(b.brief || "").slice(0, 14000), [], aiFetch, { system: sys, label: "LATE ACTIVATION DATA", ctxMax: 15000, maxTokens: 1800, json: true, raw: true, task: "think", budgetMs: 25000, callMs: 22000 });
    if (!r || !r.ok) return J(200, { ok: false, error: r && r.notConfigured ? "AI is not set up yet" : "AI busy" });
    let ai = null; try { const t = String(r.text || "").replace(/```(json)?/g, ""); ai = JSON.parse(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1)); } catch (e) { }
    if (!ai || !ai.summary) return J(200, { ok: false, error: "AI reply unreadable" });
    ai.model = r.model || ""; return J(200, { ok: true, ai });
  }
  return J(400, { ok: false, error: "Unknown action" });
}
