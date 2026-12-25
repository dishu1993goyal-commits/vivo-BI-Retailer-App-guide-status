// Netlify background function (up to 15 minutes): the work of the agents (../lib/agents-core.mjs → relay, ready, desk, rescue).
// Started only with the id of a job that the accounts service or agents-tick has put down; an id works once.
import { getStore } from "@netlify/blobs";
import { askAI } from "../lib/auth-core.mjs";
import { loadRouter, makeLog } from "../lib/router-core.mjs";
import { runWork } from "../lib/agents-core.mjs";

export default async (req) => {
  const blobs = getStore({ name: "bi-users", consistency: "strong" });
  const store = { get: (k) => blobs.get(k, { type: "json" }), set: (k, v) => blobs.setJSON(k, v), delete: (k) => blobs.delete(k),
    list: async (prefix) => { const keys = []; for await (const page of blobs.list({ prefix, paginate: true })) for (const x of page.blobs) keys.push(x.key); return keys; } };
  let job = ""; try { job = String((await req.json()).job || ""); } catch (e) { return; }
  if (!/^[a-f0-9]{16}$/.test(job)) return;
  let env = {}; for (const k of ["GEMINI_API_KEY", "GEMINI_MODEL", "GROQ_API_KEY", "TAVILY_API_KEY", "BREVO_API_KEY", "OTP_FROM_EMAIL", "OTP_FROM_NAME"]) env[k] = Netlify.env.get(k); env.SITE_URL = Netlify.env.get("URL");
  if (!env.GROQ_API_KEY) { try { const k = ((await store.get("config:aikeys")) || {}).groq; if (k) env.GROQ_API_KEY = k; } catch (e) { } }
  try { env = Object.assign({}, env, { __AIR: await loadRouter(store, env), __AIRLOG: makeLog(store), __AIRFETCH: fetch }); } catch (e) { }
  await runWork({ store, t: Date.now(), env, aiFetch: fetch, apiFetch: fetch, mailFetch: fetch, jobFetch: fetch, siteFetch: fetch, askAI, siteUrl: env.SITE_URL, bg: true }, job);
};
