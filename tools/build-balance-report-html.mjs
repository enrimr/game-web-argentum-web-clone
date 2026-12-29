// Genera informes/balanceo-razas-clases.html desde docs/balanceo-razas-clases.md.
// Requiere el paquete `marked` (p. ej. npm i marked@15 en un directorio temporal y copiar ahí este script):
//   node build-balance-report-html.mjs docs/balanceo-razas-clases.md informes/balanceo-razas-clases.html
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { marked } from 'marked';
const [src, out] = process.argv.slice(2);
const md = readFileSync(src, 'utf8');
const slug = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/<[^>]+>/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const toc = [];
const renderer = new marked.Renderer();
renderer.heading = function ({ tokens, depth }) {
  const text = this.parser.parseInline(tokens);
  const id = slug(text);
  if (depth === 2 || depth === 3) toc.push({ depth, id, text });
  return `<h${depth} id="${id}">${text}</h${depth}>\n`;
};
renderer.table = function (token) {
  return `<div class="table-wrap">${marked.Renderer.prototype.table.call(this, token)}</div>\n`;
};
const body = marked.parse(md, { renderer, gfm: true });
const tocHtml = '<nav class="toc"><details><summary>Índice</summary><ul>' +
  toc.map(t => `<li class="l${t.depth}"><a href="#${t.id}">${t.text}</a></li>`).join('') + '</ul></details></nav>';
const html = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex">
<title>Estudio de balanceo de razas y clases — Calima Online</title>
<style>
:root{--bg:#14110f;--fg:#ece4d8;--muted:#b3a794;--accent:#e0a84f;--line:#3a322a;--card:#1e1a16;--head:#2a241e;color-scheme:dark}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.6 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
main{max-width:960px;margin:0 auto;padding:16px max(16px,env(safe-area-inset-right)) 48px max(16px,env(safe-area-inset-left))}
h1{font-size:1.6rem;line-height:1.25;color:var(--accent);margin:.6em 0 .5em}
h2{font-size:1.3rem;margin:1.8em 0 .6em;padding-bottom:.25em;border-bottom:1px solid var(--line);color:var(--accent)}
h3{font-size:1.08rem;margin:1.4em 0 .5em}
a{color:var(--accent)}
code{font:.88em ui-monospace,SFMono-Regular,Menlo,monospace;background:var(--head);padding:.1em .35em;border-radius:4px;word-break:break-word}
pre{overflow-x:auto;background:var(--card);padding:12px;border-radius:8px}
pre code{background:none;padding:0}
blockquote{margin:1em 0;padding:.6em 1em;border-left:4px solid var(--accent);background:var(--card);border-radius:0 8px 8px 0;color:var(--muted)}
blockquote p{margin:.3em 0}
ul,ol{padding-left:1.4em}
li{margin:.25em 0}
.table-wrap{overflow-x:auto;-webkit-overflow-scrolling:touch;margin:1em 0;border:1px solid var(--line);border-radius:8px}
table{border-collapse:separate;border-spacing:0;width:max-content;min-width:100%;font-size:.9rem;font-variant-numeric:tabular-nums}
th,td{padding:6px 10px;border-bottom:1px solid var(--line);text-align:left;vertical-align:top}
td{min-width:3.5em;max-width:17em}
th{background:var(--head);white-space:nowrap}
td{background:var(--bg)}
tr:nth-child(even) td{background:var(--card)}
tbody tr:last-child td{border-bottom:none}
td:first-child,th:first-child{position:sticky;left:0;z-index:1;max-width:9.5em;font-weight:600;box-shadow:1px 0 0 var(--line)}
th:first-child{z-index:2;white-space:normal}
.toc{margin:1em 0;background:var(--card);border:1px solid var(--line);border-radius:8px;padding:8px 12px}
.toc summary{cursor:pointer;font-weight:600}
.toc ul{list-style:none;padding:0;margin:.5em 0 0}
.toc li.l3{padding-left:1em;font-size:.92em}
.toc a{text-decoration:none}
footer{margin-top:3em;color:var(--muted);font-size:.85rem}
@media (max-width:600px){body{font-size:15px}table{font-size:.82rem}th,td{padding:5px 8px}td{max-width:14em}td:first-child,th:first-child{max-width:7.5em}}
</style>
</head>
<body>
<main>
${body.replace(/(<\/h1>\n)/, `$1${tocHtml}\n`)}
<footer>Generado a partir de <code>docs/balanceo-razas-clases.md</code>.</footer>
</main>
</body>
</html>
`;
mkdirSync(out.replace(/\/[^/]+$/, ''), { recursive: true });
writeFileSync(out, html);
console.log('ok', out, html.length);
