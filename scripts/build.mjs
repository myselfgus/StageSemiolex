// Copia o painel servido em public/ para src/generated/ como texto, para o worker
// montar o html embutido (WlsRPC.painelHtml) e o MCP App (ui://wls/painel.html).
import { copyFileSync, mkdirSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { runInNewContext } from "node:vm";

mkdirSync("src/generated", { recursive: true });
copyFileSync("public/index.html", "src/generated/painel.html.txt");
copyFileSync("public/d3.min.js", "src/generated/d3.min.js.txt");
console.log("src/generated: painel.html.txt, d3.min.js.txt");

// Textos fixos de /asl e /edlp (EXPLICA, IND, ...) para o PDF da /wls (src/latexWls.ts): lidos das próprias páginas, para o
// PDF dizer exatamente o que a página diz. Cada constante é um literal JS no script da página; o trecho é avaliado num
// contexto vazio (sem acesso a nada) e gravado como JSON.
function literal(html, nome) {
  const i = html.indexOf(`const ${nome} = `);
  if (i < 0) throw new Error(`build: ${nome} não encontrado`);
  let k = html.indexOf("=", i) + 1, prof = 0, aspas = null;
  for (; k < html.length; k++) {
    const c = html[k];
    if (aspas) { if (c === "\\") k++; else if (c === aspas) aspas = null; continue; }
    if (c === "'" || c === '"' || c === "`") aspas = c;
    else if (c === "{" || c === "[" || c === "(") prof++;
    else if (c === "}" || c === "]" || c === ")") prof--;
    else if (c === ";" && prof === 0) break;
  }
  return html.slice(i, k + 1);
}
function textos(arquivo, nomes) {
  const html = readFileSync(arquivo, "utf8");
  return runInNewContext(`${nomes.map((n) => literal(html, n)).join("\n")}\n({${nomes.join(",")}})`, Object.create(null), { timeout: 1000 });
}
const TEXTOS_WLS = {
  asl: textos("public/asl.html", ["EXPLICA", "NOMES", "OLHA", "MARCAS", "REFS", "RDOC6", "HITOP", "BIG5", "PERMA5", "WHO6"]),
  edlp: textos("public/edlp.html", ["ORIG", "CONJ", "IND", "EXTRA", "NOME_SUB", "NOME_DIST", "CAMPO"]),
};
writeFileSync("src/generated/textos-wls.json.txt", JSON.stringify(TEXTOS_WLS));
console.log(`src/generated: textos-wls.json.txt (${Object.keys(TEXTOS_WLS.asl.EXPLICA).length} explicações da ASL, ${Object.keys(TEXTOS_WLS.edlp.IND).length} indicadores do EDLP)`);

// Conferência do /settler-wls.js: ele é servido com cache immutable, então o ?v= nas páginas tem de mudar junto com o
// arquivo (mapa de classes e ícones). Se mudar o arquivo e não o ?v=, o navegador continua com o antigo (foi assim que a
// troca de ícones para o Entypo+ ficou sem aparecer). Confere também se o painel embutido (RPC e MCP App) acha as tags do
// SettlerUI no index.html. Qualquer diferença para o build.
let esbuild = null;
try { esbuild = await import("esbuild"); } catch { console.warn("build: esbuild não encontrado; conferência do settler-wls.js pulada"); }
if (esbuild) {
  const r = await esbuild.build({
    stdin: { contents: 'export { settlerCorpo, SETTLER_JS_V } from "./src/settler.ts"; export { painelHtml, painelMcpHtml } from "./src/painel.ts";', resolveDir: process.cwd(), loader: "ts" },
    bundle: true, platform: "node", format: "esm", write: false, loader: { ".css": "text", ".txt": "text" }, logLevel: "silent",
  });
  const arq = join(tmpdir(), `wls-confere-${process.pid}.mjs`);
  writeFileSync(arq, r.outputFiles[0].text);
  const m = await import(pathToFileURL(arq).href);
  rmSync(arq, { force: true });
  const v = createHash("sha256").update(m.settlerCorpo()).digest("hex").slice(0, 8);
  const erros = [];
  if (m.SETTLER_JS_V !== v) erros.push(`SETTLER_JS_V em src/settler.ts é ${m.SETTLER_JS_V}, mas o settler-wls.js de agora é ${v}: troque lá e nas páginas`);
  for (const f of ["public/index.html", "public/grafo.html", "public/asl.html", "public/edlp.html", "public/wls.html"]) if (!readFileSync(f, "utf8").includes(`/settler-wls.js?v=${v}`)) erros.push(`${f} não carrega /settler-wls.js?v=${v}`);
  for (const [n, fn] of [["painelHtml", m.painelHtml], ["painelMcpHtml", m.painelMcpHtml]]) {
    try { fn(); } catch (e) { erros.push(`${n}: ${String(e.message).split("\n")[0]}`); }
  }
  if (erros.length) { console.error("build: " + erros.join("\nbuild: ")); process.exit(1); }
  console.log(`settler-wls.js?v=${v} conferido nas páginas e no painel embutido`);
}
