// Streaming Excel / CSV reader for very big vWork exports (works in the browser and in Node 18+).
// It unzips the .xlsx with the built-in DecompressionStream and reads the sheet XML piece by piece, sending one row at a
// time — a 2-million-row sales report never has to fit in memory (SheetJS needs the whole sheet at once).
//   await streamBook(file /* Blob or File */, { onSheet(name) → { row(cells), end() }, onProgress(done, total) })
//   cells: array of values (numbers for numeric cells, text otherwise), by column position.

const te = typeof TextDecoder !== "undefined" ? new TextDecoder("utf-8") : null;
const u16 = (b, o) => b[o] | (b[o + 1] << 8), u32 = (b, o) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
function zipEntries(buf) {   // central directory → { name: { off, csize, size, method } }
  const b = new Uint8Array(buf); let e = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 70000); i--) if (u32(b, i) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error("Not an .xlsx file (zip directory not found)");
  let n = u16(b, e + 10), p = u32(b, e + 16); const out = {};
  for (let k = 0; k < n; k++) {
    if (u32(b, p) !== 0x02014b50) break;
    const method = u16(b, p + 10), csize = u32(b, p + 20), size = u32(b, p + 24), nl = u16(b, p + 28), xl = u16(b, p + 30), cl = u16(b, p + 32), lho = u32(b, p + 42);
    const name = te.decode(b.subarray(p + 46, p + 46 + nl));
    const lnl = u16(b, lho + 26), lxl = u16(b, lho + 28);
    out[name] = { off: lho + 30 + lnl + lxl, csize, size, method };
    p += 46 + nl + xl + cl;
  }
  return out;
}
function entryStream(buf, en) {
  const part = new Blob([new Uint8Array(buf, en.off, en.csize)]).stream();
  const s = en.method === 8 ? part.pipeThrough(new DecompressionStream("deflate-raw")) : part;
  return s.pipeThrough(new TextDecoderStream());
}
async function entryText(buf, en) { const r = entryStream(buf, en).getReader(); let s = ""; for (;;) { const { done, value } = await r.read(); if (done) break; s += value; } return s; }
const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const unx = (s) => (s.indexOf("&") < 0 ? s : s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (m, e) => (e[0] === "#" ? String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e.toLowerCase()] || m)));
const colIx = (ref) => { let n = 0, i = 0; for (; i < ref.length; i++) { const c = ref.charCodeAt(i); if (c < 65 || c > 90) break; n = n * 26 + c - 64; } return n - 1; };
const tText = (x) => { let s = "", m; const re = /<t\b[^>]*>([\s\S]*?)<\/t>|<t\b[^>]*\/>/g; while ((m = re.exec(x))) s += m[1] || ""; return unx(s); };

