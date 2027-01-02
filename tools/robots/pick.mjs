// takes the proven helpers of vivo_evd.js (login, company list, menus, presses, tables, columns, direct questions …) that another robot needs.
// node tools/robots/pick.mjs <acorn dir> <source robot> <own part> <out file> <header file>      → used by tools/robots/mk-inv.sh
import fs from "fs"; import path from "path"; import { pathToFileURL } from "url";
const [, , AC, SRC, OWN, OUT, HEAD] = process.argv;
const acorn = await import(pathToFileURL(path.join(AC, "node_modules/acorn/dist/acorn.mjs")).href);
const src = fs.readFileSync(SRC, "utf8"), own = fs.readFileSync(OWN, "utf8"), opt = { ecmaVersion: 2022 };
const ids = (node, set) => { (function w(n) { if (!n || typeof n !== "object") return; if (Array.isArray(n)) return n.forEach(w); if (n.type === "Identifier") set.add(n.name); for (const k in n) if (k !== "type" && k !== "start" && k !== "end") w(n[k]); })(node); return set; };
const body = acorn.parse(src, opt).body.find(n => n.type === "ExpressionStatement").expression.callee.body.body, D = {}, ALL = [];
for (const n of body) {
  if (n.type === "FunctionDeclaration") { const o = { n, names: [n.id.name], fn: 1 }; D[n.id.name] = o; ALL.push(o); }
  else if (n.type === "VariableDeclaration") { const o = { n, names: [] }; n.declarations.forEach(d => ids(d.id, new Set()).forEach(x => { o.names.push(x); D[x] = o; })); ALL.push(o); }
  else ALL.push({ n, names: [], st: 1 });
}
const ownAst = acorn.parse("(function(){" + own + "\n})()", opt), mine = new Set(); ownAst.body[0].expression.callee.body.body.forEach(n => { if (n.type === "FunctionDeclaration") mine.add(n.id.name); else if (n.type === "VariableDeclaration") n.declarations.forEach(d => ids(d.id, mine)); });
// "@@LIB a b@@" in the own part: the library's function a under the name b, next to the own function a
const REN = [...own.matchAll(/@@LIB (\w+) (\w+)@@/g)].map(m => [m[1], m[2]]);
const want = new Set(), todo = [...ids(ownAst, new Set())].filter(x => D[x] && !mine.has(x));
REN.forEach(([a]) => ids(D[a].n, new Set()).forEach(y => { if (D[y] && !mine.has(y)) todo.push(y); }));
while (todo.length) { const x = todo.pop(), o = D[x]; if (!o || want.has(o)) continue; want.add(o); ids(o.n, new Set()).forEach(y => { if (D[y] && !mine.has(y) && !want.has(D[y])) todo.push(y); }); }
// single statements that belong to a picked variable (the page's questions are listened to from the very start)
ALL.forEach(o => { if (o.st) { const t = src.slice(o.n.start, o.n.end); if (/imsHook\(W\)/.test(t)) { want.add(o); } } });
let lib = ALL.filter(o => want.has(o)).map(o => { let e = o.n.end; const nl = src.indexOf("\n", e), rest = src.slice(e, nl); return "  " + src.slice(o.n.start, e) + (/^\s*;?\s*\/\//.test(rest) ? rest : ""); }).join("\n");
REN.forEach(([a, b]) => { lib += "\n  " + src.slice(D[a].n.start, D[a].n.end).replace("function " + a + "(", "function " + b + "("); });
const hd = fs.readFileSync(HEAD, "utf8").trimEnd() + "\n"; let out = hd + "(function () {\n" + lib + "\n" + own.trimEnd() + "\n})();\n";
// the file for the phone is without comments and indents (the sources in tools/robots keep them): the app takes at most 400,000 bytes
{ const C = [], tpl = []; for (const t of acorn.tokenizer(out, { ...opt, onComment: (b, x, s, e) => { if (s >= hd.length) C.push([s, e]); } })) if (t.type.label === "template") tpl.push(1); let r = "", i = 0; C.forEach(([s, e]) => { r += out.slice(i, s); i = e; }); r += out.slice(i); if (!tpl.length) r = r.split("\n").map((l, k) => l.trim()).filter(Boolean).join("\n") + "\n"; out = r; }
// spaces that only a reader of the code needs go too (names and logic stay as they are)
// without terser: the same spaces go by acorn's own tokens (a space stays only where two words or two + / - would run together, line ends stay for ASI)
const squeeze = (code) => { let r = "", prev = null; for (const t of acorn.tokenizer(code, opt)) { const txt = code.slice(t.start, t.end); if (prev) { const gap = code.slice(prev.end, t.start), a = r.slice(-1), b = txt[0]; if (/\n/.test(gap)) r += "\n"; else if ((/[\w$]/.test(a) && /[\w$]/.test(b)) || (/[+\-]/.test(a) && /[+\-]/.test(b)) || (a === "/" && b === "/")) r += " "; } r += txt; prev = t; } return r; };
try { const { minify } = await import(pathToFileURL(path.join(AC, "node_modules/terser/main.js")).href), z = out.indexOf("\n(function () {") + 1, r = await minify(out.slice(z), { ecma: 2020, compress: false, mangle: false, format: { comments: false, max_line_len: 3000 } }); if (z > 0 && r.code) out = out.slice(0, z) + r.code + "\n"; } catch (e) { const z = out.indexOf("\n(function () {") + 1, tpl = [...acorn.tokenizer(out.slice(z), opt)].some((t) => t.type.label === "template"); if (z > 0 && !tpl) { out = out.slice(0, z) + squeeze(out.slice(z)) + "\n"; console.log("spaces taken out without terser"); } else console.log("without terser (npm i terser in " + AC + ") the file is about 20% bigger"); }
acorn.parse(out, opt); fs.writeFileSync(OUT, out);
console.log("helpers", want.size, "· library", Buffer.byteLength(lib), "· own", Buffer.byteLength(own), "· file", Buffer.byteLength(out)); if (Buffer.byteLength(out) > 398000) { console.log("TOO BIG"); process.exit(1); }
