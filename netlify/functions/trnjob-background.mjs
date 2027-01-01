// Netlify background function (up to 15 min): 🎬 Training Studio jobs — the test as a Google Form, and reading its answers (../lib/trn-core.mjs).
// Started only by the accounts service with a one-time job id; the page polls trn-job-get.
import { getStore } from "@netlify/blobs";
import { runTrnJob } from "../lib/trn-core.mjs";

export default async (req) => {
  const blobs = getStore({ name: "bi-users", consistency: "strong" });
  const store = { get: (k) => blobs.get(k, { type: "json" }), set: (k, v) => blobs.setJSON(k, v), delete: (k) => blobs.delete(k), list: async (p) => { const keys = []; for await (const page of blobs.list({ prefix: p, paginate: true })) for (const x of page.blobs) keys.push(x.key); return keys; } };
  let job = ""; try { job = (await req.json()).job; } catch (e) { return; }
  if (!/^[a-z0-9]{8,24}$/.test(String(job || ""))) return;
  await runTrnJob(store, job, fetch, {});
};
