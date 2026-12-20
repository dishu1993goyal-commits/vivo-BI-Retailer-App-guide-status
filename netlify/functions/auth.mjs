// Netlify Function: POST /api/auth — accounts for the vivo BI apps.
// actions: signup-check, signup, login, reset-check, reset  (see ../lib/auth-core.mjs)
import { getStore } from "@netlify/blobs";
import { handle } from "../lib/auth-core.mjs";

export default async (req) => {
  const blobs = getStore({ name: "bi-users", consistency: "strong" });
  const store = {
    get: (k) => blobs.get(k, { type: "json" }),
    set: (k, v) => blobs.setJSON(k, v),
    delete: (k) => blobs.delete(k),
    setBinary: (k, data, meta) => blobs.set(k, data, meta ? { metadata: meta } : undefined),
    getStream: (k) => blobs.get(k, { type: "stream" }),
    list: async (prefix) => {
      const keys = [];
      for await (const page of blobs.list({ prefix, paginate: true })) {
        for (const x of page.blobs) keys.push(x.key);
      }
      return keys;
    },
  };
  try {
    return await handle(req, { store, env: { GEMINI_API_KEY: Netlify.env.get("GEMINI_API_KEY"), GEMINI_MODEL: Netlify.env.get("GEMINI_MODEL"), GEMINI_IMAGE_MODEL: Netlify.env.get("GEMINI_IMAGE_MODEL"),
      BREVO_API_KEY: Netlify.env.get("BREVO_API_KEY"), OTP_FROM_EMAIL: Netlify.env.get("OTP_FROM_EMAIL"), OTP_FROM_NAME: Netlify.env.get("OTP_FROM_NAME"),
      SITE_URL: Netlify.env.get("URL") || new URL(req.url).origin, AFF_DAILY_CAP: Netlify.env.get("AFF_DAILY_CAP"),
      GROQ_API_KEY: Netlify.env.get("GROQ_API_KEY"), TAVILY_API_KEY: Netlify.env.get("TAVILY_API_KEY") } });
  } catch (e) {
    return new Response(JSON.stringify({ ok: false, error: "Server error, please try again." }), {
      status: 500,
      headers: { "content-type": "application/json" },
    });
  }
};

export const config = { path: "/api/auth" };
