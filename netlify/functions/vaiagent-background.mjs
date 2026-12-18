// Netlify background function (up to 15 min): runs one scheduled 🤖 BI Agent job — see ../lib/vai-agent.mjs
import { getStore } from "@netlify/blobs";
import { runAgentJob } from "../lib/vai-agent.mjs";
import { askAI } from "../lib/auth-core.mjs";
import { loadRouter, makeLog } from "../lib/router-core.mjs";

export default async (req) => {
  const blobs = getStore({ name: "bi-users", consistency: "strong" });
  const store = { get: (k) => blobs.get(k, { type: "json" }), set: (k, v) => blobs.setJSON(k, v), delete: (k) => blobs.delete(k), list: async (p) => (await blobs.list({ prefix: p })).blobs.map((x) => x.key) };
  let job = ""; try { job = (await req.json()).job; } catch (e) { return; }
  if (!/^[a-f0-9]{16}$/.test(String(job || ""))) return;
  let env = { GEMINI_API_KEY: Netlify.env.get("GEMINI_API_KEY"), GROQ_API_KEY: Netlify.env.get("GROQ_API_KEY"), GEMINI_MODEL: Netlify.env.get("GEMINI_MODEL"), SITE_URL: Netlify.env.get("URL") };
  if (!env.GROQ_API_KEY) { try { const k = ((await store.get("config:aikeys")) || {}).groq; if (k) env.GROQ_API_KEY = k; } catch (e) { } }
  try { env = Object.assign({}, env, { __AIR: await loadRouter(store, env), __AIRLOG: makeLog(store), __AIRFETCH: fetch }); } catch (e) { }
  await runAgentJob(store, job, { env, aiFetch: fetch, askAI, jobFetch: fetch, siteUrl: env.SITE_URL });
};
