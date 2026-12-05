// Netlify Function: /api/mcp/<secret> — the BI connector for Claude / ChatGPT (see ../lib/vai-mcp.mjs)
import { getStore } from "@netlify/blobs";
import { mcpHandle } from "../lib/vai-mcp.mjs";
export default async (req) => {
  const blobs = getStore({ name: "bi-users", consistency: "strong" });
  const store = { get: (k) => blobs.get(k, { type: "json" }), set: (k, v) => blobs.setJSON(k, v), delete: (k) => blobs.delete(k) };
  try { return await mcpHandle(req, store); }
  catch (e) { return new Response(JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32603, message: "Server error" } }), { status: 200, headers: { "content-type": "application/json" } }); }
};
export const config = { path: "/api/mcp/*" };
