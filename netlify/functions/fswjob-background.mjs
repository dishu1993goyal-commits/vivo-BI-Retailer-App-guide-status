// Netlify background function (runs up to 15 min): 🎭 Face Swap Studio — one face replacement with the Gemini image model.
// Started only by the accounts service with a one-time job id; the page polls fsw-job for the result (../lib/fsw-core.mjs).
import { getStore } from "@netlify/blobs";
import { runFswJob } from "../lib/fsw-core.mjs";

export default async (req) => {
  const blobs = getStore({ name: "bi-users", consistency: "strong" });
  const store = { get: (k) => blobs.get(k, { type: "json" }), set: (k, v) => blobs.setJSON(k, v), delete: (k) => blobs.delete(k), list: async (p) => (await blobs.list({ prefix: p })).blobs.map((x) => x.key) };
  let job = ""; try { job = (await req.json()).job; } catch (e) { return; }
  const env = { GEMINI_API_KEY: Netlify.env.get("GEMINI_API_KEY"), GEMINI_IMAGE_MODEL: Netlify.env.get("GEMINI_IMAGE_MODEL") };
  await runFswJob(store, job, fetch, env);
};
