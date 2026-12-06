// 📎 Attachments for vWork AI / vChat AI: Excel, Word, PowerPoint, CSV and text files are read here (no libraries);
// PDFs and pictures go to an AI that reads them (Gemini / Claude in 🔀 AI Router).
import { inflateRawSync } from "node:zlib";

function unzip(buf) {   // central directory → { name: Buffer }
  const out = {}; let e = buf.length - 22;
  while (e >= 0 && buf.readUInt32LE(e) !== 0x06054b50) e--;
  if (e < 0) return out;
  let n = buf.readUInt16LE(e + 10), p = buf.readUInt32LE(e + 16);
  while (n-- > 0 && buf.readUInt32LE(p) === 0x02014b50) {
    const meth = buf.readUInt16LE(p + 10), csize = buf.readUInt32LE(p + 20), nl = buf.readUInt16LE(p + 28), xl = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32), lo = buf.readUInt32LE(p + 42);
    const name = buf.slice(p + 46, p + 46 + nl).toString("utf8");
    const lnl = buf.readUInt16LE(lo + 26), lxl = buf.readUInt16LE(lo + 28), ds = lo + 30 + lnl + lxl, raw = buf.slice(ds, ds + csize);
    if (/\.(xml|rels)$/.test(name) && csize < 40e6) { try { out[name] = meth === 8 ? inflateRawSync(raw) : raw; } catch (x) { } }
    p += 46 + nl + xl + cl;
  }
  return out;
}
const unx = (s) => String(s).replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (m, d) => String.fromCharCode(+d)).replace(/&amp;/g, "&");
function colIdx(ref) { const m = /^([A-Z]+)/.exec(ref || ""); if (!m) return -1; let n = 0; for (const c of m[1]) n = n * 26 + c.charCodeAt(0) - 64; return n - 1; }
function xlsx(z, name) {
  const ss = []; const sx = z["xl/sharedStrings.xml"];
  if (sx) for (const m of sx.toString("utf8").matchAll(/<si>([\s\S]*?)<\/si>/g)) ss.push(unx([...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((x) => x[1]).join("")));
  const wb = (z["xl/workbook.xml"] || "").toString("utf8"), names = [...wb.matchAll(/<sheet [^>]*name="([^"]+)"/g)].map((m) => unx(m[1]));
  const sheets = Object.keys(z).filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/.test(k)).sort((a, b) => +a.match(/\d+/)[0] - +b.match(/\d+/)[0]).slice(0, 4);
  return sheets.map((k, si) => {
    const rows = [];
    for (const r of z[k].toString("utf8").matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
      if (rows.length > 30000) break;
      const row = [];
      for (const c of r[1].matchAll(/<c ([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const at = c[1], i = colIdx((/r="([A-Z]+\d+)"/.exec(at) || [])[1]), t = (/t="(\w+)"/.exec(at) || [])[1], body = c[2] || "";
        let v = (/<v>([\s\S]*?)<\/v>/.exec(body) || [])[1];
        if (t === "s") v = ss[+v]; else if (t === "inlineStr") v = [...body.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((x) => x[1]).join(""); 
        if (v != null && i >= 0 && i < 60) row[i] = unx(String(v)).slice(0, 200);
      }
      if (row.some((x) => x != null && x !== "")) rows.push(Array.from(row, (x) => (x == null ? "" : x)));
    }
    const w = Math.max(0, ...rows.map((r) => r.length));
    rows.forEach((r) => { while (r.length < w) r.push(""); });
    return { name: name + " › " + (names[si] || "Sheet" + (si + 1)), head: (rows[0] || []).map(String), rows: rows.slice(1) };
  }).filter((t) => t.rows.length || t.head.length);
}
function docText(z, part) {
  return Object.keys(z).filter((k) => part.test(k)).sort((a, b) => (+(a.match(/\d+/) || [0])[0]) - (+(b.match(/\d+/) || [0])[0])).map((k) =>
    z[k].toString("utf8").replace(/<\/w:p>|<\/a:p>/g, "\n").replace(/<w:tab\/>/g, "\t").replace(/<\/w:tc>/g, "\t").replace(/<[^>]+>/g, "")).map(unx).join("\n").replace(/\n{3,}/g, "\n\n").trim();
}
function csv(t, name) {
  const L = t.split(/\r?\n/).filter((l) => l.trim()).slice(0, 3001), sep = (L[0] || "").split("\t").length > (L[0] || "").split(",").length ? "\t" : ",";
  const rows = L.map((l) => l.split(sep === "," ? /,(?=(?:[^"]*"[^"]*")*[^"]*$)/ : /\t/).map((c) => c.replace(/^"|"$/g, "").trim().slice(0, 200)));
  return { name, head: rows[0] || [], rows: rows.slice(1) };
}
// files: [{ name, mime, b64 }] → { tables, text, media: [dataURL] (pdf / pictures for the AI), notes }
export function readFiles(files) {
  const out = { tables: [], text: "", media: [], notes: [] };
  (Array.isArray(files) ? files : []).slice(0, 6).forEach((f) => {
    const name = String(f && f.name || "file").slice(0, 120), ext = (name.match(/\.([a-z0-9]+)$/i) || [])[1] || "", mime = String(f && f.mime || "");
    let buf; try { buf = Buffer.from(String(f.b64 || ""), "base64"); } catch (e) { return; }
    if (!buf.length) return;
    try {
      if (/^xlsx?m?$/i.test(ext) || /spreadsheetml/.test(mime)) { if (buf[0] !== 0x50) { out.notes.push(name + ": old .xls format — save it as .xlsx"); return; } const T = xlsx(unzip(buf), name); out.tables.push(...T); out.notes.push(name + ": " + T.reduce((a, t) => a + t.rows.length, 0) + " rows read"); }
      else if (/^docx$/i.test(ext) || /wordprocessingml/.test(mime)) { const t = docText(unzip(buf), /^word\/document\.xml$/); out.text += "\n\n=== FILE " + name + " ===\n" + t.slice(0, 30000); out.notes.push(name + ": " + t.length + " characters read"); }
      else if (/^pptx$/i.test(ext) || /presentationml/.test(mime)) { const t = docText(unzip(buf), /^ppt\/slides\/slide\d+\.xml$/); out.text += "\n\n=== FILE " + name + " (slides) ===\n" + t.slice(0, 20000); out.notes.push(name + ": slides read"); }
      else if (/^(csv|tsv)$/i.test(ext) || /csv/.test(mime)) { const T = csv(buf.toString("utf8"), name); out.tables.push(T); out.notes.push(name + ": " + T.rows.length + " rows read"); }
      else if (/^(txt|json|xml|html?|log|md)$/i.test(ext) || /^text\//.test(mime)) out.text += "\n\n=== FILE " + name + " ===\n" + buf.toString("utf8").replace(/<[^>]+>/g, " ").slice(0, 30000);
      else if (/^pdf$/i.test(ext) || /pdf/.test(mime)) { if (buf.length < 4.5e6) { out.media.push("data:application/pdf;base64," + buf.toString("base64")); out.notes.push(name + ": PDF sent to the AI to read"); } }
      else if (/^(jpe?g|png|webp)$/i.test(ext) || /^image\/(jpeg|png|webp)/.test(mime)) { out.media.push("data:" + (mime || "image/" + ext.toLowerCase().replace("jpg", "jpeg")) + ";base64," + buf.toString("base64")); out.notes.push(name + ": picture sent to the AI"); }
      else out.notes.push(name + ": this file type can't be read (" + (ext || mime) + ")");
    } catch (e) { out.notes.push(name + ": couldn't read (" + String(e.message || e).slice(0, 60) + ")"); }
  });
  return out;
}
