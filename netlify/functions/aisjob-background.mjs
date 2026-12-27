// Netlify background function (up to 15 min): ✨ AI Studio — one AI job (deck / Excel / document / wording / copy / sheet summary, or one photo edit).
// Started only by the accounts service with the id of a job that is waiting; the page polls ais-poll for the result (../lib/ais-core.mjs).
import { getStore } from "@netlify/blobs";
import { askAI } from "../lib/auth-core.mjs";
import { loadRouter, makeLog } from "../lib/router-core.mjs";
import { runAisJob } from "../lib/ais-core.mjs";

export default async (req) => {
  const blobs = getStore({ name: "bi-users", consistency: "strong" });
  const store = { get: (k) => blobs.get(k, { type: "json" }), set: (k, v) => blobs.setJSON(k, v), delete: (k) => blobs.delete(k),
    list: async (prefix) => { const keys = []; for await (const page of blobs.list({ prefix, paginate: true })) for (const x of page.blobs) keys.push(x.key); return keys; } };
  let b = {}; try { b = await req.json(); } catch (e) { return; }
  const job = String(b.job || ""); if (!/^[a-z0-9]{10,40}$/.test(job)) return;
  let env = {}; for (const k of ["GEMINI_API_KEY", "GEMINI_MODEL", "GEMINI_IMAGE_MODEL", "GROQ_API_KEY"]) env[k] = Netlify.env.get(k); env.SITE_URL = Netlify.env.get("URL");
  if (!env.GROQ_API_KEY) { try { const k = ((await store.get("config:aikeys")) || {}).groq; if (k) env.GROQ_API_KEY = k; } catch (e) { } }
  try { env = Object.assign({}, env, { __AIR: await loadRouter(store, env), __AIRLOG: makeLog(store), __AIRFETCH: fetch }); } catch (e) { }
  await runAisJob({ store, t: Date.now(), env, aiFetch: fetch, askAI }, job);
};
