// Netlify background function (up to 15 min): 🛟 War Room cases and 🀄 Mandarin Bridge screens / messages.
// Started only by the accounts service with the id of a job that is waiting; the page polls for the result (../lib/wr-core.mjs, ../lib/mb-core.mjs).
import { getStore } from "@netlify/blobs";
import { askAI } from "../lib/auth-core.mjs";
import { loadRouter, makeLog } from "../lib/router-core.mjs";
import { runMbJob } from "../lib/mb-core.mjs";
import { runWrJob } from "../lib/wr-core.mjs";

export default async (req) => {
  const blobs = getStore({ name: "bi-users", consistency: "strong" });
  const store = { get: (k) => blobs.get(k, { type: "json" }), set: (k, v) => blobs.setJSON(k, v), delete: (k) => blobs.delete(k),
    list: async (prefix) => { const keys = []; for await (const page of blobs.list({ prefix, paginate: true })) for (const x of page.blobs) keys.push(x.key); return keys; } };
  let b = {}; try { b = await req.json(); } catch (e) { return; }
  const job = String(b.job || ""); if (!/^[a-z0-9]{10,40}$/.test(job) || !["mb", "wr"].includes(b.kind)) return;
  let env = {}; for (const k of ["GEMINI_API_KEY", "GEMINI_MODEL", "GROQ_API_KEY", "TAVILY_API_KEY"]) env[k] = Netlify.env.get(k); env.SITE_URL = Netlify.env.get("URL");
  if (!env.GROQ_API_KEY) { try { const k = ((await store.get("config:aikeys")) || {}).groq; if (k) env.GROQ_API_KEY = k; } catch (e) { } }
  try { env = Object.assign({}, env, { __AIR: await loadRouter(store, env), __AIRLOG: makeLog(store), __AIRFETCH: fetch }); } catch (e) { }
  const ctx = { store, t: Date.now(), env, aiFetch: fetch, askAI, siteUrl: env.SITE_URL };
  if (b.kind === "mb") return void (await runMbJob(ctx, job)); await runWrJob(ctx, job);
};