async function sharedStrings(buf, ents) {
  const en = ents["xl/sharedStrings.xml"]; if (!en) return [];
  const r = entryStream(buf, en).getReader(), out = []; let s = "";
  for (;;) {
    const { done, value } = await r.read(); if (value) s += value;
    let k = s.lastIndexOf("</si>"); if (k < 0 && !done) continue;
    const chunk = k >= 0 ? s.slice(0, k + 5) : s; s = k >= 0 ? s.slice(k + 5) : "";
    const re = /<si>([\s\S]*?)<\/si>|<si\/>/g; let m; while ((m = re.exec(chunk))) out.push(m[1] ? tText(m[1]) : "");
    if (done) break;
  }
  return out;
}
async function sheetList(buf, ents) {
  const wb = ents["xl/workbook.xml"] ? await entryText(buf, ents["xl/workbook.xml"]) : "", rel = ents["xl/_rels/workbook.xml.rels"] ? await entryText(buf, ents["xl/_rels/workbook.xml.rels"]) : "";
  const R = {}; let m; const rr = /<Relationship\b[^>]*>/g; while ((m = rr.exec(rel))) { const id = /Id="([^"]+)"/.exec(m[0]), t = /Target="([^"]+)"/.exec(m[0]); if (id && t) R[id[1]] = t[1].replace(/^\/?(xl\/)?/, "xl/"); }
  const out = []; const sr = /<sheet\b[^>]*>/g; while ((m = sr.exec(wb))) { const nm = /name="([^"]*)"/.exec(m[0]), id = /r:id="([^"]+)"/.exec(m[0]); const path = id && R[id[1]]; if (nm && path && ents[path]) out.push({ name: unx(nm[1]), path }); }
  if (!out.length) Object.keys(ents).filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/.test(k)).sort().forEach((k, i) => out.push({ name: "Sheet" + (i + 1), path: k }));
  return out;
}
async function streamSheet(buf, en, ss, sink, prog) {
  const r = entryStream(buf, en).getReader(); let s = "", rowNo = 0, got = 0, stop = false;
  const cellRe = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
  const doRow = (x) => {
    const cells = []; let m, seq = 0; cellRe.lastIndex = 0;
    while ((m = cellRe.exec(x))) {
      const at = m[1], ref = /\br="([A-Z]+)\d*"/.exec(at), ix = ref ? colIx(ref[1]) : seq; seq = ix + 1;
      const t = (/\bt="([^"]+)"/.exec(at) || [])[1] || "n", inner = m[2] || ""; let v = "";
      if (t === "inlineStr") v = tText(inner);
      else { const vv = /<v>([\s\S]*?)<\/v>/.exec(inner); const raw = vv ? vv[1] : ""; v = t === "s" ? (ss[+raw] != null ? ss[+raw] : "") : t === "n" ? (raw === "" ? "" : +raw) : t === "b" ? raw === "1" : unx(raw); }
      cells[ix] = v;
    }
    for (let i = 0; i < cells.length; i++) if (cells[i] === undefined) cells[i] = "";
    return cells;
  };
  for (;;) {
    const { done, value } = await r.read();
    if (value) { s += value; got += value.length; }
    let k = s.lastIndexOf("</row>");
    if (k >= 0) {
      const chunk = s.slice(0, k + 6); s = s.slice(k + 6);
      const re = /<row\b([^>]*)>([\s\S]*?)<\/row>/g; let m;
      while ((m = re.exec(chunk))) {
        const rn = /\br="(\d+)"/.exec(m[1]), at = rn ? +rn[1] - 1 : rowNo;
        while (rowNo < at) { if (sink.row([]) === false) stop = true; rowNo++; }   // keep blank rows so row numbers stay right
        if (sink.row(doRow(m[2])) === false) stop = true; rowNo++;
        if (stop) break;
      }
      if (prog) prog(got);
    }
    if (done || stop) { if (stop) try { r.cancel(); } catch (e) { /* ignore */ } break; }
  }
  // self-closing rows (<row r="5"/>) carry no cells — nothing to send
  if (sink.end) sink.end();
  return rowNo;
}
async function streamCsv(file, name, opts) {
  const sink = opts.onSheet(name); if (!sink) return;
  const r = file.stream().pipeThrough(new TextDecoderStream()).getReader(); let s = "", got = 0;
  const sep = /\.tsv$/i.test(name) ? "\t" : null; let SEP = sep;
  const parse = (line) => { if (!SEP) SEP = (line.split("\t").length > line.split(",").length) ? "\t" : ","; const out = []; let cur = "", q = false;
    for (let i = 0; i < line.length; i++) { const c = line[i]; if (q) { if (c === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; } else if (c === '"') q = true; else if (c === SEP) { out.push(cur); cur = ""; } else cur += c; }
    out.push(cur); return out.map((x) => (/^-?\d+(\.\d+)?$/.test(x) && x.length < 16 && !/^0\d/.test(x) ? +x : x)); };
  for (;;) { const { done, value } = await r.read(); if (value) { s += value; got += value.length; } const L = s.split(/\r?\n/); s = done ? "" : L.pop(); for (const l of L) if (l !== "" && sink.row(parse(l)) === false) { try { r.cancel(); } catch (e) { /* ignore */ } done || 0; break; } if (opts.onProgress) opts.onProgress(got, file.size); if (done) break; }
  if (sink.end) sink.end();
}
export async function streamBook(file, opts) {
  const name = file.name || "file";
  if (/\.(csv|tsv|txt)$/i.test(name)) return streamCsv(file, name, opts);
  const buf = await file.arrayBuffer(), ents = zipEntries(buf), ss = await sharedStrings(buf, ents), sheets = await sheetList(buf, ents);
  const total = sheets.reduce((a, s) => a + (ents[s.path].size || 0), 0); let base = 0;
  for (const sh of sheets) {
    const sink = opts.onSheet(sh.name); if (!sink) { base += ents[sh.path].size || 0; continue; }
    await streamSheet(buf, ents[sh.path], ss, sink, opts.onProgress ? (g) => opts.onProgress(base + g, total) : null);
    base += ents[sh.path].size || 0;
  }
}
