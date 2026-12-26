// Netlify Function: /gar/* — practice address of the Garantie API tester (for Postman and the developers' own code) and the address that takes results from Postman (see ../lib/garantie-core.mjs)
import { getStore } from "@netlify/blobs";
import { garHttp } from "../lib/garantie-core.mjs";

export default async (req) => {
  const blobs = getStore({ name: "bi-users", consistency: "strong" });
  const store = {
    get: (k) => blobs.get(k, { type: "json" }),
    set: (k, v) => blobs.setJSON(k, v),
    delete: (k) => blobs.delete(k),
    list: async (prefix) => { const keys = []; for await (const page of blobs.list({ prefix, paginate: true })) for (const x of page.blobs) keys.push(x.key); return keys; },
  };
  try { return await garHttp(req, { store, ip: (req.headers.get("x-nf-client-connection-ip") || "").slice(0, 45) }); }
  catch (e) { return new Response(JSON.stringify({ success: false, code: 500, error: "Internal server error. Please try again later." }), { status: 500, headers: { "content-type": "application/json" } }); }
};

export const config = { path: "/gar/*" };
