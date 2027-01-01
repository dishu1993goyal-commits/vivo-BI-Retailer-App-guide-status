// Scheduled every hour: starts the auto-report run when it is due (daily or weekly, at the admin's chosen IST hour).
import { getStore } from "@netlify/blobs";
import { randomBytes } from "node:crypto";
import { isDue } from "../lib/autorep-core.mjs";
import { runReminders } from "../lib/insights-core.mjs";
import { runRewardsAuto } from "../lib/rewards-core.mjs";
import { runKhataDaily } from "../lib/kh-core.mjs";
import { dueFlows, startJob } from "../lib/vai-flow.mjs";
import { dueRecipes, startAuJob } from "../lib/nx-core.mjs";

export default async () => {
  const blobs = getStore({ name: "bi-users", consistency: "strong" });
  // BI calendar reminders (9 AM IST)
  try {
    const store = { get: (k) => blobs.get(k, { type: "json" }), set: (k, v) => blobs.setJSON(k, v), delete: (k) => blobs.delete(k),
      list: async (prefix) => { const keys = []; for await (const page of blobs.list({ prefix, paginate: true })) for (const x of page.blobs) keys.push(x.key); return keys; } };
    await runReminders(store, { BREVO_API_KEY: Netlify.env.get("BREVO_API_KEY"), OTP_FROM_EMAIL: Netlify.env.get("OTP_FROM_EMAIL"), OTP_FROM_NAME: Netlify.env.get("OTP_FROM_NAME") });
    try { await runRewardsAuto(store, { SITE_URL: Netlify.env.get("URL") }); } catch (e) { }   // rewards: credit the period that just ended
    try { await runKhataDaily(store, { URL: Netlify.env.get("URL"), BREVO_API_KEY: Netlify.env.get("BREVO_API_KEY"), OTP_FROM_EMAIL: Netlify.env.get("OTP_FROM_EMAIL") }, Date.now(), fetch); } catch (e) { }   // Shop Khata: each shop's automatic reminders / alerts, once a day
    try { for (const d of (await dueFlows(store, Date.now(), store.list)).slice(0, 30)) await startJob(store, d.u, d.id, "schedule", { jobFetch: fetch, siteUrl: Netlify.env.get("URL") }); } catch (e) { }   // ✨ vWork AI workflows due this hour
    try { const { dueAgentJobs, startAgentJob } = await import("../lib/vai-agent.mjs"); for (const d of (await dueAgentJobs(store, Date.now(), store.list)).slice(0, 30)) await startAgentJob(store, d.u, d.id, { jobFetch: fetch, siteUrl: Netlify.env.get("URL") }); } catch (e) { }   // 🤖 BI Agent jobs + reminders
    if (new Date().getUTCHours() === 21) { try { const { ilkPurge } = await import("../lib/ilk-core.mjs"), { dpdPurge } = await import("../lib/dpdp-core.mjs"); await ilkPurge(store, Date.now()); await dpdPurge(store, Date.now()); } catch (e) { } }   // 🔗 visitors of info links after their period, 🛡️ closed privacy requests after a year (2:30 AM IST)
    try { const { trnRemind } = await import("../lib/trn-core.mjs"); await trnRemind(store, { URL: Netlify.env.get("URL"), BREVO_API_KEY: Netlify.env.get("BREVO_API_KEY"), OTP_FROM_EMAIL: Netlify.env.get("OTP_FROM_EMAIL") }, fetch, Date.now()); } catch (e) { }   // 🎬 Training Studio deadline reminders
    try { await startAuJob(store, await dueRecipes(store, Date.now()), { jobFetch: fetch, siteUrl: Netlify.env.get("URL") }); } catch (e) { }   // ⚙️ BI Automation Studio recipes due this hour
  } catch (e) { }
  const cfg = await blobs.get("config:autorep", { type: "json" });
  const t = Date.now();
  if (!isDue(cfg, t)) return new Response("not due");
  cfg.lastRunAt = t; await blobs.setJSON("config:autorep", cfg);   // claim this hour
  const id = t.toString(36) + randomBytes(4).toString("hex");
  await blobs.setJSON(`autojob:${id}`, { at: t, by: "schedule" });
  const ac = new AbortController(); setTimeout(() => ac.abort(), 8000);
  try { await fetch(Netlify.env.get("URL") + "/.netlify/functions/autorep-background", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ job: id }), signal: ac.signal }); } catch (e) { }
  return new Response("started");
};

export const config = { schedule: "0 * * * *" };
