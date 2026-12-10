// ⏳ Unblock window — after an IMEI is blocked, it can be unblocked (released) only within N days.
// vivo's API documents (old SOAP UpdateImeiInfo / UnFlag*, new retail-emi releaseInstallment) set no such limit,
// so the testers keep their own: every successful block through a tester is recorded with its time, and an
// unblock sent after the window is refused by the tester before it reaches vivo.
//   ubwin            { old: { days, strict }, new: { days, strict }, upd, by }
//   ubblk:old        { "<imei>": { at, co, op, src } }          (old SOAP APIs)
//   ubblk:new:<env>  { "<imei>": { at, co, op, src } }          (new EMI APIs, per environment)
const DAY = 86400000;
const str = (v, n) => String(v == null ? "" : v).replace(/[\u0000-\u001f]/g, "").trim().slice(0, n);
const json = (s, o) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const bkey = (kind, env) => kind === "old" ? "ubblk:old" : "ubblk:new:" + (env === "uat" ? "uat" : "prod");
const imeiOk = (v) => /^[A-Za-z0-9]{8,25}$/.test(v);

export async function winCfg(store) { const c = (await store.get("ubwin")) || {}; return { old: Object.assign({ days: 0, strict: false }, c.old), new: Object.assign({ days: 0, strict: false }, c.new), upd: c.upd || 0, by: c.by || "" }; }
const fmt = (t) => new Date(t + 5.5 * 3600000).toISOString().slice(0, 10).split("-").reverse().join("-");

// null = may unblock; otherwise { code, t, why } — the tester refuses without calling vivo
export async function winCheck(store, kind, env, imei, t) {
  const W = (await winCfg(store))[kind]; if (!W.days || !imei) return null;
  const B = (await store.get(bkey(kind, env))) || {}, r = B[imei];
  if (!r) return W.strict ? { code: "window", t: "Unblock refused — block date not known", why: "The unblock window is " + W.days + " day(s) and this IMEI's block isn't on record, so the tester won't unblock it. Add its block date in ⏳ Unblock window if it was blocked elsewhere." } : null;
  const end = r.at + W.days * DAY;
  if (t > end) return { code: "window", t: "Unblock window closed", why: "Blocked on " + fmt(r.at) + (r.co ? " by " + r.co : "") + ". The window is " + W.days + " day(s) — it ended on " + fmt(end) + ", so this IMEI can't be unblocked through the API any more." };
  return null;
}
export async function winBlocked(store, kind, env, imei, co, op, t) {
  if (!imeiOk(imei)) return; const k = bkey(kind, env), B = (await store.get(k)) || {};
  B[imei] = { at: t, co: str(co, 120), op: str(op, 40), src: "tester" };
  const ks = Object.keys(B); if (ks.length > 20000) ks.sort((a, b) => B[a].at - B[b].at).slice(0, ks.length - 20000).forEach((x) => delete B[x]);
  await store.set(k, B);
}
export async function winReleased(store, kind, env, imei) { const k = bkey(kind, env), B = (await store.get(k)) || {}; if (B[imei]) { delete B[imei]; await store.set(k, B); } }

// actions: <p>-win (read / save settings), <p>-win-add (block dates from elsewhere), <p>-win-del
export async function winAction(b, store, kind, t, by) {
  const env = b.env === "uat" ? "uat" : "prod", k = bkey(kind, env), C = (await store.get("ubwin")) || {};
  if (/-win$/.test(b.action) && b.save) {
    const d = Math.max(0, Math.min(365, Math.round(+b.days || 0)));
    C[kind] = { days: d, strict: !!b.strict }; C.upd = t; C.by = by; await store.set("ubwin", C);
  }
  const B = (await store.get(k)) || {};
  if (/-win-add$/.test(b.action)) {   // rows: [{ imei, date: "YYYY-MM-DD" | "DD-MM-YYYY", co }]
    let n = 0;
    for (const x of (Array.isArray(b.rows) ? b.rows : []).slice(0, 20000)) {
      const im = str(x && x.imei, 25).replace(/[\s'"]/g, ""); if (!imeiOk(im)) continue;
      let ds = str(x.date, 30), m = ds.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/); if (m) ds = m[3] + "-" + m[2].padStart(2, "0") + "-" + m[1].padStart(2, "0");
      const at = Date.parse(ds.slice(0, 10) + "T00:00:00+05:30"); if (!isFinite(at) || at > t + DAY) continue;
      B[im] = { at, co: str(x.co, 120), op: "", src: "added" }; n++;
    }
    await store.set(k, B); b.added = n;
  }
  if (/-win-del$/.test(b.action)) { (Array.isArray(b.imeis) ? b.imeis : []).forEach((i) => delete B[str(i, 25)]); if (b.all) Object.keys(B).forEach((i) => delete B[i]); await store.set(k, B); }
  const W = (await winCfg(store))[kind];
  const rows = Object.keys(B).map((i) => { const r = B[i], end = W.days ? r.at + W.days * DAY : 0; return { imei: i, at: r.at, co: r.co, op: r.op, src: r.src, end, left: end ? Math.ceil((end - t) / DAY) : null }; }).sort((x, y) => y.at - x.at).slice(0, 3000);
  return json(200, { ok: true, win: W, upd: C.upd || 0, by: C.by || "", rows, total: Object.keys(B).length, added: b.added });
}
