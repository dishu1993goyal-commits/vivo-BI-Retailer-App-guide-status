// Every 5 minutes: is an agent's work due? (Relay reminders, waiting times and clock starts, Transfer Ready-Checks, Request Desk intake, the evening
// summary of Counter Rescue.) It only looks at the due times and starts agents-background, so it costs next to nothing when nothing is due.
import { getStore } from "@netlify/blobs";
import { dueWork, startWork, stopped, tidy } from "../lib/agents-core.mjs";

export default async () => {
  const blobs = getStore({ name: "bi-users", consistency: "strong" });
  const store = { get: (k) => blobs.get(k, { type: "json" }), set: (k, v) => blobs.setJSON(k, v), delete: (k) => blobs.delete(k),
    list: async (prefix) => { const keys = []; for await (const page of blobs.list({ prefix, paginate: true })) for (const x of page.blobs) keys.push(x.key); return keys; } };
  const t = Date.now(), L = await dueWork(store, t), d = new Date(t + 19800000);
  if (d.getUTCMinutes() % 10 < 5 && !(await stopped(store, "desk"))) { try { const { deskDue } = await import("../lib/reqdesk-core.mjs"); (await deskDue(store)).forEach((ref) => L.push({ kind: "desk", ref })); } catch (e) { } }
  try { await (await import("../lib/rescue-core.mjs")).stationCheck(store); } catch (e) { }
  if (d.getUTCHours() === 3 && d.getUTCMinutes() < 5) { try { await tidy(store); } catch (e) { } }
  if (L.length) await startWork({ store, siteUrl: Netlify.env.get("URL"), jobFetch: (u, o) => { const ac = new AbortController(); setTimeout(() => ac.abort(), 8000); return fetch(u, Object.assign({ signal: ac.signal }, o)); } }, L);
  return new Response(L.length ? "started " + L.length : "nothing due");
};
export const config = { schedule: "*/5 * * * *" };
