// Netlify background function: runs the ⚙️ BI Automation Studio recipes that are due (see ../lib/nx-core.mjs)
import { getStore } from "@netlify/blobs";
import { runAuJob } from "../lib/nx-core.mjs";
import { askAI } from "../lib/auth-core.mjs";
import { loadRouter, makeLog } from "../lib/router-core.mjs";

export default async (req) => {
  const blobs = getStore({ name: "bi-users", consistency: "strong" });
  const store = { get: (k) => blobs.get(k, { type: "json" }), set: (k, v) => blobs.setJSON(k, v), delete: (k) => blobs.delete(k), list: async (p) => (await blobs.list({ prefix: p })).blobs.map((x) => x.key) };
  let job = ""; try { job = (await req.json()).job; } catch (e) { return; }
  if (!/^[a-f0-9]{16}$/.test(String(job || ""))) return;
  let env = { GEMINI_API_KEY: Netlify.env.get("GEMINI_API_KEY"), GROQ_API_KEY: Netlify.env.get("GROQ_API_KEY"), GEMINI_MODEL: Netlify.env.get("GEMINI_MODEL"), SITE_URL: Netlify.env.get("URL"), BREVO_API_KEY: Netlify.env.get("BREVO_API_KEY"), OTP_FROM_EMAIL: Netlify.env.get("OTP_FROM_EMAIL") };
  if (!env.GROQ_API_KEY) { try { const k = ((await store.get("config:aikeys")) || {}).groq; if (k) env.GROQ_API_KEY = k; } catch (e) { } }
  try { env = Object.assign({}, env, { __AIR: await loadRouter(store, env), __AIRLOG: makeLog(store), __AIRFETCH: fetch }); } catch (e) { }
  await runAuJob(store, job, { env, aiFetch: fetch, askAI, mailFetch: fetch });
};
