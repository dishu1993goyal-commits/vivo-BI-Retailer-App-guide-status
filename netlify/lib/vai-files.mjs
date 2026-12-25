// ✨ vWork AI — files from an answer: Excel (.xlsx, with live formulas for the formula templates), Word (.docx) and PDF.
// No libraries: a small zip writer for xlsx / docx and a plain PDF writer (Helvetica / Courier; Latin text only — Hindi goes to Word).
import { deflateRawSync } from "node:zlib";

const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (b) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function zip(files) {
  const parts = [], cent = []; let off = 0;
  for (const f of files) {
    const name = Buffer.from(f.name, "utf8"), raw = Buffer.isBuffer(f.data) ? f.data : Buffer.from(f.data, "utf8"), z = deflateRawSync(raw), crc = crc32(raw);
    const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x0800, 6); h.writeUInt16LE(8, 8); h.writeUInt32LE(0, 10); h.writeUInt32LE(crc, 14); h.writeUInt32LE(z.length, 18); h.writeUInt32LE(raw.length, 22); h.writeUInt16LE(name.length, 26); h.writeUInt16LE(0, 28);
    parts.push(h, name, z);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0x0800, 8); c.writeUInt16LE(8, 10); c.writeUInt32LE(0, 12); c.writeUInt32LE(crc, 16); c.writeUInt32LE(z.length, 20); c.writeUInt32LE(raw.length, 24); c.writeUInt16LE(name.length, 28); c.writeUInt32LE(off, 42);
    cent.push(c, name); off += 30 + name.length + z.length;
  }
  const cd = Buffer.concat(cent), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(files.length, 8); e.writeUInt16LE(files.length, 10); e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(off, 16);
  return Buffer.concat([...parts, cd, e]);
}
const xe = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");
export const colL = (i) => { let s = ""; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
const numOf = (v) => { if (typeof v === "number") return v; const t = String(v == null ? "" : v).replace(/[,₹\s]/g, "").replace(/%$/, ""); return /^-?\d+(\.\d+)?$/.test(t) ? +t : null; };

// sheets: [{ name, rows: [[cell]] }], cell = value | { f: "SUM(A1:A3)", v: 12 }
export function xlsxFile(sheets) {
  const names = []; sheets = sheets.filter((s) => s && s.rows).slice(0, 20);
  sheets.forEach((s, i) => { let n = String(s.name || "Sheet" + (i + 1)).replace(/[\\\/?*\[\]:]/g, " ").slice(0, 31).trim() || "Sheet" + (i + 1); while (names.includes(n)) n = n.slice(0, 28) + "_" + i; names.push(n); });
  const files = [
    { name: "[Content_Types].xml", data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' + names.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("") + "</Types>" },
    { name: "_rels/.rels", data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
    { name: "xl/workbook.xml", data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView/></bookViews><sheets>' + names.map((n, i) => `<sheet name="${xe(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("") + '</sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>' },
    { name: "xl/_rels/workbook.xml.rels", data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + names.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("") + `<Relationship Id="rId${names.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>` },
    { name: "xl/styles.xml", data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.##"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Arial"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF3C3CD6"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="5"><xf/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"><alignment wrapText="1" vertical="center"/></xf><xf numFmtId="164" applyNumberFormat="1"/><xf><alignment wrapText="1" vertical="top"/></xf><xf numFmtId="10" applyNumberFormat="1"/></cellXfs></styleSheet>' },
  ];
  sheets.forEach((s, si) => {
    const rows = s.rows.slice(0, 20000), widths = [];
    rows.slice(0, 300).forEach((r) => r.forEach((c, i) => { const v = c && typeof c === "object" ? c.v : c; widths[i] = Math.min(s.wrap && i === 0 ? 110 : 50, Math.max(widths[i] || 8, String(v == null ? "" : v).length + 2)); }));
    const pc = s.head !== false && rows[0] ? rows[0].map((h) => /%|share|achiev|growth|change/i.test(String(h || ""))) : [];
    const body = rows.map((r, ri) => `<row r="${ri + 1}">` + r.map((c, ci) => {
      const ref = colL(ci) + (ri + 1), st = ri === 0 && s.head !== false ? ' s="1"' : s.wrap ? ' s="3"' : ri > 0 && pc[ci] ? ' s="4"' : "";
      if (c && typeof c === "object" && c.f) { const v = c.v; return `<c r="${ref}"${st || ' s="2"'}><f>${xe(c.f)}</f>${typeof v === "number" && isFinite(v) ? `<v>${v}</v>` : ""}</c>`; }
      const n = ri === 0 && s.head !== false ? null : numOf(c);
      if (n != null && String(c).replace(/[,₹\s]/g, "").length < 15 && !/^0\d/.test(String(c).trim())) return `<c r="${ref}"${st || ' s="2"'}><v>${n}</v></c>`;
      return c == null || c === "" ? "" : `<c r="${ref}" t="inlineStr"${st}><is><t xml:space="preserve">${xe(String(c).slice(0, 32000))}</t></is></c>`;
    }).join("") + "</row>").join("");
    files.push({ name: `xl/worksheets/sheet${si + 1}.xml`, data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' + (s.head !== false ? '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' : "") + "<cols>" + widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w || 10}" customWidth="1"/>`).join("") + "</cols><sheetData>" + body + "</sheetData>" + (s.head !== false && rows.length > 1 && rows[0].length ? `<autoFilter ref="A1:${colL(rows[0].length - 1)}${rows.length}"/>` : "") + "</worksheet>" });
  });
  return zip(files);
}

// the answer text (markdown-ish) → blocks
function blocks(text) {
  return String(text || "").split("\n").map((l) => {
    const h = l.match(/^#{1,4}\s*(.+)$/), b = l.match(/^\s*(?:[-*•]|\d+[.)])\s+(.*)$/);
    return h ? { k: "h", t: h[1] } : b ? { k: "li", t: b[1] } : { k: "p", t: l };
  }).filter((x, i, a) => x.t.trim() || (i > 0 && a[i - 1].t.trim()));
}
function runs(t) { return String(t).split(/(\*\*[^*]+\*\*)/).filter(Boolean).map((p) => { const b = /^\*\*(.+)\*\*$/.exec(p); return `<w:r>${b ? "<w:rPr><w:b/></w:rPr>" : ""}<w:t xml:space="preserve">${xe(b ? b[1] : p)}</w:t></w:r>`; }).join(""); }
// doc = { title, sub, text, tables: [{ name, head, rows }] }
export function docxFile(doc) {
  const P = (inner, pPr) => `<w:p>${pPr ? "<w:pPr>" + pPr + "</w:pPr>" : ""}${inner}</w:p>`;
  let body = P(`<w:r><w:rPr><w:b/><w:color w:val="3C3CD6"/><w:sz w:val="36"/></w:rPr><w:t xml:space="preserve">${xe(doc.title)}</w:t></w:r>`, '<w:spacing w:after="80"/>');
  if (doc.sub) body += P(`<w:r><w:rPr><w:color w:val="6A6F8F"/><w:sz w:val="18"/></w:rPr><w:t xml:space="preserve">${xe(doc.sub)}</w:t></w:r>`, '<w:spacing w:after="200"/>');
  blocks(doc.text).forEach((x) => {
    if (x.k === "h") body += P(`<w:r><w:rPr><w:b/><w:sz w:val="26"/></w:rPr><w:t xml:space="preserve">${xe(x.t.replace(/\*\*/g, ""))}</w:t></w:r>`, '<w:spacing w:before="200" w:after="80"/>');
    else if (x.k === "li") body += P('<w:r><w:t xml:space="preserve">•  </w:t></w:r>' + runs(x.t), '<w:ind w:left="360" w:hanging="220"/><w:spacing w:after="60"/>');
    else body += P(runs(x.t), '<w:spacing w:after="100"/>');
  });
  (doc.tables || []).slice(0, 6).forEach((t) => {
    const rows = [t.head].concat(t.rows.slice(0, 300)), n = Math.max(1, ...rows.map((r) => r.length)), cw = Math.floor(9000 / Math.min(n, 12));
    body += P(`<w:r><w:rPr><w:b/><w:sz w:val="24"/></w:rPr><w:t xml:space="preserve">${xe(t.name || "Table")}${t.rows.length > 300 ? " (first 300 of " + t.rows.length + " rows — all rows are in the Excel)" : ""}</w:t></w:r>`, '<w:spacing w:before="240" w:after="80"/>');
    body += '<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/><w:tblBorders><w:top w:val="single" w:sz="4" w:color="C9CCE0"/><w:left w:val="single" w:sz="4" w:color="C9CCE0"/><w:bottom w:val="single" w:sz="4" w:color="C9CCE0"/><w:right w:val="single" w:sz="4" w:color="C9CCE0"/><w:insideH w:val="single" w:sz="4" w:color="C9CCE0"/><w:insideV w:val="single" w:sz="4" w:color="C9CCE0"/></w:tblBorders></w:tblPr>' +
      rows.map((r, ri) => "<w:tr>" + Array.from({ length: Math.min(n, 12) }, (_, ci) => `<w:tc><w:tcPr><w:tcW w:w="${cw}" w:type="dxa"/>${ri === 0 ? '<w:shd w:val="clear" w:color="auto" w:fill="EDEBFF"/>' : ""}</w:tcPr><w:p><w:r><w:rPr>${ri === 0 ? "<w:b/>" : ""}<w:sz w:val="18"/></w:rPr><w:t xml:space="preserve">${xe(r[ci] == null ? "" : typeof r[ci] === "object" ? r[ci].v : r[ci])}</w:t></w:r></w:p></w:tc>`).join("") + "</w:tr>").join("") + "</w:tbl>";
  });
  const files = [
    { name: "[Content_Types].xml", data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>' },
    { name: "_rels/.rels", data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>' },
    { name: "word/document.xml", data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' + body + '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1000" w:right="1000" w:bottom="1000" w:left="1000" w:header="500" w:footer="500" w:gutter="0"/></w:sectPr></w:body></w:document>' },
  ];
  return zip(files);
}

// ---- PDF (A4, Helvetica text + Courier tables). Characters outside Latin-1 become "?" except ₹ → Rs. and common punctuation.
const WIN = { "₹": "Rs.", "•": "-", "–": "-", "—": "-", "’": "'", "‘": "'", "“": '"', "”": '"', "…": "...", "›": ">", "→": "->", "×": "x", "✓": "v", "✅": "", "⚠": "!" };
function latin(s) { return String(s == null ? "" : s).replace(/[^\x20-\x7e\xa0-\xff]/g, (c) => (c in WIN ? WIN[c] : /[\u{1F000}-\u{1FFFF}☀-➿️‍]/u.test(c) ? "" : "?")).replace(/  +/g, " "); }
const pesc = (s) => latin(s).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
function wrap(t, n) { const out = []; String(t).split("\n").forEach((line) => { let l = line; while (l.length > n) { let i = l.lastIndexOf(" ", n); if (i < n * 0.5) i = n; out.push(l.slice(0, i)); l = l.slice(i).trimStart(); } out.push(l); }); return out; }
export function pdfFile(doc) {
  const pages = []; let cur = [], y = 800;
  const np = () => { pages.push(cur); cur = []; y = 800; };
  const line = (txt, font, size, x, gap) => { if (y < 50) np(); cur.push(`BT /${font} ${size} Tf ${x} ${y} Td (${pesc(txt)}) Tj ET`); y -= gap; };
  wrap(latin(doc.title), 60).forEach((l) => line(l, "F2", 16, 50, 22));
  if (doc.sub) wrap(latin(doc.sub), 100).forEach((l) => line(l, "F1", 8.5, 50, 12));
  y -= 8;
  blocks(doc.text).forEach((x) => {
    const t = latin(x.t.replace(/\*\*/g, ""));
    if (x.k === "h") { y -= 6; wrap(t, 75).forEach((l) => line(l, "F2", 12, 50, 16)); }
    else if (x.k === "li") wrap(t, 92).forEach((l, i) => line((i ? "   " : "-  ") + l, "F1", 10, 56, 14));
    else if (t.trim()) wrap(t, 98).forEach((l) => line(l, "F1", 10, 50, 14)); else y -= 6;
  });
  (doc.tables || []).slice(0, 4).forEach((t) => {
    const rows = [t.head].concat(t.rows.slice(0, 200)), nc = Math.min(Math.max(1, ...rows.map((r) => r.length)), 8), cw = Math.max(6, Math.floor(100 / nc) - 1);
    y -= 10; line(latin(t.name || "Table") + (t.rows.length > 200 ? "  (first 200 of " + t.rows.length + " rows - all rows in the Excel)" : ""), "F2", 11, 50, 15);
    rows.forEach((r, ri) => { const txt = Array.from({ length: nc }, (_, i) => { const v = latin(r[i] == null ? "" : typeof r[i] === "object" ? r[i].v : r[i]); return (v.length > cw ? v.slice(0, cw - 1) + "~" : v).padEnd(cw + 1); }).join(""); line(txt, ri === 0 ? "F4" : "F3", 7.5, 50, 10); });
  });
  np();
  const objs = [], add = (s) => { objs.push(s); return objs.length; };
  const fonts = [add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"), add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>"), add("<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>"), add("<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold /Encoding /WinAnsiEncoding >>")];
  const pagesId = objs.length + 1 + pages.length * 2; const kids = [];
  pages.forEach((p, i) => {
    const s = Buffer.from(p.concat([`BT /F1 7 Tf 50 25 Td (${pesc((doc.foot || "vWork AI") + "  -  page " + (i + 1) + " of " + pages.length)}) Tj ET`]).join("\n"), "latin1");
    const c = add(`<< /Length ${s.length} >>\nstream\n${s.toString("latin1")}\nendstream`);
    kids.push(add(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${fonts[0]} 0 R /F2 ${fonts[1]} 0 R /F3 ${fonts[2]} 0 R /F4 ${fonts[3]} 0 R >> >> /Contents ${c} 0 R >>`));
  });
  add(`<< /Type /Pages /Kids [${kids.map((k) => k + " 0 R").join(" ")}] /Count ${kids.length} >>`);
  const cat = add(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`);
  let out = "%PDF-1.4\n%\xe2\xe3\xcf\xd3\n"; const offs = [];
  objs.forEach((o, i) => { offs.push(Buffer.byteLength(out, "latin1")); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = Buffer.byteLength(out, "latin1");
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map((o) => String(o).padStart(10, "0") + " 00000 n \n").join("") + `trailer\n<< /Size ${objs.length + 1} /Root ${cat} 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(out, "latin1");
}
