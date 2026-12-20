// 📞 BI Hotline: answers WhatsApp messages (text or voice note) from the allowed numbers.
import { getStore } from "@netlify/blobs";
import { waIncoming } from "../lib/fx-core.mjs";
import { askAI } from "../lib/auth-core.mjs";
import { loadRouter, makeLog } from "../lib/router-core.mjs";

export default async (req) => {
  const blobs = getStore({ name: "bi-users", consistency: "strong" });
  const store = { get: (k) => blobs.get(k, { type: "json" }), set: (k, v) => blobs.setJSON(k, v), delete: (k) => blobs.delete(k),
    list: async (prefix) => { const keys = []; for await (const page of blobs.list({ prefix, paginate: true })) for (const x of page.blobs) keys.push(x.key); return keys; } };
  let msgs = []; try { msgs = (await req.json()).msgs || []; } catch (e) { return; }
  let env = { GEMINI_API_KEY: Netlify.env.get("GEMINI_API_KEY"), GEMINI_MODEL: Netlify.env.get("GEMINI_MODEL"), GROQ_API_KEY: Netlify.env.get("GROQ_API_KEY"), SARVAM_API_KEY: Netlify.env.get("SARVAM_API_KEY"), SITE_URL: Netlify.env.get("URL") };
  try { env = Object.assign({}, env, { __AIR: await loadRouter(store, env), __AIRLOG: makeLog(store), __AIRFETCH: fetch }); } catch (e) { }
  for (const m of msgs) { try { await waIncoming({ store, t: Date.now(), env, askAI, aiFetch: fetch }, m); } catch (e) { } }
};
