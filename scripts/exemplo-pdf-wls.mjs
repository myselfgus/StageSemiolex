// PDF da /wls com o paciente fictício (public/asl-exemplo.json e public/edlp-exemplo.json), compilado com o LuaLaTeX
// deste computador, para conferir o src/latexWls.ts sem o Container. Uso: npm run build && node scripts/exemplo-pdf-wls.mjs [pasta]
// Gera dois PDFs: "todos" (todos os itens e conteúdos) e "alguns" (só parte deles). A Leitura do caso usada aqui é
// fictícia e curta (o exemplo não tem leitura gerada), só para exercitar as duas seções.
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import * as esbuild from "esbuild";

const saida = resolve(process.argv[2] || "/tmp/wls-pdf-exemplo");
const r = await esbuild.build({ entryPoints: ["src/latexWls.ts"], bundle: true, platform: "node", format: "esm", write: false, loader: { ".txt": "text" }, logLevel: "silent" });
const arq = join(tmpdir(), `wls-latex-${process.pid}.mjs`);
writeFileSync(arq, r.outputFiles[0].text);
const W = await import(pathToFileURL(arq).href);
rmSync(arq, { force: true });

const asl = JSON.parse(readFileSync("public/asl-exemplo.json", "utf8")).consultas.map((c) => ({ ...c, data: c.asl?.consulta?.data ?? null, chave: null, sha256: null }));
const edlp = JSON.parse(readFileSync("public/edlp-exemplo.json", "utf8")).consultas.map((c) => ({ ...c, data: c.edlp?.consulta?.data ?? null, chave: null, sha256: null }));
const leitura = {
  resumo: "M., três consultas depois da separação: a perda segue no centro, mas a fala **sai do eu** e começa a apontar para o futuro.",
  juntas: ["Nas três consultas o fim do namoro organiza a fala. Da primeira para a terceira, caem as palavras negativas e os absolutistas e sobem a compreensão e o \"nós\".", "- o sono melhora junto com o curso\n- a mãe continua sendo o ponto de atrito"],
  posicao: [{ titulo: "O luto ainda não foi elaborado", texto: "A atividade referencial alta na cena da separação, com pouca reflexão em volta, indica experiência viva ainda não elaborada.", referenciais: ["Bucci (1997)"] }],
  referenciais: [{ referencial: "RDoC", sintese: "Valência negativa (perda) em intensidade alta nas três consultas.", apoio: "AF3, CG3 e RR1." }],
  proximas: ["Acompanhar o sono e a matrícula no curso.", "Retomar a conversa com a mãe."],
  integracao: ["Os referenciais convergem num quadro de luto com autocrítica, com proteção nas relações de trabalho."],
  hipoteses_diagnosticas: [{ hipotese: "Reação de luto prolongada", sustentacao: "Perda no centro da fala por três consultas.", contra: "Funcionamento preservado no trabalho.", o_que_confirmaria: "Persistência além de seis meses.", frameworks: ["RDoC", "HiTOP"] }],
  prognostico: { texto: ["Favorável, com melhora já visível na fala."], fatores_de_risco: ["isolamento à noite"], fatores_de_protecao: ["curso", "colegas"], marcadores: ["sono", "\"nós\" por mil"] },
  frameworks: [{ nome: "HiTOP", o_que_e: "Espectros contínuos de psicopatologia.", leitura: ["Internalizante moderado, em queda."], achados: [{ item: "Internalizante", nivel: "moderado", evidencia: "\"eu estrago tudo que dá certo\"" }] }],
};
const dados = { slug: "exemplo", nome: "Exemplo (fictício)", asl, edlp, leitura: { leitura } };
const todas = asl.map((c) => c.consulta);
const PEDIDOS = {
  todos: { itens: W.ITENS_WLS, consultas: todas, conteudo: Object.fromEntries(Object.keys(W.GRUPOS_WLS).map((g) => [g, [...W.CONTEUDOS_WLS]])) },
  alguns: { itens: ["asl_sintese", "asl_afeto", "asl_referenciais", "edlp_visao", "edlp_mudou", "serie_edlp"], consultas: todas.slice(1), conteudo: { caso: [], asl: ["graficos"], edlp: ["textos", "graficos"], serie: ["graficos"] } },
};
const agora = new Date("2026-12-02T15:00:00-03:00");
for (const [nome, pedido] of Object.entries(PEDIDOS)) {
  const pasta = join(saida, nome);
  rmSync(pasta, { recursive: true, force: true }); mkdirSync(pasta, { recursive: true });
  for (const f of W.FONTES_PDF_WLS) copyFileSync(join("public/fontes-pdf", f), join(pasta, f));
  writeFileSync(join(pasta, "main.tex"), W.montarLatexWls(dados, pedido, agora));
  // Como o servidor do LatexContainer: 3 passadas, parando no primeiro erro.
  for (let i = 0; i < 3; i++) {
    try { execFileSync("lualatex", ["-interaction=nonstopmode", "-halt-on-error", "main.tex"], { cwd: pasta, stdio: "pipe", timeout: 300000 }); }
    catch { const log = readFileSync(join(pasta, "main.log"), "utf8"); const k = log.indexOf("\n! "); console.error(`${nome}: erro na passada ${i + 1}\n${k >= 0 ? log.slice(k, k + 3000) : log.slice(-3000)}`); process.exit(1); }
  }
  const pdf = join(saida, W.nomeArquivoWls(`exemplo-${nome}`, agora));
  copyFileSync(join(pasta, "main.pdf"), pdf);
  console.log(`${nome}: ${pdf}`);
}
