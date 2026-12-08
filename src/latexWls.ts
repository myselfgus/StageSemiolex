/**
 * PDF da página /wls: Leitura do caso, Frameworks e hipóteses e, por consulta, a ASL nova e o EDLP, com os textos fixos
 * das páginas /asl e /edlp (EXPLICA, IND, ... lidos das próprias páginas pelo scripts/build.mjs) e os desenhos delas
 * refeitos em TikZ a partir dos mesmos JSON: percurso, plano valência × ativação, réguas das três origens com a faixa
 * habitual, barras dos referenciais, rede, séries por consulta.
 * Design Filete, o das páginas: branco e zinco, ametista só no que é destaque, valência terracota ↔ azul com cinza no
 * meio, filete fino como fio de seção, nada de caixas coloridas. Fontes das páginas: Commissioner (títulos, 300), Nunito
 * Sans (texto), Mulish (subtítulos), Lexend (rótulos), Familjen Grotesk (números, tabulares). Arquivos em
 * public/fontes-pdf/ (FONTES_PDF_WLS); compilado com LuaLaTeX no LatexContainer, como o PDF do painel.
 */
import TEXTOS_TXT from "./generated/textos-wls.json.txt";
import { PROFISSIONAL, tx } from "./latex";

const AQ = "\"\u201C\u201D";
/** Tira aspas duplas do começo e do fim (inclusive a de fechamento antes de pontuação final). */
function semAspas(v: unknown): string {
  if (v === null || v === undefined) return "—";
  return String(v)
    .trim()
    .replace(new RegExp(`^[${AQ}\\s]+`), "")
    .replace(new RegExp(`[${AQ}]([.,;:!?…]*)$`), "$1")
    .replace(new RegExp(`[${AQ}\\s]+$`), "");
}
/** O trecho entre aspas curvas, sem duplicar as que o dado já traz. */
function aspas(v: unknown): string {
  return `\u201C${tx(semAspas(v))}\u201D`;
}
import type { Registro } from "./leitura";
import type { ConsultaAsl } from "./asl";
import type { ConsultaEdlp } from "./edlp";

type J = any; // eslint-disable-line @typescript-eslint/no-explicit-any

/* ---------------- o que dá para escolher ---------------- */

export const GRUPOS_WLS = {
  caso: { nome: "Leitura do caso", itens: [["leitura", "Leitura do caso"], ["frameworks", "Frameworks e hipóteses"]] },
  asl: { nome: "ASL", itens: [["asl_sintese", "Síntese"], ["asl_percurso", "Percurso"], ["asl_afeto", "Afeto"], ["asl_dominios", "Os 8 domínios"], ["asl_referenciais", "Referenciais"]] },
  edlp: { nome: "EDLP", itens: [["edlp_visao", "Visão dos 4 conjuntos"], ["edlp_indicadores", "Cartões dos indicadores"], ["edlp_temas", "Temas"], ["edlp_mudou", "O que mudou"], ["edlp_limites", "Limites"]] },
  serie: { nome: "Ao longo das consultas", itens: [["serie_asl", "ASL ao longo das consultas"], ["serie_edlp", "EDLP ao longo das consultas"]] },
} as const;
export type GrupoWls = keyof typeof GRUPOS_WLS;
export const ITENS_WLS = Object.values(GRUPOS_WLS).flatMap((g) => g.itens.map((i) => i[0]));
export type ItemWls = (typeof ITENS_WLS)[number];
/** O que entra em cada grupo: textos (leituras e números), gráficos (TikZ), trechos da fala e o que é cada medida. */
export const CONTEUDOS_WLS = ["textos", "graficos", "trechos", "explica"] as const;
export type ConteudoWls = (typeof CONTEUDOS_WLS)[number];

export interface DadosWls { slug: string; nome: string; asl: ConsultaAsl[]; edlp: ConsultaEdlp[]; leitura: Registro | null }
export interface PedidoWls { itens: ItemWls[]; consultas: string[]; conteudo: Record<GrupoWls, ConteudoWls[]> }

/** Arquivos de fonte (public/fontes-pdf/) que o .tex da /wls usa; vão junto para a compilação. */
export const FONTES_PDF_WLS = ["NunitoSans-Regular.ttf", "NunitoSans-Bold.ttf", "NunitoSans-Italic.ttf", "NunitoSans-BoldItalic.ttf", "Commissioner-Light.ttf", "Commissioner-Regular.ttf", "Mulish-Medium.ttf", "Lexend-Medium.ttf", "Lexend-ExtraLight.ttf", "LexendMarca-150.ttf", "FamiljenGrotesk-Regular.ttf", "FamiljenGrotesk-Medium.ttf"];

/* ---------------- textos fixos das páginas ---------------- */

const T = JSON.parse(TEXTOS_TXT) as { asl: J; edlp: J };
const EXPLICA = T.asl.EXPLICA as Record<string, { t: string; o: string; a: [string, string][]; f: string }>;
const NOMES = T.asl.NOMES as Record<string, string>;
const OLHA = T.asl.OLHA as Record<string, string>;
const DOMS = Object.keys(NOMES);
const MARCAS = T.asl.MARCAS as [string, string][];
const REFS = T.asl.REFS as [string, string, string][];
const RDOC6 = T.asl.RDOC6 as string[], HITOP = T.asl.HITOP as string[], BIG5 = T.asl.BIG5 as string[], PERMA5 = T.asl.PERMA5 as string[], WHO6 = T.asl.WHO6 as string[];
const ORIG = T.edlp.ORIG as Record<"calc" | "asl" | "pont", { nome: string; g: string; o: string }>;
const CONJ = T.edlp.CONJ as { k: string; nome: string; curto?: string; olha: string; ids: string[] }[];
const IND = T.edlp.IND as Record<string, { t: string; o: ("calc" | "asl" | "pont")[]; e: string; c: string; x: string; r: string }>;
const EXTRA = T.edlp.EXTRA as Record<string, { t: string; e: string; a?: [string, string][]; r: string }>;
const NOME_SUB = T.edlp.NOME_SUB as Record<string, string>, NOME_DIST = T.edlp.NOME_DIST as Record<string, string>, CAMPO = T.edlp.CAMPO as Record<string, string>;
const CONJ_DE: Record<string, string> = Object.fromEntries(CONJ.flatMap((c) => c.ids.map((i) => [i, c.k])));

/** Âncoras das medidas (ANC de public/asl.html). */
const ANC = {
  val: (v: number) => (v <= 2 ? "muito desagradável" : v <= 4 ? "desagradável" : v === 5 ? "neutra" : v <= 7 ? "agradável" : "muito agradável"),
  atv: (v: number) => (v <= 2 ? "muito calma" : v <= 4 ? "calma" : v === 5 ? "moderada" : v <= 7 ? "ativada" : "muito ativada"),
  dom: (v: number) => (v <= 3 ? "pouco controle" : v <= 6 ? "controle parcial" : "muito controle"),
  fr: (v: number) => (v < 0 ? "negativa" : v <= 1 ? "ausente" : v <= 3 ? "questionável ou baixa" : v <= 5 ? "comum" : v <= 7 ? "marcada" : "excepcional"),
  ic: (v: number) => (v <= 1 ? "uma perspectiva só" : v <= 3 ? "reconhece outra perspectiva" : v <= 5 ? "relaciona perspectivas" : "integra num quadro amplo"),
  ra: (v: number) => (v < 4 ? "geral e distante" : v < 7 ? "intermediária" : "viva e específica"),
  int: (v: number) => ["", "leve", "moderada", "marcada"][v] || "—",
  wh: (v: number) => ["", "nenhuma dificuldade", "leve", "moderada", "grave", "extrema"][v] || "—",
  perma: (v: number) => (v <= 3 ? "baixo" : v <= 6 ? "médio" : "alto"),
};

/* ---------------- utilitários ---------------- */

const L = (v: unknown): J[] => (Array.isArray(v) ? v.filter((x) => x != null && x !== "") : []);
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const fmt = (v: unknown, d = 0) => { const n = num(v); return n == null ? "—" : n.toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d }).replace("-", "−"); };
const pct = (v: unknown) => (num(v) == null ? "—" : `${fmt((v as number) * 100)}%`);
const f3 = (x: number) => (Math.round(x * 1000) / 1000).toString();
const dataCurta = (d: unknown) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d ?? "")); return m ? `${m[3]}/${m[2]}` : String(d ?? "—"); };
const dataBr = (d: unknown) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d ?? "")); return m ? `${m[3]}/${m[2]}/${m[1]}` : String(d ?? "—"); };
const igual = (x: unknown, y: unknown) => String(x ?? "").toLowerCase().trim() === String(y ?? "").toLowerCase().trim();
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** Número na fonte dos números (Familjen Grotesk, tabulares). */
const nm = (v: string) => `\\nm{${tx(v)}}`;

/** Markdown curto da Leitura do caso (parágrafos, listas, **negrito**, *itálico*, `código`) para LaTeX. */
function mdLinha(s: string): string {
  const out: string[] = []; const re = /(\*\*[^*]+\*\*|__[^_]+__|\*[^*\s][^*]*\*|`[^`]+`)/g; let i = 0, m: RegExpExecArray | null;
  while ((m = re.exec(s))) {
    if (m.index > i) out.push(tx(s.slice(i, m.index)));
    const x = m[0];
    out.push(x.startsWith("**") || x.startsWith("__") ? `\\textbf{${tx(x.slice(2, -2))}}` : x.startsWith("`") ? tx(x.slice(1, -1)) : `\\textit{${tx(x.slice(1, -1))}}`);
    i = m.index + x.length;
  }
  if (i < s.length) out.push(tx(s.slice(i)));
  return out.join("");
}
function md(t: unknown): string {
  const out: string[] = []; let lista: string[] | null = null, par: string[] = [];
  const fechaPar = () => { if (par.length) { out.push(mdLinha(par.join(" "))); par = []; } };
  const fechaLista = () => { if (lista) { out.push(`\\begin{itemize}\n${lista.map((x) => `\\item ${x}`).join("\n")}\n\\end{itemize}`); lista = null; } };
  for (const linha of String(t ?? "").split(/\n/)) {
    const l = linha.trim();
    const li = /^[-*•]\s+(.*)$/.exec(l) || /^\d+[.)]\s+(.*)$/.exec(l);
    const ti = /^#{1,6}\s+(.*)$/.exec(l);
    if (!l) { fechaPar(); fechaLista(); continue; }
    if (li) { fechaPar(); (lista ??= []).push(mdLinha(li[1])); continue; }
    fechaLista();
    if (ti) { fechaPar(); out.push(`\\paragraph{${mdLinha(ti[1])}}`); continue; }
    par.push(l);
  }
  fechaPar(); fechaLista();
  return out.join("\n\n");
}
const mdTodos = (v: unknown) => L([].concat((v ?? []) as never)).map(md).join("\n\n");

/** Trechos da fala: entre aspas, em itálico, recuados. */
function trechos(v: unknown): string {
  const ts = L(v).map((x) => (typeof x === "string" ? { trecho: x } : x)).filter((x) => x && x.trecho);
  if (!ts.length) return "";
  return `\\begin{trechos}\n${ts.map((x) => `\\item ${aspas(x.trecho)}${num(x.vez) != null ? ` {\\upshape\\obs{vez ${nm(String(x.vez))}}}` : ""}`).join("\n")}\n\\end{trechos}`;
}
const obs = (t: string) => (t ? `{\\obs{${t}}}\\par` : "");
const rot = (t: string) => `\\rot{${t}}`;
const leitura = (t: unknown) => (t ? `${tx(t)}\\par` : "");
const itens = (v: unknown) => { const a = L(v); return a.length ? `\\begin{itemize}\n${a.map((x) => `\\item ${tx(x)}`).join("\n")}\n\\end{itemize}` : ""; };
/** Números grandes lado a lado, com o rótulo pequeno (a .linha2 / .grande das páginas). */
const grandes = (xs: [string, string][]) => `\\par\\noindent ${xs.map(([v, r]) => `\\grande{${tx(v)}}{${tx(r)}}`).join("\\hspace{1.4em}")}\\par\\smallskip`;

/** Cor da valência (vcor das páginas): terracota ↔ cinza ↔ azul. */
function vcor(v: unknown): string {
  const n = num(v); if (n == null) return "mid";
  const t = (n - 5) / 4, p = Math.round(Math.min(1, Math.abs(t)) * 100);
  return `${t < 0 ? "vneg" : "vpos"}!${p}!mid`;
}

/* ---------------- peças de desenho (TikZ) ---------------- */

const LARG = 16; // cm

/** Marcas do percurso (forma() de public/asl.html), centradas em (x, y). */
function forma(tipo: string, x: number, y: number, r: number, cor: string): string {
  const X = f3(x), Y = f3(y), R = f3(r);
  if (tipo === "quebra") return `\\fill[${cor}] (${f3(x)},${f3(y + r)}) -- (${f3(x + r)},${f3(y - r)}) -- (${f3(x - r)},${f3(y - r)}) -- cycle;`;
  if (tipo === "negacao") return `\\fill[${cor}] (${X},${f3(y + r * 1.2)}) -- (${f3(x + r * 1.2)},${Y}) -- (${X},${f3(y - r * 1.2)}) -- (${f3(x - r * 1.2)},${Y}) -- cycle;`;
  if (tipo === "tlc") return `\\draw[${cor},line width=0.6pt] (${X},${f3(y + r * 1.2)}) -- (${f3(x + r * 1.2)},${Y}) -- (${X},${f3(y - r * 1.2)}) -- (${f3(x - r * 1.2)},${Y}) -- cycle;`;
  if (tipo === "abandono") return `\\draw[${cor},line width=0.7pt] (${X},${Y}) circle (${R});`;
  if (tipo === "troca") return `\\draw[${cor},line width=0.7pt] (${f3(x - r)},${f3(y - r)}) -- (${f3(x + r)},${f3(y + r)}) (${f3(x + r)},${f3(y - r)}) -- (${f3(x - r)},${f3(y + r)});`;
  if (tipo === "sonho") return `\\fill[${cor},rounded corners=0.4pt] (${f3(x - r)},${f3(y - r)}) rectangle (${f3(x + r)},${f3(y + r)});`;
  if (tipo === "contradicao") return `\\fill[${cor}] (${f3(x - r * 0.35)},${f3(y - r * 1.2)}) rectangle (${f3(x + r * 0.35)},${f3(y + r * 1.2)});`;
  return `\\fill[${cor}] (${X},${Y}) circle (${R});`;
}
const formaInline = (tipo: string) => `\\tikz[baseline=-0.6ex]{${forma(tipo, 0, 0, 0.085, "ink2")}}`;
/** Símbolo da origem (■ ◆ ●), desenhado, na cor da origem. */
function glifo(o: string, x: number, y: number, r = 0.1): string {
  if (o === "calc") return `\\fill[ocalc] (${f3(x - r)},${f3(y - r)}) rectangle (${f3(x + r)},${f3(y + r)});`;
  if (o === "asl") return `\\fill[oasl] (${f3(x)},${f3(y + r * 1.3)}) -- (${f3(x + r * 1.3)},${f3(y)}) -- (${f3(x)},${f3(y - r * 1.3)}) -- (${f3(x - r * 1.3)},${f3(y)}) -- cycle;`;
  if (o === "pont") return `\\fill[opont] (${f3(x)},${f3(y)}) circle (${f3(r * 1.1)});`;
  return `\\fill[ink] (${f3(x)},${f3(y)}) circle (${f3(r)});`;
}
const origem = (o: string) => `\\mbox{\\tikz[baseline=-0.6ex]{${glifo(o, 0, 0, 0.075)}}\\,\\rot{${tx(ORIG[o as "calc"].nome)}}}`;
const origens = (os: string[]) => os.map(origem).join("\\hspace{1em}");

/** Régua de 0 a w com o valor (ponto), a faixa (ametista clara, como na /asl) e a máxima (anel). */
function escala(v: unknown, min: number, max: number, o: { faixa?: [number, number] | null; max?: unknown; ancoras?: (string | number)[]; w?: number; faixaCor?: string } = {}): string {
  const w = o.w ?? 7, X = (x: number) => f3(clamp((x - min) / (max - min), 0, 1) * w);
  const out = [`\\begin{tikzpicture}[x=1cm,y=1cm,baseline=-0.5ex]`, `\\draw[line2,line width=1.4pt,line cap=round] (0,0) -- (${f3(w)},0);`];
  if (o.faixa && num(o.faixa[0]) != null && num(o.faixa[1]) != null) { const a = clamp(o.faixa[0], min, max), b = clamp(o.faixa[1], min, max); out.push(`\\fill[${o.faixaCor ?? "ac!26"},rounded corners=2.5pt] (${X(a)},-0.1) rectangle (${f3(Math.max(Number(X(a)) + 0.12, Number(X(b))))},0.1);`); }
  if (num(o.max) != null) out.push(`\\filldraw[fill=white,draw=ink,line width=0.9pt] (${X(o.max as number)},0) circle (0.1);`);
  if (num(v) != null) out.push(`\\filldraw[fill=ink,draw=white,line width=1.2pt] (${X(v as number)},0) circle (0.12);`);
  const anc = o.ancoras ?? [min, max];
  anc.forEach((a, k) => {
    const x = anc.length === 1 ? 0 : (k / (anc.length - 1)) * w, an = k === 0 ? "north west" : k === anc.length - 1 ? "north east" : "north";
    out.push(`\\node[anchor=${an},inner sep=0pt,font=\\fnum\\scriptsize,text=ink2] at (${f3(x)},-0.22) {${tx(typeof a === "number" ? fmt(a, Number.isInteger(a) ? 0 : 1) : a)}};`);
  });
  out.push("\\end{tikzpicture}");
  return out.join("\n");
}
/** Rótulos de uma régua de largura w, espalhados como na grade .ancoras das páginas. */
const ancoras = (rs: string[], w: number) => `\\tikz[x=1cm,y=1cm]{\\path (0,0) -- (${f3(w)},0);${rs.map((r, k) => `\\node[anchor=${k === 0 ? "west" : k === rs.length - 1 ? "east" : "center"},inner sep=0pt,font=\\fnum\\scriptsize,text=ink2] at (${f3(rs.length === 1 ? 0 : (k / (rs.length - 1)) * w)},0) {${tx(r)}};`).join(" ")}}`;
type Marca = { v: unknown; o?: string; ref?: boolean };
/** Régua pequena das origens (regua() de public/edlp.html): faixa habitual em zinco claro, um símbolo por origem. */
function regua(min: number, max: number, marcas: Marca[], faixa: [number, number] | null, w = 6): string {
  const X = (x: number) => f3(clamp((x - min) / (max - min), 0, 1) * w);
  const out = [`\\begin{tikzpicture}[x=1cm,y=1cm,baseline=-0.5ex]`, `\\draw[line2,line width=1.4pt,line cap=round] (0,0) -- (${f3(w)},0);`];
  if (faixa) { const a = clamp(faixa[0], min, max), b = clamp(faixa[1], min, max); out.push(`\\fill[ink!12,rounded corners=2.5pt] (${X(a)},-0.1) rectangle (${f3(Math.max(Number(X(a)) + 0.06, Number(X(b))))},0.1);`); }
  for (const m of marcas) {
    if (num(m.v) == null) continue;
    if (m.ref) out.push(`\\draw[ink2,line width=0.9pt] (${X(m.v as number)},-0.13) -- (${X(m.v as number)},0.13);`);
    else out.push(glifo(m.o ?? "pt", Number(X(m.v as number)), 0, 0.09));
  }
  out.push("\\end{tikzpicture}");
  return out.join("\n");
}
/** Barras horizontais com rótulo e valor (hbar / contagens das páginas). */
function barras(linhas: { t: string; v: number | null; cor?: string; txt?: string; obs?: string }[], max?: number): string {
  const ok = linhas.filter((l) => l.t != null);
  if (!ok.length) return "";
  const mx = max ?? (Math.max(...ok.map((l) => l.v ?? 0)) || 1);
  return `\\begin{tabular}{@{}L{4.6cm}@{\\hspace{8pt}}l@{\\hspace{8pt}}r@{}}
${ok.map((l) => `{\\small ${tx(l.t)}}${l.obs ? `\\newline{\\obs{${tx(l.obs)}}}` : ""} & \\tikz[baseline=-0.5ex]{\\fill[sup2] (0,-0.08) rectangle (8,0.08); \\fill[${l.cor ?? "ink"}] (0,-0.08) rectangle (${f3(Math.max(0.03, clamp((l.v ?? 0) / mx, 0, 1) * 8))},0.08);} & ${nm(l.txt ?? fmt(l.v, 1))}\\\\[2pt]`).join("\n")}
\\end{tabular}\\par`;
}
/** Barra empilhada com a legenda (pilha() de public/edlp.html). */
function pilha(partes: { t: string; v: unknown; cor: string }[]): string {
  const tot = partes.reduce((a, p) => a + (num(p.v) ?? 0), 0) || 1, w = 14;
  let x = 0;
  const seg = partes.map((p) => { const d = ((num(p.v) ?? 0) / tot) * w; const s = `\\fill[${p.cor}] (${f3(x)},0) rectangle (${f3(x + d)},0.34);`; x += d; return s; });
  return `\\tikz[x=1cm,y=1cm]{${seg.join(" ")}}\\par\\smallskip
{\\footnotesize ${partes.map((p) => `\\mbox{\\tikz[baseline=-0.6ex]\\fill[${p.cor}] (0,-0.08) rectangle (0.16,0.08);\\,${tx(p.t)} ${nm(pct((num(p.v) ?? 0) / tot))}}`).join("\\hspace{1.2em}")}}\\par`;
}
/** Pontos cheios de 1 a n (pips das páginas). */
const pips = (n: number, de = 3) => `\\tikz[baseline=-0.6ex]{${Array.from({ length: de }, (_, k) => (k < n ? `\\fill[ink,rounded corners=0.8pt] (${f3(k * 0.36)},-0.13) rectangle (${f3(k * 0.36 + 0.26)},0.13);` : `\\draw[ink2,line width=0.5pt,rounded corners=0.8pt] (${f3(k * 0.36)},-0.13) rectangle (${f3(k * 0.36 + 0.26)},0.13);`)).join(" ")}}`;
/** Segmentos cheios até o índice k (seg das páginas), n segmentos, largura w. */
function segs(k: number, n: number, w = 4, so = false): string {
  const g = 0.08, s = (w - g * (n - 1)) / n;
  return `\\tikz[baseline=-0.6ex]{${Array.from({ length: n }, (_, i) => `\\fill[${(so ? i === k : i <= k) ? "ink" : "sup2"},rounded corners=0.8pt] (${f3(i * (s + g))},-0.12) rectangle (${f3(i * (s + g) + s)},0.12);`).join(" ")}}`;
}
/** Seção "O que é" de uma medida: o texto fixo da página, as âncoras e a fonte. */
function explicaAsl(chave: string): string {
  const e = EXPLICA[chave]; if (!e) return "";
  return `\\begin{explica}{${tx(e.t)}}
${tx(e.o)}\\par
${e.a.length ? `\\smallskip{\\small\\begin{tabular}{@{}>{\\fnum}l@{\\hspace{10pt}}L{12cm}@{}}${e.a.map(([x, y]) => `${tx(x)} & ${tx(y)}\\\\`).join("\n")}\\end{tabular}}\\par` : ""}
{\\obs{${tx(e.f)}}}
\\end{explica}`;
}

/* ---------------- ASL: cálculos (os mesmos de public/asl.html) ---------------- */

function derivados(a: J) {
  const temas = L(a.consulta?.temas) as string[];
  const per = L(a.percurso).filter((p) => num(p.de) && num(p.ate));
  const T = num(a.consulta?.vezes_de_fala) || Math.max(1, ...per.map((p) => p.ate));
  const vad: Record<string, J> = Object.fromEntries(L(a.semantica?.afeto_dimensional?.por_tema).map((t) => [t.tema, t]));
  temas.forEach((t) => { if (!vad[t]) vad[t] = { tema: t, valencia: 5, ativacao: 5, dominancia: 5, base: "sem nota para este tema" }; });
  const marcas: J[] = [];
  const add = (tipo: string, lista: unknown, f: (x: J) => J) => L(lista).forEach((x) => { const r = f(x); if (r && num(r.vez)) marcas.push({ tipo, ...r }); });
  add("quebra", a.coerencia_coesao?.quebras_sem_marca, (x) => ({ vez: x.vez, trecho: x.trecho, d: x.coincide_com }));
  add("negacao", a.pragmatica?.negacoes_nao_solicitadas, (x) => ({ vez: x.vez, trecho: x.trecho, d: x.contexto }));
  add("abandono", a.fluencia?.abandonos_sem_reparo, (x) => ({ vez: x.vez, trecho: x.trecho, d: x.tema ? `em ${x.tema}` : "" }));
  add("troca", a.fluencia?.trocas_autocorrigidas, (x) => (typeof x === "string" ? null : { vez: x.vez, trecho: x.trecho, d: "" }));
  add("metafora", a.semantica?.metaforas, (x) => ({ vez: x.vez, trecho: x.trecho, d: `${x.origem} → ${x.destino}${x.recorrente ? " · volta na consulta" : ""}` }));
  add("sonho", a.consistencia?.sonhos, (x) => (typeof x === "string" ? null : { vez: x.vez, trecho: x.trecho, d: "" }));
  L(a.consistencia?.contradicoes).forEach((c) => { if (num(c.vez_1)) marcas.push({ tipo: "contradicao", vez: c.vez_1, trecho: c.afirmacao_1, d: `${c.referente} (1ª afirmação)` }); if (num(c.vez_2)) marcas.push({ tipo: "contradicao", vez: c.vez_2, trecho: c.afirmacao_2, d: `${c.referente} (2ª afirmação)` }); });
  add("tlc", a.coerencia_coesao?.tlc, (x) => ({ vez: x.vez, trecho: x.trecho, d: `${x.fenomeno}, gravidade ${x.gravidade}` }));
  return { temas, per, T, vad, marcas };
}
const raMedia = (ep: unknown) => { const e = L(ep).filter((x) => num(x.ra) != null); return e.length ? e.reduce((s, x) => s + x.ra, 0) / e.length : null; };
const caveRuins = (ex: unknown) => { const r = L(ex).filter((e) => e.tipo === "ruim"); if (r.length < 4) return null; const m = (k: string) => r.reduce((s, e) => s + (e[k] || 0), 0) / r.length; return { n: r.length, i: m("internalidade"), e: m("estabilidade"), g: m("globalidade") }; };

/* ---------------- ASL: desenhos ---------------- */

function graficoPercurso(a: J): string {
  const D = derivados(a);
  const tipos = MARCAS.filter(([t]) => D.marcas.some((m) => m.tipo === t));
  const nT = Math.max(1, D.temas.length), laneH = 0.62, A0 = 4.2, A1 = LARG, passo = (A1 - A0) / D.T;
  const along = (v: number) => A0 + ((v - 1) / D.T) * (A1 - A0);
  const top = nT * laneH, laneY = (i: number) => top - (i + 1) * laneH;
  const out = ["\\begin{tikzpicture}[x=1cm,y=1cm]"];
  D.temas.forEach((t, i) => {
    const y0 = laneY(i), v = D.vad[t] || {};
    out.push(`\\node[anchor=east,font=\\footnotesize,text=ink,inner sep=0pt] at (${f3(A0 - 0.2)},${f3(y0 + 0.2)}) {${tx(t)}};`);
    out.push(`\\draw[line,line width=0.4pt] (${f3(A0)},${f3(y0 + 0.08)}) -- (${f3(A1)},${f3(y0 + 0.08)});`);
    const segsT = D.per.filter((p) => p.tema === t);
    segsT.forEach((p, k) => {
      out.push(`\\fill[${vcor(v.valencia)},rounded corners=1.2pt] (${f3(along(p.de) + 0.015)},${f3(y0 + 0.1)}) rectangle (${f3(Math.max(along(p.de) + 0.05, along(p.ate + 1) - 0.015))},${f3(y0 + 0.32)});`);
      const prox = segsT[k + 1];
      if (prox) {
        const b1 = along(p.ate + 1) - 0.03, b2 = along(prox.de) + 0.03, yb = y0 + 0.32, yt = y0 + laneH - 0.04;
        out.push(`\\draw[ink2,line width=0.55pt] (${f3(b1)},${f3(yb)}) .. controls (${f3(b1)},${f3(yt)}) and (${f3(b2)},${f3(yt)}) .. (${f3(b2)},${f3(yb)});`);
      }
    });
  });
  tipos.forEach(([tipo, nome], j) => {
    const y = -0.35 - j * 0.4;
    out.push(forma(tipo, A0 - 0.2, y, 0.085, "ink2"));
    out.push(`\\node[anchor=east,font=\\scriptsize,text=ink2,inner sep=0pt] at (${f3(A0 - 0.42)},${f3(y)}) {${tx(nome)}};`);
    D.marcas.filter((m) => m.tipo === tipo).forEach((m) => {
      const x = along(m.vez) + passo / 2;
      out.push(`\\draw[ink2,draw opacity=0.35,line width=0.3pt,dash pattern=on 0.6pt off 1pt] (${f3(x)},${f3(y + 0.12)}) -- (${f3(x)},${f3(top)});`);
      out.push(forma(tipo, x, y, 0.085, "ink"));
    });
  });
  const yE = -0.35 - tipos.length * 0.4 - 0.05;
  [1, Math.round(D.T / 4), Math.round(D.T / 2), Math.round((3 * D.T) / 4), D.T].forEach((n, i) => {
    out.push(`\\node[anchor=${i === 0 ? "north west" : i === 4 ? "north east" : "north"},font=\\fnum\\scriptsize,text=ink3,inner sep=0pt] at (${f3(along(n) + passo / 2)},${f3(yE)}) {${n}};`);
  });
  out.push(`\\node[anchor=north east,font=\\scriptsize,text=ink3,inner sep=0pt] at (${f3(A0 - 0.2)},${f3(yE)}) {vez de fala};`);
  out.push("\\end{tikzpicture}");
  return out.join("\n");
}
const legendaValencia = () => `{\\footnotesize ${[["vneg", "desagradável"], ["mid", "neutra"], ["vpos", "agradável"]].map(([c, t]) => `\\mbox{\\tikz[baseline=-0.6ex]\\fill[${c},rounded corners=0.6pt] (0,-0.08) rectangle (0.3,0.08);\\,${t}}`).join("\\hspace{1em}")}}`;

function planoAfeto(a: J, W = 11, H = 8.4): string {
  const ad = a.semantica?.afeto_dimensional || {}, temas = L(ad.por_tema), cons = ad.consulta || {}, D = derivados(a);
  const m = { l: 0.7, r: 0.1, t: 0.2, b: 0.7 };
  const X = (v: number) => m.l + ((v - 1) / 8) * (W - m.l - m.r), Y = (v: number) => m.b + ((v - 1) / 8) * (H - m.t - m.b);
  const out = ["\\begin{tikzpicture}[x=1cm,y=1cm,>={Stealth[length=2.2mm,width=1.8mm]}]"];
  [1, 3, 5, 7, 9].forEach((v) => {
    const c = v === 5 ? "line2" : "line";
    out.push(`\\draw[${c},line width=0.4pt] (${f3(X(v))},${f3(Y(1))}) -- (${f3(X(v))},${f3(Y(9))});`, `\\draw[${c},line width=0.4pt] (${f3(X(1))},${f3(Y(v))}) -- (${f3(X(9))},${f3(Y(v))});`);
    out.push(`\\node[anchor=north,font=\\fnum\\scriptsize,text=ink3] at (${f3(X(v))},${f3(Y(1) - 0.05)}) {${v}};`, `\\node[anchor=east,font=\\fnum\\scriptsize,text=ink3] at (${f3(X(1) - 0.05)},${f3(Y(v))}) {${v}};`);
  });
  out.push(`\\node[anchor=north east,font=\\scriptsize,text=ink2] at (${f3(X(9))},${f3(Y(1) - 0.32)}) {valência: desagradável → agradável};`);
  out.push(`\\node[anchor=south west,font=\\scriptsize,text=ink2,rotate=90] at (${f3(X(1) - 0.45)},${f3(Y(1))}) {ativação →};`);
  ([["desagradável e agitado", 1.2, 8.8, "north west"], ["agradável e agitado", 8.8, 8.8, "north east"], ["desagradável e calmo", 1.2, 1.2, "south west"], ["agradável e calmo", 8.8, 1.2, "south east"]] as [string, number, number, string][])
    .forEach(([t, x, y, an]) => out.push(`\\node[anchor=${an},font=\\scriptsize,text=ink3] at (${f3(X(x))},${f3(Y(y))}) {${t}};`));
  const pos: Record<string, [number, number]> = Object.fromEntries(temas.map((t) => [t.tema, [X(t.valencia), Y(t.ativacao)]]));
  const trans: Record<string, number> = {};
  for (let k = 1; k < D.per.length; k++) { const de = D.per[k - 1].tema, pa = D.per[k].tema; if (de !== pa) trans[`${de}\u0000${pa}`] = (trans[`${de}\u0000${pa}`] || 0) + 1; }
  temas.forEach((t, i) => out.push(`\\coordinate (t${i}) at (${f3(pos[t.tema][0])},${f3(pos[t.tema][1])});`));
  const idx = (t: string) => temas.findIndex((x) => x.tema === t);
  Object.entries(trans).forEach(([c, n]) => {
    const [de, pa] = c.split("\u0000"); const i = idx(de), j = idx(pa); if (i < 0 || j < 0) return;
    out.push(`\\draw[->,ac,draw opacity=0.6,line width=${f3(0.5 + n * 0.55)}pt,shorten <=7pt,shorten >=8pt] (t${i}) to[bend left=18] (t${j});`);
  });
  if (num(cons.valencia) != null) out.push(`\\draw[ink,line width=0.8pt,dash pattern=on 1.5pt off 1.5pt] (${f3(X(cons.valencia))},${f3(Y(cons.ativacao ?? 5))}) circle (0.32);`);
  const caixas: number[][] = [];
  if (num(cons.valencia) != null) caixas.push([X(cons.valencia) - 0.34, Y(cons.ativacao ?? 5) - 0.34, X(cons.valencia) + 0.34, Y(cons.ativacao ?? 5) + 0.34]);
  temas.forEach((t) => { const [x, y] = pos[t.tema], r = 0.1 + (num(t.dominancia) ?? 5) * 0.025; caixas.push([x - r, y - r, x + r, y + r]); });
  temas.forEach((t) => {
    const [x, y] = pos[t.tema], r = 0.1 + (num(t.dominancia) ?? 5) * 0.025;
    out.push(`\\filldraw[fill=${vcor(t.valencia)},draw=white,line width=1pt] (${f3(x)},${f3(y)}) circle (${f3(r)});`);
    const w = String(t.tema).length * 0.15 + 0.1, hh = 0.32;
    const d = r * 0.75 + 0.06;
    const op: [number, number, string][] = [[x + r + 0.1, y, "west"], [x - r - 0.1, y, "east"], [x, y + r + 0.08, "south"], [x, y - r - 0.08, "north"],
      [x + d, y + d, "south west"], [x - d, y + d, "south east"], [x + d, y - d, "north west"], [x - d, y - d, "north east"]];
    const caixa = ([ax, ay, an]: [number, number, string]) => {
      const x0 = /west/.test(an) ? ax : /east/.test(an) ? ax - w : ax - w / 2, y0 = /south/.test(an) ? ay : /north/.test(an) ? ay - hh : ay - hh / 2;
      return [x0, y0, x0 + w, y0 + hh];
    };
    const dentro = op.filter((o) => { const b = caixa(o); return b[0] >= 0 && b[2] <= W && b[1] >= m.b && b[3] <= H; });
    // O lugar que menos cobre os outros pontos e rótulos; sem lugar livre, o rótulo entra mesmo assim (melhor sobreposto que faltando).
    const cobre = (o: [number, number, string]) => { const b = caixa(o); return caixas.reduce((a, k) => a + Math.max(0, Math.min(b[2], k[2]) - Math.max(b[0], k[0])) * Math.max(0, Math.min(b[3], k[3]) - Math.max(b[1], k[1])), 0); };
    const [ax, ay, an] = (dentro.length ? dentro : op).reduce((m2, o) => (cobre(o) < cobre(m2) - 1e-9 ? o : m2));
    caixas.push(caixa([ax, ay, an]));
    out.push(`\\node[anchor=${an},font=\\scriptsize,text=ink,inner sep=1pt] at (${f3(ax)},${f3(ay)}) {${tx(t.tema)}};`);
  });
  out.push("\\end{tikzpicture}");
  return out.join("\n");
}

function anelCruzamento(dominios: string[]): string {
  const R = 1.15, P = (k: number) => { const ang = Math.PI / 2 - (k / DOMS.length) * 2 * Math.PI; return [R * Math.cos(ang), R * Math.sin(ang)]; };
  const ativos = dominios.filter((d) => DOMS.includes(d)).sort((x, y) => DOMS.indexOf(x) - DOMS.indexOf(y));
  const out = ["\\begin{tikzpicture}[x=1cm,y=1cm]"];
  DOMS.forEach((_, k) => { const [x, y] = P(k); out.push(`\\draw[line,line width=0.4pt] (0,0) -- (${f3(x)},${f3(y)});`); });
  if (ativos.length > 1) out.push(`\\filldraw[fill=ac!16,draw=ac,line width=0.9pt,line join=round] ${ativos.map((d) => { const [x, y] = P(DOMS.indexOf(d)); return `(${f3(x)},${f3(y)})`; }).join(" -- ")} -- cycle;`);
  DOMS.forEach((d, k) => {
    const [x, y] = P(k), on = ativos.includes(d);
    out.push(on ? `\\fill[ac] (${f3(x)},${f3(y)}) circle (0.1);` : `\\filldraw[fill=white,draw=line2,line width=0.7pt] (${f3(x)},${f3(y)}) circle (0.07);`);
    const an = Math.abs(x) < 0.1 ? (y > 0 ? "south" : "north") : x > 0 ? "west" : "east";
    out.push(`\\node[anchor=${an},font=\\tiny,text=${on ? "ink" : "ink3"},inner sep=2.5pt] at (${f3(x)},${f3(y)}) {${tx(NOMES[d])}};`);
  });
  out.push("\\end{tikzpicture}");
  return out.join("\n");
}

function doisTempos(lt: J[], T: number): string {
  const W = LARG, yA = 2.6, yB = 0.4, m = 0.2;
  const xA = (o: number) => m + (lt.length === 1 ? (W - 2 * m) / 2 : ((o - 1) / (lt.length - 1)) * (W - 2 * m)), xB = (v: number) => m + ((v - 1) / (T - 1 || 1)) * (W - 2 * m);
  const out = ["\\begin{tikzpicture}[x=1cm,y=1cm]", `\\draw[ink,line width=0.8pt] (${m},${yA}) -- (${f3(W - m)},${yA});`, `\\draw[ink,line width=0.8pt] (${m},${yB}) -- (${f3(W - m)},${yB});`,
    `\\node[anchor=south west,font=\\scriptsize,text=ink2,inner sep=0pt] at (${m},${f3(yA + 0.4)}) {como aconteceu};`, `\\node[anchor=north west,font=\\scriptsize,text=ink2,inner sep=0pt] at (${m},${f3(yB - 0.32)}) {como foi contado (vez de fala)};`];
  lt.forEach((x, i) => {
    const a1 = xA(i + 1);
    if (num(x.vez) != null) { const b1 = xB(x.vez); out.push(`\\draw[ac,draw opacity=0.7,line width=0.8pt] (${f3(a1)},${yA}) .. controls (${f3(a1)},${f3((yA + yB) / 2)}) and (${f3(b1)},${f3((yA + yB) / 2)}) .. (${f3(b1)},${yB});`, `\\fill[ink] (${f3(b1)},${yB}) circle (0.07);`); }
    out.push(`\\fill[ink] (${f3(a1)},${yA}) circle (0.09);`, `\\node[anchor=south,font=\\fnum\\scriptsize,text=ink,inner sep=2pt] at (${f3(a1)},${f3(yA + 0.06)}) {${num(x.ordem) ?? i + 1}};`);
  });
  [1, T].forEach((v, k) => out.push(`\\node[anchor=north ${k ? "east" : "west"},font=\\fnum\\scriptsize,text=ink3,inner sep=0pt] at (${f3(xB(v))},${f3(yB - 0.08)}) {${v}};`));
  out.push("\\end{tikzpicture}");
  return out.join("\n");
}

function rede(R: J, W = LARG, H = 7): string {
  const nos = L(R?.nos), ar = L(R?.arestas); if (!nos.length) return "";
  const cx = W / 2, cy = H / 2, rx = Math.min(W / 2 - 3, 5.2), ry = H / 2 - 0.8;
  const out = ["\\begin{tikzpicture}[x=1cm,y=1cm,>={Stealth[length=2.4mm,width=2mm]}]"];
  const id: Record<string, number> = {};
  nos.forEach((n, i) => {
    const t = Math.PI / 2 - (i / nos.length) * 2 * Math.PI, x = cx + rx * Math.cos(t), y = cy + ry * Math.sin(t); id[n.id] = i;
    out.push(`\\node[circle,minimum size=0.62cm,inner sep=0pt,fill=sup,draw=line2,line width=0.7pt] (r${i}) at (${f3(x)},${f3(y)}) {};`);
    const c = Math.cos(t), an = Math.abs(c) < 0.3 ? (Math.sin(t) > 0 ? "south" : "north") : c > 0 ? "west" : "east";
    out.push(`\\node[anchor=${an},font=\\scriptsize,text=ink,inner sep=0pt,align=${an === "west" ? "left" : an === "east" ? "right" : "center"},text width=${Math.abs(c) < 0.3 ? "3.6cm" : "2.9cm"}] at ($(r${i})+(${f3(Math.abs(c) < 0.3 ? 0 : c > 0 ? 0.42 : -0.42)},${f3(Math.abs(c) < 0.3 ? (Math.sin(t) > 0 ? 0.4 : -0.4) : 0)})$) {${tx(n.descricao)}};`);
  });
  const ESP: Record<string, number> = { fraca: 0.6, moderada: 1.2, forte: 2 }, COR: Record<string, string> = { agrava: "vneg", alivia: "vpos", sustenta: "ink2" };
  ar.forEach((e) => {
    if (id[e.de] == null || id[e.para] == null) return;
    out.push(`\\draw[->,${COR[e.efeito] ?? "ink2"},line width=${f3(ESP[e.forca] ?? 0.9)}pt${e.origem === "lida" ? ",dash pattern=on 3pt off 2.4pt" : ""},shorten <=2pt,shorten >=2pt] (r${id[e.de]}) to[bend left=14] (r${id[e.para]});`);
  });
  out.push("\\end{tikzpicture}");
  return out.join("\n");
}
const legendaRede = () => `{\\footnotesize ${[["vneg", "agrava"], ["vpos", "alivia"], ["ink2", "sustenta"]].map(([c, t]) => `\\mbox{\\tikz[baseline=-0.6ex]\\draw[${c},line width=1.2pt] (0,0) -- (0.45,0);\\,${t}}`).join("\\hspace{1em}")}\\hspace{1em}\\mbox{\\tikz[baseline=-0.6ex]\\draw[ink2,line width=1pt] (0,0) -- (0.45,0);\\,dita}\\hspace{1em}\\mbox{\\tikz[baseline=-0.6ex]\\draw[ink2,line width=1pt,dash pattern=on 3pt off 2.4pt] (0,0) -- (0.45,0);\\,lida}}`;

/* ---------------- ASL: seções ---------------- */

interface Ctx { c: Set<ConteudoWls> }
const tem = (x: Ctx, k: ConteudoWls) => x.c.has(k);

function aslSintese(a: J, x: Ctx): string {
  const S = a.sintese || {}, sem = a.semantica || {}, pr = a.pragmatica || {}, cx = a.complexidade || {};
  const cons = sem.afeto_dimensional?.consulta || {}, fr = pr.funcao_reflexiva || {}, ic = cx.complexidade_integrativa || {}, ra = raMedia(cx.atividade_referencial?.episodios);
  const pot = a.predicao?.potencia_de_agir;
  const out = ["\\subsection{ASL · Síntese}"];
  if (a.consulta?.contexto) out.push(obs(tx(a.consulta.contexto)));
  if (tem(x, "textos")) {
    if (S.perfil) out.push(`{\\ftit\\large ${tx(S.perfil)}}\\par\\medskip`);
    const st: [string, string, string][] = [
      [fmt(cons.valencia), "/9 valência", num(cons.valencia) != null ? ANC.val(cons.valencia) : ""],
      [fmt(cons.ativacao), "/9 ativação", num(cons.ativacao) != null ? ANC.atv(cons.ativacao) : ""],
      [fmt(fr.nota_tipica) + (num(fr.nota_maxima) != null ? ` (máx. ${fr.nota_maxima})` : ""), "função reflexiva", num(fr.nota_tipica) != null ? ANC.fr(fr.nota_tipica) : ""],
      [fmt(ic.nota_tipica), "/7 complexidade integrativa", num(ic.nota_tipica) != null ? ANC.ic(ic.nota_tipica) : ""],
      [fmt(ra, 1), "/10 atividade referencial média", ra == null ? "" : ANC.ra(ra)],
      [pot === "aumenta" ? "↑" : pot === "diminui" ? "↓" : "→", "potência de agir", pot || "—"]];
    out.push(`\\par\\noindent\\begin{tabular}{@{}*{3}{p{5.1cm}}@{}}
${[st.slice(0, 3), st.slice(3)].map((l) => l.map(([v, r, s]) => `{\\fnum\\fontsize{19}{22}\\selectfont ${tx(v)}}\\newline\\rot{${tx(r)}}\\newline{\\obs{${tx(s)}}}`).join(" & ")).join("\\\\[10pt]\n")}
\\end{tabular}\\par`);
    if (L(S.achados).length) out.push(`\\subsubsection*{O que mais chama atenção}\n${itens(S.achados)}`);
  }
  const cz = L(S.cruzamentos).filter((c) => L(c.dominios).length);
  if (cz.length && (tem(x, "textos") || tem(x, "graficos"))) {
    out.push("\\subsubsection*{Onde o mesmo ponto aparece}");
    if (tem(x, "explica")) out.push(explicaAsl("cruzamentos"));
    cz.forEach((c) => {
      const txt = `\\textbf{${tx(c.o_que)}}\\par{\\obs{${L(c.dominios).map((d) => tx(NOMES[d] || d)).join(" · ")}}}\\par ${tem(x, "textos") && c.leitura ? `${tx(c.leitura)}\\par` : ""}`;
      out.push(tem(x, "graficos") ? `\\par\\noindent\\begin{minipage}[t]{5.4cm}\\vspace{0pt}\\centering ${anelCruzamento(L(c.dominios))}\\end{minipage}\\hfill\\begin{minipage}[t]{10cm}\\vspace{4pt}${txt}\\end{minipage}\\par\\medskip` : `${txt}\\smallskip`);
    });
  }
  if (tem(x, "textos") && S.relacoes_entre_dominios) out.push(`\\subsubsection*{Como os domínios se ligam}\n${leitura(S.relacoes_entre_dominios)}`);
  if (tem(x, "textos") && L(S.limites).length) out.push(`\\subsubsection*{Limites do material}\n${itens(S.limites)}`);
  return out.join("\n\n");
}

function aslPercurso(a: J, x: Ctx): string {
  const D = derivados(a);
  const out = ["\\subsection{ASL · O percurso da consulta}"];
  if (!D.per.length) return [...out, obs("Esta ASL não tem o campo percurso (as vezes de fala por tema). Ele vem da transcrição numerada.")].join("\n\n");
  if (tem(x, "explica")) out.push(explicaAsl("percurso"));
  if (tem(x, "graficos")) out.push(`\\par\\noindent ${graficoPercurso(a)}\\par\\smallskip\n${legendaValencia()}\\par`);
  if (tem(x, "textos")) {
    out.push(`\\subsubsection*{Os temas, vez de fala por vez de fala}
{\\small\\begin{longtable}{@{}L{7.6cm} >{\\fnum}r >{\\fnum}r L{4.4cm}@{}}
\\toprule \\rot{Tema} & \\rot{Vezes} & \\rot{Valência} & \\rot{Como soa}\\\\\\midrule\\endhead
${D.per.map((p) => { const v = D.vad[p.tema] || {}; return `${tx(p.tema)} & ${p.de}–${p.ate} & ${fmt(v.valencia)} & ${num(v.valencia) != null ? tx(ANC.val(v.valencia)) : "—"}\\\\`; }).join("\n")}
\\bottomrule\\end{longtable}}`);
    const r = L(a.coerencia_coesao?.retornos_de_tema);
    if (r.length) out.push(`\\subsubsection*{O que muda quando um tema volta}
\\begin{description}[leftmargin=0pt,style=nextline,font=\\normalfont\\bfseries]
${r.map((y) => `\\item[{${tx(y.tema)} {\\normalfont\\obs{${y.vezes} ${y.vezes === 1 ? "volta" : "voltas"}}}}] ${tx(y.o_que_muda)}`).join("\n")}
\\end{description}`);
  }
  if (tem(x, "trechos") && D.marcas.length) {
    const ms = D.marcas.slice().sort((p, q) => p.vez - q.vez);
    out.push(`\\subsubsection*{As marcas, com o que foi dito}
{\\small\\begin{longtable}{@{}>{\\fnum}r L{3.4cm} L{11cm}@{}}
\\toprule \\rot{Vez} & \\rot{Marca} & \\rot{Trecho}\\\\\\midrule\\endhead
${ms.map((m) => `${m.vez} & ${formaInline(m.tipo)}\\,${tx((MARCAS.find((k) => k[0] === m.tipo) || [])[1])} & \\textit{${aspas(m.trecho)}}${m.d ? `\\newline{\\obs{${tx(m.d)}}}` : ""}\\\\`).join("\n")}
\\bottomrule\\end{longtable}}`);
  }
  return out.join("\n\n");
}

function aslAfeto(a: J, x: Ctx): string {
  const sem = a.semantica || {}, ad = sem.afeto_dimensional || {}, temas = L(ad.por_tema), cons = ad.consulta || {};
  const out = ["\\subsection{ASL · O afeto na fala}"];
  if (tem(x, "explica")) out.push(explicaAsl("vad"));
  if (tem(x, "graficos") && temas.length) out.push(`{\\obs{Cada tema no plano do afeto. O tamanho do ponto é a dominância (quanto controle a fala mostra); as setas são as passagens de um tema a outro, na ordem da consulta; o anel tracejado é a consulta inteira.}}\\par\\smallskip
\\begin{center}${planoAfeto(a)}\\end{center}
${legendaValencia()}\\par`);
  if (tem(x, "textos")) {
    out.push(`\\subsubsection*{A consulta inteira}
${grandes([[fmt(cons.valencia), `valência · ${num(cons.valencia) != null ? ANC.val(cons.valencia) : "—"}`], [fmt(cons.ativacao), `ativação · ${num(cons.ativacao) != null ? ANC.atv(cons.ativacao) : "—"}`], [fmt(cons.dominancia), `dominância · ${num(cons.dominancia) != null ? ANC.dom(cons.dominancia) : "—"}`]])}
${leitura(cons.base)}${tem(x, "trechos") ? trechos(cons.trechos) : ""}`);
    if (temas.length) out.push(`\\subsubsection*{Por tema}
{\\small\\begin{longtable}{@{}L{3.6cm} >{\\fnum}c >{\\fnum}c >{\\fnum}c L{8.6cm}@{}}
\\toprule \\rot{Tema} & \\rot{Val.} & \\rot{Ativ.} & \\rot{Dom.} & \\rot{Por quê}\\\\\\midrule\\endhead
${temas.map((t) => `${tx(t.tema)} & ${fmt(t.valencia)} & ${fmt(t.ativacao)} & ${fmt(t.dominancia)} & ${tx(t.base ?? "")}${tem(x, "trechos") && L(t.trechos).length ? `\\newline\\textit{${L(t.trechos).map((q) => `${aspas(q)}`).join(" ")}}` : ""}\\\\`).join("\n")}
\\bottomrule\\end{longtable}}`);
  }
  const ap = L(sem.afetos_primarios), AF = ["alegria", "tristeza", "desejo"], CA = ["externa", "o próprio paciente", "nenhuma"], CAr: Record<string, string> = { externa: "causa fora", "o próprio paciente": "causa na pessoa", nenhuma: "sem causa" };
  if (ap.length && (tem(x, "textos") || tem(x, "graficos"))) {
    out.push(`\\subsubsection*{Afetos primários}
${tem(x, "explica") ? explicaAsl("spinoza") : ""}
{\\obs{Alegria, tristeza e desejo, com a causa que a fala dá.}}\\par\\smallskip
{\\small\\begin{tabular}{@{}l*{3}{>{\\centering\\arraybackslash}p{3cm}}@{}}
 & ${CA.map((c) => `\\rot{${tx(CAr[c])}}`).join(" & ")}\\\\[3pt]
${AF.map((af) => `{\\fsub ${af}} & ${CA.map((c) => { const n = ap.filter((y) => y.afeto === af && y.causa === c).length; return n ? `\\cellcolor{ac!${Math.min(40, 8 + n * 8)}}${nm(String(n))}` : "\\cellcolor{sup}"; }).join(" & ")}\\\\[2pt]`).join("\n")}
\\end{tabular}}\\par`);
    if (tem(x, "trechos")) out.push(`\\begin{trechos}\n${ap.map((y) => `\\item ${aspas(y.trecho)} {\\upshape\\obs{${tx(y.afeto)}, ${tx(CAr[y.causa] ?? y.causa)}}}`).join("\n")}\n\\end{trechos}`);
  }
  const afd = L(a.predicao?.afetos_derivados);
  if (afd.length && tem(x, "textos")) out.push(`\\subsubsection*{Afetos derivados}
\\begin{description}[leftmargin=0pt,style=nextline,font=\\normalfont\\fsub]
${afd.map((y) => `\\item[{${tx(y.afeto)} {\\rot{${y.potencia === "aumenta" ? "↑ aumenta a potência" : y.potencia === "diminui" ? "↓ diminui a potência" : ""}}}}] ${tx(y.base)}`).join("\n")}
\\end{description}`);
  return out.join("\n\n");
}

/** Bloco de uma medida (função reflexiva, complexidade integrativa): título, valor, régua, base e trechos. */
function medida(titulo: string, valor: string, sig: string, esc: string, base: unknown, tr: unknown, x: Ctx, chave: string): string {
  return `\\paragraph{${tx(titulo)}}
${tem(x, "explica") ? explicaAsl(chave) : ""}
${tem(x, "textos") ? grandes([[valor, sig]]) : ""}
${tem(x, "graficos") ? `\\par\\noindent ${esc}\\par\\medskip` : ""}
${tem(x, "textos") && base ? leitura(base) : ""}
${tem(x, "trechos") ? trechos(tr) : ""}`;
}

function contagens(lista: unknown, x: Ctx): string {
  const v = L(lista).filter((c) => num(c.n) != null); if (!v.length) return "";
  if (tem(x, "graficos")) return `\\paragraph{O que foi contado}\n${barras(v.map((c) => ({ t: c.o_que, v: c.n, txt: String(c.n), obs: c.onde })))}`;
  if (!tem(x, "textos")) return "";
  return `\\paragraph{O que foi contado}\n\\begin{itemize}\n${v.map((c) => `\\item ${tx(c.o_que)}: ${nm(String(c.n))}${c.onde ? ` {\\obs{(${tx(c.onde)})}}` : ""}`).join("\n")}\n\\end{itemize}`;
}

const DOM_TEX: Record<string, (a: J, D: J, x: Ctx) => string> = {
  morfossintaxe: (_a, D, x) => contagens(D.contagens, x),
  semantica: (a, D, x) => {
    const ee = D.estilo_explicativo || {}, ex = L(ee.explicacoes), cr = caveRuins(ex), out: string[] = [];
    if (ex.length) {
      out.push(`\\paragraph{Como explica o que acontece}${tem(x, "explica") ? explicaAsl("cave") : ""}`);
      if (tem(x, "graficos") || tem(x, "textos")) out.push(`{\\small\\begin{longtable}{@{}L{5.4cm} ${tem(x, "graficos") ? "c c c" : ">{\\fnum}c >{\\fnum}c >{\\fnum}c"}@{}}
\\toprule \\rot{Acontecimento} & \\rot{É da pessoa?} & \\rot{Vai durar?} & \\rot{Vale para tudo?}\\\\\\midrule\\endhead
${ex.map((e) => `${tx(e.acontecimento)} {\\obs{(${tx(e.tipo)})}}${tem(x, "trechos") && e.trecho ? `\\newline\\textit{${aspas(e.trecho)}}` : ""} & ${["internalidade", "estabilidade", "globalidade"].map((k) => (tem(x, "graficos") ? escala(e[k], 1, 7, { w: 3, ancoras: [1, 7] }) : fmt(e[k]))).join(" & ")}\\\\[4pt]`).join("\n")}
\\bottomrule\\end{longtable}}`);
      if (tem(x, "textos")) out.push(cr ? leitura(`Média dos ${cr.n} acontecimentos ruins: da pessoa ${fmt(cr.i, 1)}, dura ${fmt(cr.e, 1)}, para tudo ${fmt(cr.g, 1)} (de 1 a 7). ${cr.i >= 5 && cr.e >= 5 && cr.g >= 5 ? "É o padrão interno, estável e global." : ""}`) : obs("Menos de quatro acontecimentos ruins explicados: o estilo não é calculado."), ee.sintese ? leitura(ee.sintese) : "");
    }
    const mt = L(D.metaforas);
    if (mt.length && (tem(x, "textos") || tem(x, "trechos"))) out.push(`\\paragraph{Metáforas: de onde vem a imagem e para onde ela vai}
\\begin{itemize}
${mt.map((m) => `\\item ${tx(m.origem)} → ${tx(m.destino)}${m.recorrente ? " {\\obs{· volta na consulta}}" : ""}${tem(x, "trechos") && m.trecho ? `\\newline\\textit{${aspas(m.trecho)}}${num(m.vez) != null ? ` {\\obs{vez ${m.vez}}}` : ""}` : ""}`).join("\n")}
\\end{itemize}`);
    out.push(contagens(D.contagens, x));
    void a;
    return out.join("\n\n");
  },
  pragmatica: (_a, D, x) => {
    const at = L(D.atos_de_fala), F = ["predominante", "frequente", "ocasional", "raro"], fr = D.funcao_reflexiva, us = L(D.usos_proprios), ng = L(D.negacoes_nao_solicitadas), out: string[] = [];
    if (at.length && tem(x, "textos")) out.push(`\\paragraph{O que a fala faz}${tem(x, "explica") ? explicaAsl("atos") : ""}
\\begin{tabular}{@{}L{3cm} L{12.6cm}@{}}
${F.map((f) => `\\rot{${f}} & ${at.filter((y) => y.frequencia === f).map((y) => tx(y.tipo)).join(", ") || "—"}\\\\[2pt]`).join("\n")}
\\end{tabular}\\par ${tem(x, "trechos") ? trechos(at.flatMap((y) => L(y.trechos))) : ""}`);
    if (fr) out.push(medida("Função reflexiva", fmt(fr.nota_tipica) + (num(fr.nota_maxima) != null ? ` · máx. ${fr.nota_maxima}` : ""), num(fr.nota_tipica) != null ? ANC.fr(fr.nota_tipica) : "", escala(fr.nota_tipica, -1, 9, { max: fr.nota_maxima, ancoras: [-1, 1, 3, 5, 7, 9] }), fr.base, fr.trechos, x, "fr"));
    if (us.length && tem(x, "textos")) out.push(`\\paragraph{Palavras com sentido próprio}{\\obs{O que a palavra quer dizer no uso da pessoa, e não no dicionário.}}\\par
\\begin{description}[leftmargin=0pt,font=\\normalfont\\itshape]
${us.map((u) => `\\item[{${aspas(u.palavra)}}] ${tx(u.sentido_no_uso_do_paciente)}`).join("\n")}
\\end{description}`);
    if (ng.length && (tem(x, "trechos") || tem(x, "textos"))) out.push(`\\paragraph{Negações que ninguém pediu}{\\obs{Quando a pessoa nega algo que não foi perguntado, o conteúdo negado costuma estar perto (Freud, 1925).}}\\par
\\begin{itemize}
${ng.map((n) => `\\item ${tem(x, "trechos") ? `\\textit{${aspas(n.trecho)}} ` : ""}{\\obs{${num(n.vez) != null ? `vez ${n.vez} · ` : ""}${tx(n.contexto)}}}`).join("\n")}
\\end{itemize}`);
    out.push(contagens(D.contagens, x));
    return out.join("\n\n");
  },
  coerencia_coesao: (a, D, x) => {
    const tl = L(D.tlc), qb = L(D.quebras_sem_marca), r = L(D.retornos_de_tema), out: string[] = [];
    if (r.length && tem(x, "textos")) out.push(`\\paragraph{O que muda quando um tema volta}
\\begin{itemize}
${r.map((y) => `\\item \\textbf{${tx(y.tema)}} {\\obs{(${y.vezes} ${y.vezes === 1 ? "volta" : "voltas"})}}: ${tx(y.o_que_muda)}`).join("\n")}
\\end{itemize}`);
    if (qb.length && (tem(x, "trechos") || tem(x, "textos"))) out.push(`\\paragraph{Trocas de tema sem aviso}
\\begin{itemize}
${qb.map((y) => `\\item ${tem(x, "trechos") ? `\\textit{${aspas(y.trecho)}} ` : ""}{\\obs{${num(y.vez) != null ? `vez ${y.vez} · ` : ""}${tx(y.coincide_com)}}}`).join("\n")}
\\end{itemize}`);
    out.push(`\\paragraph{Fenômenos da TLC}${tem(x, "explica") ? explicaAsl("tlc") : ""}
${tl.length ? `\\begin{itemize}
${tl.map((t) => { const mx = num(t.maximo) || 4; return `\\item \\textbf{${tx(t.fenomeno)}} ${tem(x, "graficos") ? pips(t.gravidade, mx) : ""} {\\obs{gravidade ${t.gravidade} de ${mx} (${["ausente", "leve", "moderada", "grave", "extrema"][t.gravidade] ?? "—"})}}${tem(x, "trechos") && t.trecho ? `\\newline\\textit{${aspas(t.trecho)}}` : ""}`; }).join("\n")}
\\end{itemize}` : obs("Nenhum fenômeno da TLC.")}`);
    void a;
    return out.join("\n\n");
  },
  complexidade: (_a, D, x) => {
    const ic = D.complexidade_integrativa, ar = D.atividade_referencial || {}, ep = L(ar.episodios), ra = raMedia(ep), out: string[] = [];
    if (ic) out.push(medida("Complexidade integrativa", fmt(ic.nota_tipica), (num(ic.nota_tipica) != null ? ANC.ic(ic.nota_tipica) : "") + (num(ic.minima) != null ? ` · vai de ${ic.minima} a ${ic.maxima}` : ""), escala(ic.nota_tipica, 1, 7, { faixa: num(ic.minima) != null ? [ic.minima, ic.maxima] : null, ancoras: [1, 2, 3, 4, 5, 6, 7] }), ic.base, ic.trechos, x, "ic"));
    if (ep.length) {
      out.push(`\\paragraph{Atividade referencial por episódio}${tem(x, "explica") ? explicaAsl("ra") : ""}${tem(x, "textos") ? obs(`Média ${fmt(ra, 1)} (${ra == null ? "—" : ANC.ra(ra)}). Cada episódio com as quatro escalas, de 0 a 10.`) : ""}`);
      const esc = ["concretude", "especificidade", "clareza", "imagem"];
      ep.slice().sort((p, q) => q.ra - p.ra).forEach((e) => {
        out.push(`\\par\\noindent{\\fsub ${tx(e.episodio)}}\\hfill ${nm(fmt(e.ra, 1))} {\\obs{${tx(ANC.ra(e.ra))}}}\\par`);
        if (tem(x, "graficos")) out.push(barras(esc.map((k) => ({ t: k, v: num(e[k]), txt: fmt(e[k]) })), 10));
        else if (tem(x, "textos")) out.push(obs(esc.map((k) => `${k} ${fmt(e[k])}`).join(" · ")));
      });
      if (tem(x, "textos") && ar.base) out.push(leitura(ar.base));
    }
    return out.join("\n\n");
  },
  fluencia: (_a, D, x) => {
    const fq = D.frequencia_disfluencias || {}, NIV = ["rara", "ocasional", "frequente"], ab = L(D.abandonos_sem_reparo), tr = L(D.trocas_autocorrigidas), er = L(D.possiveis_erros_transcricao), out: string[] = [];
    out.push(`\\paragraph{Quanto a fala tropeça}${tem(x, "explica") ? explicaAsl("fluencia") : ""}
\\begin{tabular}{@{}L{5.6cm} l@{}}
${[["disfluências comuns", fq.comuns], ["disfluências gagas", fq.gagas]].map(([t, v]) => `${t}: \\textbf{${tx(v ?? "—")}} & ${tem(x, "graficos") ? segs(NIV.indexOf(v), 3, 4.5) : ""}\\\\[3pt]`).join("\n")}
\\end{tabular}\\par`);
    out.push(contagens(D.contagens, x));
    if ((ab.length || tr.length) && tem(x, "trechos")) out.push(`\\paragraph{Frases que ficaram pela metade}
\\begin{itemize}
${ab.map((y) => `\\item \\textit{“${tx(semAspas(y.trecho))}…”} {\\obs{${num(y.vez) != null ? `vez ${y.vez} · ` : ""}${tx(y.tema ?? "")}}}`).join("\n")}
${tr.map((y) => `\\item \\textit{${aspas(typeof y === "string" ? y : y.trecho)}} {\\obs{troca de palavra corrigida}}`).join("\n")}
\\end{itemize}`);
    if (er.length && tem(x, "textos")) out.push(`\\paragraph{Prováveis erros da transcrição}{\\obs{Não entram na leitura da fala.}}\\par
\\begin{itemize}
${er.map((y) => `\\item ${tem(x, "trechos") ? `\\textit{${aspas(y.trecho)}} ` : ""}{\\obs{${tx(y.motivo)}}}`).join("\n")}
\\end{itemize}`);
    return out.join("\n\n");
  },
  consistencia: (a, D, x) => {
    const lt = L(D.linha_do_tempo).slice().sort((p, q) => p.ordem - q.ordem), T = derivados(a).T, out: string[] = [];
    if (lt.length) {
      out.push(`\\paragraph{A história em dois tempos}${tem(x, "explica") ? explicaAsl("consistencia") : ""}`);
      if (tem(x, "graficos") && lt.some((f) => num(f.vez) != null)) out.push(`\\par\\noindent ${doisTempos(lt, T)}\\par\\smallskip`);
      if (tem(x, "textos")) out.push(`\\begin{enumerate}[leftmargin=1.6em,label=\\nm{\\arabic*.}]
${lt.map((f) => `\\item ${tx(f.fato)}${f.marcador ? ` {\\obs{· ${tx(f.marcador)}}}` : ""}${num(f.vez) != null ? ` {\\obs{· contado na vez ${f.vez}}}` : ""}`).join("\n")}
\\end{enumerate}`);
    }
    const ct = L(D.contradicoes), an = L(D.antecipacoes), ns = L(D.narrativas_sem_resolucao), so = L(D.sonhos);
    const REL: Record<string, string> = { sustenta: "o relato sustenta", desmente: "o relato desmente", "em parte": "em parte", "sem relato": "sem relato" };
    if (ct.length && (tem(x, "textos") || tem(x, "trechos"))) out.push(`\\paragraph{Contradição}
${ct.map((c) => `\\rot{${tx(c.referente)}}\\par ${tem(x, "trechos") ? `\\begin{trechos}\\item ${aspas(c.afirmacao_1)} {\\upshape\\obs{${num(c.vez_1) != null ? `vez ${c.vez_1}` : ""}}}\\item ${aspas(c.afirmacao_2)} {\\upshape\\obs{${num(c.vez_2) != null ? `vez ${c.vez_2}` : ""}}}\\end{trechos}` : ""}`).join("\n")}`);
    if (an.length && tem(x, "trechos")) out.push(`\\paragraph{O que a pessoa antecipa e o que o relato mostra}
\\begin{itemize}
${an.map((y) => `\\item \\textit{${aspas(y.trecho)}} {\\rot{${tx(REL[y.relato] ?? y.relato)}}}`).join("\n")}
\\end{itemize}`);
    if ((ns.length || so.length) && tem(x, "textos")) out.push(`\\paragraph{O que ficou sem desfecho}
${itens(ns)}${so.length && tem(x, "trechos") ? `\\par\\textbf{Sonhos}\\par ${trechos(so.map((y) => (typeof y === "string" ? y : y.trecho)))}` : ""}`);
    return out.join("\n\n");
  },
  predicao: (_a, D, x) => {
    const dir = typeof D.direcao === "object" && D.direcao ? D.direcao : {}, pot = D.potencia_de_agir, hip = L(D.hipoteses), afd = L(D.afetos_derivados), out: string[] = [];
    if (!tem(x, "textos")) return tem(x, "explica") ? explicaAsl("spinoza") : "";
    out.push(`\\paragraph{Potência de agir nesta consulta}${grandes([[pot === "aumenta" ? "↑" : pot === "diminui" ? "↓" : "→", pot || "—"]])}
\\noindent\\begin{tabular}{@{}*{3}{p{5.1cm}}@{}}
\\rot{O que favorece a mudança} & \\rot{O que dificulta} & \\rot{O que acompanhar}\\\\[2pt]
${[dir.favorece, dir.dificulta, dir.acompanhar].map((it) => (L(it).length ? `\\begin{minipage}[t]{\\linewidth}\\raggedright\\small ${L(it).map((y) => `· ${tx(y)}`).join("\\par ")}\\end{minipage}` : "—")).join(" & ")}\\\\
\\end{tabular}\\par`);
    if (afd.length) out.push(`\\paragraph{Afetos derivados}${tem(x, "explica") ? explicaAsl("spinoza") : ""}
\\begin{itemize}
${afd.map((y) => `\\item \\textbf{${y.potencia === "aumenta" ? "↑ " : y.potencia === "diminui" ? "↓ " : ""}${tx(y.afeto)}} ${tx(y.base)}`).join("\n")}
\\end{itemize}`);
    if (hip.length) out.push(`\\paragraph{Hipóteses sobre o que ainda não foi dito}{\\obs{Só quando mais de um marcador aponta para o mesmo conteúdo, e sempre como hipótese.}}\\par
\\begin{itemize}
${hip.map((y) => `\\item ${tx(y.hipotese)}${L(y.marcadores).length ? `\\newline{\\obs{${L(y.marcadores).map(tx).join(" · ")}}}` : ""}`).join("\n")}
\\end{itemize}`);
    return out.join("\n\n");
  },
};

function aslDominios(a: J, x: Ctx): string {
  const out = ["\\subsection{ASL · Os oito domínios}"];
  DOMS.forEach((d, k) => {
    const D = a[d] || {};
    out.push(`\\subsubsection{${k + 1}. ${tx(NOMES[d])}}\n{\\obs{Olha ${tx(OLHA[d])}.}}\\par\\smallskip`);
    const lei = d === "predicao" ? (D.direcao && D.direcao.leitura) || (typeof D.direcao === "string" ? D.direcao : "") : D.leitura;
    if (tem(x, "textos") && lei) out.push(`\\rot{O que a fala mostra}\\par ${tx(lei)}\\par`);
    if (tem(x, "trechos") && L(D.evidencias).length) out.push(`\\rot{Por quê: o que foi dito}\\par ${trechos(D.evidencias)}`);
    if (tem(x, "textos") && D.referencia) out.push(`\\rot{Comparado ao esperado}\\par{\\obs{${tx(D.referencia)}}}\\par`);
    out.push((DOM_TEX[d] || (() => ""))(a, D, x));
  });
  return out.join("\n\n");
}

function visualRef(k: string, R: J, x: Ctx): string {
  if (k === "rede") return R && L(R.nos).length ? `\\begin{center}${rede(R)}\\end{center}\n${legendaRede()}\\par` : obs("Sem rede nesta consulta.");
  const lin = (nome: string, dir: string) => `${tx(nome)} & ${dir}\\\\[3pt]`;
  let linhas: string[] = [];
  if (k === "rdoc") linhas = RDOC6.map((d) => { const it = L(R).filter((y) => igual(y.dominio, d)); return lin(d, it.length ? `${pips(Math.max(...it.map((y) => y.intensidade)))} {\\obs{${it.map((y) => tx(y.construto)).join(", ")}}}` : "{\\obs{\\textit{não tocado}}}"); });
  if (k === "hitop") linhas = HITOP.map((d) => { const it = L(R).find((y) => igual(y.espectro, d)); return lin(d, it ? `${pips(it.intensidade)} {\\obs{${tx(ANC.int(it.intensidade))}}}` : "{\\obs{\\textit{não tocado}}}"); });
  if (k === "big_five") linhas = BIG5.map((d) => { const it = L(R).find((y) => igual(y.traco, d)); const i = it ? ["baixa", "média", "alta"].indexOf(it.direcao) : -1; return lin(d, it ? `${segs(i, 3, 4.5, true)} {\\obs{${tx(it.direcao)}}}` : "{\\obs{\\textit{sem base na fala}}}"); });
  if (k === "perma") linhas = PERMA5.map((d) => { const it = L(R).find((y) => igual(y.pilar, d)); return lin(d, it ? `\\tikz[baseline=-0.6ex]{\\fill[sup2] (0,-0.09) rectangle (6,0.09); \\fill[ink] (0,-0.09) rectangle (${f3(clamp(it.nota / 10, 0, 1) * 6)},0.09); \\draw[ink3,line width=0.6pt,dash pattern=on 1.5pt off 1.2pt] (4.2,-0.17) -- (4.2,0.17);} ${nm(String(it.nota))}` : "{\\obs{\\textit{sem base}}}"); });
  if (k === "whodas") linhas = WHO6.map((d) => { const it = L(R).find((y) => igual(y.dominio, d)); return lin(d, it ? `${segs(it.dificuldade - 1, 5, 4.5)} {\\obs{${it.dificuldade} · ${tx(ANC.wh(it.dificuldade))}}}` : "{\\obs{\\textit{sem base}}}"); });
  void x;
  return `\\begin{tabular}{@{}L{5.6cm} l@{}}\n${linhas.join("\n")}\n\\end{tabular}\\par ${k === "perma" ? obs("A linha tracejada marca 7, perto da média de adultos no PERMA-Profiler.") : ""}`;
}

function aslReferenciais(a: J, x: Ctx): string {
  const RF = a.sintese?.referenciais || {};
  const out = ["\\subsection{ASL · Referenciais}", obs("Cada referencial olha a pessoa por um ângulo: o que ele é, o resultado desta consulta, o que significa e por quê.")];
  REFS.forEach(([k, nome, sub]) => {
    const R = RF[k], e = EXPLICA[k];
    out.push(`\\subsubsection{${tx(nome)}}\n{\\obs{${tx(sub)}}}\\par\\smallskip`);
    if (tem(x, "explica") && e) out.push(`\\begin{explica}{O que é}
${tx(e.o)}\\par
${e.a.length ? `\\smallskip{\\small\\begin{tabular}{@{}>{\\fnum}l@{\\hspace{10pt}}L{12cm}@{}}${e.a.map(([p, q]) => `${tx(p)} & ${tx(q)}\\\\`).join("\n")}\\end{tabular}}\\par` : ""}
{\\obs{${tx(e.f)}}}
\\end{explica}`);
    if (tem(x, "graficos")) out.push(`\\rot{Nesta consulta}\\par\\smallskip\n${visualRef(k, R, x)}`);
    if (k === "rede") {
      if (tem(x, "textos") && R?.o_que_significa) out.push(`\\rot{O que significa}\\par ${tx(R.o_que_significa)}\\par`);
      const nos = L(R?.nos), nm2 = (id: string) => (nos.find((n) => n.id === id) || {}).descricao;
      if (tem(x, "textos") && L(R?.arestas).length) out.push(`\\begin{itemize}
${L(R.arestas).map((e) => `\\item \\textbf{${tx(nm2(e.de))}} ${tx(e.efeito)} \\textbf{${tx(nm2(e.para))}} {\\obs{força ${tx(e.forca)} · ${tx(e.origem)}}}${tem(x, "trechos") && e.trecho ? `\\newline\\textit{${aspas(e.trecho)}}` : ""}`).join("\n")}
\\end{itemize}`);
      return;
    }
    const valor = (y: J) => (k === "rdoc" || k === "hitop" ? `${y.intensidade} · ${ANC.int(y.intensidade)}` : k === "big_five" ? y.direcao : k === "perma" ? `${y.nota} de 10 · ${ANC.perma(y.nota)}` : k === "whodas" ? `${y.dificuldade} · ${ANC.wh(y.dificuldade)}` : "");
    const nomeItem = (y: J) => y.dominio || y.espectro || y.traco || y.pilar || "";
    const its = L(R);
    if ((tem(x, "textos") || tem(x, "trechos")) && its.length) out.push(`\\rot{Item por item}\\par
${its.map((y) => `\\par\\noindent{\\fsub ${tx(nomeItem(y))}${y.construto ? ` · ${tx(y.construto)}` : ""}}\\hfill\\rot{${tx(valor(y))}}\\par
${tem(x, "textos") && y.o_que_significa ? `${tx(y.o_que_significa)}\\par` : ""}${tem(x, "textos") && y.base ? `{\\obs{Por quê: ${tx(y.base)}}}\\par` : ""}${tem(x, "trechos") ? trechos(y.trechos) : ""}`).join("\n\\smallskip\n")}`);
    else if (!its.length) out.push(obs("Sem itens deste referencial nesta consulta."));
  });
  return out.join("\n\n");
}

/* ---------------- EDLP ---------------- */

const I = (e: J) => e.calculado?.indicadores || {};
const DA = (e: J) => e.da_asl || {};
const P = (e: J) => e.pontuado || {};
const get = (o: J, caminho: string) => caminho.split(".").reduce((a: J, k) => (a == null ? null : a[k]), o);
const sit = (e: J, campo: string) => e.serie?.por_indicador?.[campo] || null;
const faixaDe = (st: J): [number, number] | null => (st && num(st.dp) != null ? [st.media - 2 * st.dp, st.media + 2 * st.dp] : null);
const afAsl = (e: J) => DA(e).AF1?.consulta || {};
const temaDa = (e: J, v: number) => (L(DA(e).percurso).find((p) => v >= p.de && v <= p.ate) || {}).tema || null;
const valTema = (e: J, t: string) => (L(DA(e).AF1?.por_tema).find((y) => y.tema === t) || {}).valencia;
const vezTotal = (e: J) => num(e.consulta?.vezes_de_fala) || Math.max(1, ...L(DA(e).percurso).map((p) => p.ate || 0));
function selo(st: J, rotulo?: string): string {
  if (!st) return "";
  const txt = st.situacao === "acima" ? `↑ ${rotulo ? `${rotulo} ` : ""}acima do habitual` : st.situacao === "abaixo" ? `↓ ${rotulo ? `${rotulo} ` : ""}abaixo do habitual` : `= ${rotulo ? `${rotulo} ` : ""}dentro do habitual`;
  const fora = st.situacao && st.situacao !== "dentro";
  return `\\rot{\\color{${fora ? "ac" : "ink2"}}${tx(txt)}} {\\obs{(média ${fmt(st.media, 2)} · desvio ${fmt(st.dp, 2)})}}`;
}
const TONS = ["ink", "ink!62", "ink!38", "ink!18"];

/** O texto fixo de um indicador (IND de public/edlp.html). */
function explicaInd(id: string): string {
  const i = IND[id]; if (!i) return "";
  return `\\begin{explica}{O que é}
${tx(i.e)}\\par\\smallskip
{\\small\\begin{tabular}{@{}l@{\\hspace{10pt}}L{12.6cm}@{}}\\rot{Como se calcula} & ${tx(i.c)}\\\\[2pt]\\rot{Escala} & ${tx(i.x)}\\\\\\end{tabular}}\\par
{\\obs{${tx(i.r)}}}
\\end{explica}`;
}

function planoAf1(e: J): string {
  const a = afAsl(e), w = I(e).AF2 || {}, W = 8, H = 4.6, m = { l: 0.5, r: 0.1, t: 0.1, b: 0.5 };
  const X = (v: number) => m.l + ((v - 1) / 8) * (W - m.l - m.r), Y = (v: number) => m.b + ((v - 1) / 8) * (H - m.t - m.b);
  const out = ["\\begin{tikzpicture}[x=1cm,y=1cm]", `\\fill[sup,rounded corners=4pt] (${m.l},${m.b}) rectangle (${f3(W - m.r)},${f3(H - m.t)});`,
    `\\draw[line2,line width=0.4pt] (${f3(X(5))},${m.b}) -- (${f3(X(5))},${f3(H - m.t)}); \\draw[line2,line width=0.4pt] (${m.l},${f3(Y(5))}) -- (${f3(W - m.r)},${f3(Y(5))});`,
    `\\node[anchor=north west,font=\\scriptsize,text=ink2,inner sep=0pt] at (${m.l},${f3(m.b - 0.1)}) {desagradável};`, `\\node[anchor=north east,font=\\scriptsize,text=ink2,inner sep=0pt] at (${f3(W - m.r)},${f3(m.b - 0.1)}) {agradável};`,
    `\\node[anchor=north west,font=\\scriptsize,text=ink2] at (${m.l},${f3(H - m.t)}) {agitado};`];
  L(DA(e).AF1?.por_tema).forEach((t) => out.push(`\\filldraw[fill=${vcor(t.valencia)},draw=white,line width=0.8pt] (${f3(X(t.valencia))},${f3(Y(t.ativacao))}) circle (0.12);`, `\\node[anchor=west,font=\\tiny,text=ink2] at (${f3(X(t.valencia) + 0.12)},${f3(Y(t.ativacao))}) {${tx(t.tema)}};`));
  if (num(w.valencia) != null && num(a.valencia) != null) out.push(`\\draw[ink3,line width=0.5pt,dash pattern=on 1.5pt off 2pt] (${f3(X(a.valencia))},${f3(Y(a.ativacao))}) -- (${f3(X(w.valencia))},${f3(Y(w.ativacao))});`);
  if (num(w.valencia) != null) out.push(glifo("calc", X(w.valencia), Y(w.ativacao), 0.13));
  if (num(a.valencia) != null) out.push(glifo("asl", X(a.valencia), Y(a.ativacao), 0.14));
  out.push("\\end{tikzpicture}");
  return out.join("\n");
}
function curvaLsc(z: number): string {
  const W = 8, H = 1.5, X = (v: number) => ((v + 3) / 6) * W, pts: string[] = [];
  for (let v = -3; v <= 3.001; v += 0.1) pts.push(`(${f3(X(v))},${f3(Math.exp((-v * v) / 2) * H)})`);
  const xz = X(clamp(z, -3, 3));
  return `\\begin{tikzpicture}[x=1cm,y=1cm]\\fill[sup2] (0,0) -- ${pts.join(" -- ")} -- (${W},0) -- cycle; \\draw[line2,line width=0.5pt] (0,0) -- (${W},0);
${[-2, 0, 2].map((v) => `\\node[anchor=north,font=\\fnum\\scriptsize,text=ink3] at (${f3(X(v))},-0.03) {${String(v).replace("-", "−")}};`).join(" ")}
\\node[font=\\scriptsize,text=ink2] at (${f3(X(0))},${f3(H * 0.55)}) {palavras embaralhadas};
\\draw[ink,line width=1.2pt] (${f3(xz)},0) -- (${f3(xz)},${f3(H + 0.05)}); \\fill[ink] (${f3(xz)},${f3(H + 0.05)}) circle (0.08);\\end{tikzpicture}`;
}

/** Corpo de cada cartão de indicador (CORPO de public/edlp.html), em LaTeX. */
const CORPO: Record<string, (e: J, x: Ctx) => string> = {
  AF1: (e, x) => { const a = afAsl(e); if (num(a.valencia) == null) return obs("Sem valor nesta consulta.");
    return `${tem(x, "textos") ? grandes([[fmt(a.valencia), "valência"], [fmt(a.ativacao), "ativação"], [fmt(a.dominancia), "dominância"]]) : ""}
${tem(x, "graficos") ? `\\par\\noindent ${planoAf1(e)}\\par\\smallskip{\\footnotesize ${origem("asl")} a consulta pela ASL\\hspace{1em}${origem("calc")} a consulta pelas palavras (AF2)\\hspace{1em}cada tema, na cor da valência}\\par` : ""}
${tem(x, "textos") && a.base ? obs(tx(a.base)) : ""}${tem(x, "trechos") ? trechos(a.trechos) : ""}`; },
  AF2: (e, x) => { const w = I(e).AF2; if (!w) return obs("Sem valor nesta consulta."); const a = afAsl(e), st = sit(e, "AF2.valencia");
    const mesmo = num(a.valencia) == null ? "" : (a.valencia - 5) * (w.valencia - 5) > 0 || (Math.abs(a.valencia - 5) < 1 && Math.abs(w.valencia - 5) < 1) ? " As duas medidas apontam para o mesmo lado da régua." : " As duas medidas apontam para lados diferentes: vale ler o que a ASL diz do tom.";
    return `${tem(x, "textos") ? `${grandes([[fmt(w.valencia, 1), "valência"], [fmt(w.ativacao, 1), "ativação"]])}${selo(st)}\\par` : ""}
${tem(x, "graficos") ? `\\rot{Valência: as palavras e a leitura da ASL na mesma régua}\\par\\noindent ${regua(1, 9, [{ v: w.valencia, o: "calc" }, { v: a.valencia, o: "asl" }], faixaDe(st), 8)}\\par\\noindent ${ancoras(["1 desagradável", "5", "9 agradável"], 8)}\\par` : ""}
${tem(x, "textos") ? obs(tx(`Cobertura: ${pct(w.cobertura)} das palavras estão nas normas.${mesmo}`)) : ""}`; },
  AF3: (e, x) => { const w = I(e).AF3; if (!w) return obs("Sem valor nesta consulta."); const mx = Math.max(w.negativas_por_mil, w.positivas_por_mil) * 1.15;
    return `${tem(x, "graficos") ? barras([{ t: "negativas", v: w.negativas_por_mil, cor: "vneg" }, { t: "positivas", v: w.positivas_por_mil, cor: "vpos" }], mx) : tem(x, "textos") ? grandes([[fmt(w.negativas_por_mil, 1), "negativas por mil"], [fmt(w.positivas_por_mil, 1), "positivas por mil"]]) : ""}
${tem(x, "textos") ? `${selo(sit(e, "AF3.negativas_por_mil"), "negativas")}\\par ${obs(tx(`por mil palavras${w.positivas_por_mil ? ` · ${fmt(w.negativas_por_mil / w.positivas_por_mil, 1)} negativas para cada positiva` : ""}`))}` : ""}`; },
  AF4: (e, x) => { const g = P(e).gottschalk_gleser || {}, sc = g.escores || {}, refs = L(g.referencias); if (!refs.length) return obs("Nenhuma referência marcada.");
    const conta = (f: (r: J) => boolean) => refs.filter(f).length;
    const mx = Math.max(1.6, ...[sc.ansiedade, sc.hostilidade_para_fora, sc.hostilidade_para_dentro, sc.hostilidade_ambivalente].map((v) => v || 0));
    const linhas: [string, number, number][] = [["Ansiedade", sc.ansiedade, conta((r) => r.escala === "ansiedade")], ["Hostilidade para fora", sc.hostilidade_para_fora, conta((r) => /para_fora/.test(r.subescala))], ["Hostilidade para dentro", sc.hostilidade_para_dentro, conta((r) => r.subescala === "para_dentro")], ["Hostilidade ambivalente", sc.hostilidade_ambivalente, conta((r) => r.subescala === "ambivalente")]];
    const subs = Object.entries(sc.ansiedade_por_subescala || {}).map(([k]) => [k, conta((r) => r.subescala === k)] as [string, number]).filter((y) => y[1] > 0);
    return `${tem(x, "graficos") ? barras(linhas.map(([t, v, n]) => ({ t, v: (v || 0.71) - 0.71, cor: n ? "ink" : "ink!35", txt: fmt(v, 2) })), mx - 0.71) : tem(x, "textos") ? `\\begin{itemize}${linhas.map(([t, v]) => `\\item ${t}: ${nm(fmt(v, 2))}`).join("")}\\end{itemize}` : ""}
${tem(x, "textos") ? obs(tx(`Escore acima do piso de 0,71 (nenhuma referência). ${refs.length} referências em ${fmt(sc.palavras)} palavras.${subs.length ? ` Ansiedade por subescala: ${subs.map(([k, n]) => `${NOME_SUB[k] ?? k} (${n})`).join(", ")}.` : ""}`)) : ""}
${tem(x, "trechos") ? `\\begin{trechos}\n${refs.map((r) => `\\item ${aspas(r.trecho)} {\\upshape\\obs{vez ${r.vez} · ${r.escala === "ansiedade" ? "ansiedade de " : "hostilidade "}${tx(NOME_SUB[r.subescala] ?? r.subescala)} · peso ${r.peso}}}`).join("\n")}\n\\end{trechos}` : ""}`; },
  AF5: (e, x) => { const w = I(e).AF5; if (!w) return obs("Sem valor nesta consulta.");
    return `${tem(x, "graficos") ? pilha([{ t: "Conexão", v: w.conexao, cor: "ac" }, { t: "Experiência", v: w.experiencia, cor: TONS[0] }, { t: "Reflexão", v: w.reflexao, cor: TONS[1] }, { t: "Relaxamento", v: w.relaxamento, cor: TONS[3] }]) : ""}
${tem(x, "textos") ? `${grandes([[fmt(w.blocos), "blocos de Conexão"]])}${selo(sit(e, "AF5.conexao"))}\\par ${obs(tx(L(w.vezes_com_conexao).length ? `Nas vezes ${w.vezes_com_conexao.join(", ")}: ${w.vezes_com_conexao.map((v: number) => temaDa(e, v)).filter(Boolean).join(", ")}.` : "Nenhum bloco em que emoção e abstração aparecem juntas."))}${tem(x, "graficos") ? "" : obs(tx(`Conexão ${pct(w.conexao)}, Experiência ${pct(w.experiencia)}, Reflexão ${pct(w.reflexao)}, Relaxamento ${pct(w.relaxamento)}.`))}` : ""}`; },
  CG1: (e, x) => { const c = caveRuins(DA(e).CG1?.explicacoes); if (!c) return obs("Menos de quatro explicações de acontecimentos ruins: sem média.");
    const lin = (t: string, v: number, a: string, b: string) => `\\noindent ${tx(t)}\\hfill ${nm(fmt(v, 1))}\\par ${tem(x, "graficos") ? `\\noindent ${escala(v, 1, 7, { w: 15.5, ancoras: [a, b] })}\\par\\medskip` : ""}`;
    return `${lin("A causa está na pessoa?", c.i, "fora", "na pessoa")}${lin("Vai durar?", c.e, "passa", "dura")}${lin("Vale para tudo?", c.g, "só isso", "tudo")}
${tem(x, "textos") ? `${obs(`${c.n} explicações de acontecimentos ruins.`)}${DA(e).CG1?.sintese ? obs(tx(DA(e).CG1.sintese)) : ""}` : ""}`; },
  CG2: (e, x) => { const c = DA(e).CG2; if (!c) return obs("Sem valor nesta consulta.");
    return `${tem(x, "textos") ? grandes([[fmt(c.nota_tipica), "típica"], [fmt(c.maxima), "máxima"]]) : ""}${tem(x, "graficos") ? `\\noindent ${escala(c.nota_tipica, 1, 7, { faixa: [c.minima || c.nota_tipica, c.maxima || c.nota_tipica], max: c.maxima, ancoras: ["1 uma", "4", "7 integra"], w: 9 })}\\par\\medskip` : ""}
${tem(x, "textos") && c.base ? obs(tx(c.base)) : ""}${tem(x, "trechos") ? trechos(c.trechos) : ""}`; },
  CG3: (e, x) => { const w = I(e).CG3; if (!w) return obs("Sem valor nesta consulta."); const pt = L(e.calculado?.por_tema).filter((t) => t.indicadores?.CG3), inst = L(e.calculado?.instavel_temas);
    const mx = Math.max(w.por_mil, ...pt.map((t) => t.indicadores.CG3.por_mil)) * 1.1;
    return `${tem(x, "textos") ? `${grandes([[fmt(w.por_mil, 1), "por mil"]])}${selo(sit(e, "CG3.por_mil"))}\\par` : ""}${tem(x, "graficos") && pt.length ? `\\rot{Por tema}\\par ${barras(pt.map((t) => ({ t: t.tema, v: t.indicadores.CG3.por_mil, cor: inst.includes(t.tema) ? "ink!35" : "ink", obs: inst.includes(t.tema) ? "instável" : undefined })), mx)}` : ""}`; },
  CG4: (e, x) => { const w = I(e).CG4; if (!w) return obs("Sem valor nesta consulta."); const tipos = Object.entries(w.por_tipo || {}).sort((a, b) => (b[1] as number) - (a[1] as number)) as [string, number][];
    return `${tem(x, "textos") ? `${grandes([[fmt(w.por_mil, 1), "por mil"]])}${selo(sit(e, "CG4.por_mil"))}\\par` : ""}${tem(x, "graficos") && tipos.length ? barras(tipos.map(([k, v]) => ({ t: NOME_DIST[k] || k.replace(/_/g, " "), v })), Math.max(...tipos.map((y) => y[1]), 1) * 1.1) : ""}`; },
  CG5: (e, x) => { const w = I(e).CG5; if (!w) return obs("Sem valor nesta consulta.");
    return `${tem(x, "graficos") ? pilha([{ t: "passado", v: w.passado, cor: TONS[1] }, { t: "presente", v: w.presente, cor: TONS[3] }, { t: "futuro", v: w.futuro, cor: "ink" }]) : ""}
${tem(x, "textos") ? `${grandes([[fmt(w.distancia_temporal, 2), "distância temporal"]])}${selo(sit(e, "CG5.futuro"), "futuro")}\\par ${tem(x, "graficos") ? "" : obs(tx(`passado ${pct(w.passado)}, presente ${pct(w.presente)}, futuro ${pct(w.futuro)}.`))}${obs("O selo compara a parte de futuro com as consultas anteriores.")}` : ""}`; },
  CG6: (e, x) => { const w = I(e).CG6; if (!w) return obs("Sem valor nesta consulta."); const mx = Math.max(w.causa_por_mil, w.compreensao_por_mil) * 1.15;
    return `${tem(x, "graficos") ? barras([{ t: "causa", v: w.causa_por_mil }, { t: "compreensão", v: w.compreensao_por_mil }], mx) : tem(x, "textos") ? grandes([[fmt(w.causa_por_mil, 1), "causa"], [fmt(w.compreensao_por_mil, 1), "compreensão"]]) : ""}${tem(x, "textos") ? `${selo(sit(e, "CG6.compreensao_por_mil"), "compreensão")}\\par ${obs("por mil palavras")}` : ""}`; },
  LG1: (e) => { const c = e.consulta || {}; return grandes([[fmt(c.palavras), "palavras"], [fmt(c.vezes_de_fala), "vezes"], [fmt(c.palavras_por_vez, 1), "por vez"]]); },
  LG2: (e, x) => { const w = I(e).LG2; if (!w) return obs("Sem valor nesta consulta."); const st = sit(e, "LG2.mattr");
    return `${tem(x, "textos") ? `${grandes([[fmt(w.mattr, 2), "MATTR"]])}${selo(st)}\\par` : ""}${tem(x, "graficos") ? `\\noindent ${escala(w.mattr, 0.4, 0.9, { faixa: faixaDe(st), faixaCor: "ink!12", ancoras: [0.4, 0.65, 0.9], w: 9 })}\\par\\medskip` : ""}${tem(x, "textos") ? obs("Janela de 50 palavras. A faixa clara é a variação habitual da pessoa.") : ""}`; },
  LG3: (e, x) => { const w = I(e).LG3; if (!w) return obs("Sem valor nesta consulta.");
    return `${tem(x, "textos") ? `${grandes([[fmt(w.lsc_z, 1), "LSCz"]])}${selo(sit(e, "LG3.lsc_z"))}\\par` : ""}${tem(x, "graficos") && num(w.lsc_z) != null ? `\\noindent ${curvaLsc(w.lsc_z)}\\par\\smallskip` : ""}${tem(x, "textos") ? obs(tx(`Média de ${w.janelas} janelas: ${fmt(w.arestas, 1)} setas, maior componente conectado ${fmt(w.lcc, 1)}, maior fortemente conectado ${fmt(w.lsc, 1)}.`)) : ""}`; },
  LG4: (e, x) => { const w = I(e).LG4; if (!w) return obs("Sem valor nesta consulta.");
    return `${tem(x, "textos") ? `${grandes([[fmt(w.media, 2), "média"], [fmt(w.minima, 2), "mínima"]])}${selo(sit(e, "LG4.media"))}\\par` : ""}${tem(x, "graficos") ? `\\noindent ${escala(w.media, 0, 1, { faixa: [w.minima, w.media], faixaCor: "ink!12", ancoras: [0, 0.5, 1], w: 9 })}\\par\\medskip` : ""}${tem(x, "textos") ? obs(tx(`Variância ${fmt(w.variancia, 3)}. A faixa vai da mínima à média.`)) : ""}`; },
  LG5: (e) => { const w = I(e).LG5; if (!w) return obs("Sem valor nesta consulta."); return grandes([[fmt(w.palavras_por_oracao, 1), "palavras por oração"], [fmt(w.oracoes_por_sentenca, 1), "orações por sentença"], [fmt(w.palavras_antes_do_verbo, 1), "palavras antes do verbo"], [fmt(w.subordinacao, 2), "subordinação"]]); },
  LG6: (e, x) => { const t = L(DA(e).LG6); if (!t.length) return obs("Nenhum fenômeno da TLC na ASL.");
    return `\\begin{itemize}\n${t.map((y) => `\\item {\\obs{vez ${y.vez}}} \\textbf{${tx(y.fenomeno)}} · gravidade ${y.gravidade}${y.maximo ? ` de ${y.maximo}` : ""}${tem(x, "trechos") && y.trecho ? ` \\textit{${aspas(y.trecho)}}` : ""}`).join("\n")}\n\\end{itemize}`; },
  LG7: (e) => { const a = DA(e).LG7 || {}, w = I(e).LG7 || {};
    return `\\rot{comuns: ${tx(a.comuns || "—")}}\\hspace{1.4em}\\rot{gagas: ${tx(a.gagas || "—")}}\\par ${obs(tx(num(w.falsos_comecos_por_cem) != null ? `${fmt(w.falsos_comecos_por_cem, 1)} falsos começos e ${fmt(w.repeticoes_por_cem, 1)} repetições a cada cem palavras.` : "A transcrição não manteve as disfluências: só a frequência da ASL."))}`; },
  RR1: (e, x) => { const r = DA(e).RR1, ep = L(r?.episodios); if (!ep.length) return obs("Sem valor nesta consulta.");
    return `${tem(x, "textos") ? grandes([[fmt(raMedia(ep), 1), "média"]]) : ""}${tem(x, "graficos") ? barras(ep.map((y) => ({ t: y.episodio, v: y.ra, txt: fmt(y.ra, 1) })), 10) : ""}${tem(x, "textos") && r.base ? obs(tx(r.base)) : ""}`; },
  RR2: (e, x) => { const w = I(e).RR2; if (!w) return obs("Sem valor nesta consulta."); const st = sit(e, "RR2.concretude");
    return `${tem(x, "textos") ? `${grandes([[fmt(w.concretude, 1), "concretude"]])}${selo(st)}\\par` : ""}${tem(x, "graficos") ? `\\noindent ${escala(w.concretude, 1, 7, { faixa: faixaDe(st), faixaCor: "ink!12", ancoras: ["1 abstrata", "4", "7 concreta"], w: 9 })}\\par\\medskip` : ""}${tem(x, "textos") ? obs(tx(`Cobertura: ${pct(w.cobertura)} das palavras.`)) : ""}`; },
  RR3: (e, x) => { const w = I(e).RR3; if (!w) return obs("Sem valor nesta consulta."); const vg = L(P(e).voce_generico);
    return `${tem(x, "graficos") ? pilha([{ t: "eu", v: w.eu_por_mil, cor: "ink" }, { t: "nós", v: w.nos_por_mil, cor: "ac" }, { t: "você", v: w.voce_por_mil, cor: TONS[2] }, { t: "3ª pessoa", v: w.terceira_por_mil, cor: TONS[3] }]) : ""}
${tem(x, "textos") ? `${grandes([[fmt(w.eu_por_mil, 1), "\"eu\" por mil"]])}${selo(sit(e, "RR3.eu_por_mil"))}\\par ${obs(tx(`${vg.length} "você" genérico${vg.length === 1 ? "" : "s"} (pontuado)${vg.length ? ":" : ": nenhum."}`))}` : ""}${tem(x, "trechos") ? trechos(vg) : ""}`; },
  RR4: (e, x) => { const w = I(e).RR4; if (!w) return obs("Sem valor nesta consulta."); const st = sit(e, "RR4.distancia_social");
    return `${tem(x, "textos") ? `${grandes([[fmt(w.distancia_social, 2), "social"], [fmt(w.distancia_linguistica, 2), "linguística"]])}${selo(st)}\\par` : ""}${tem(x, "graficos") ? `\\noindent ${escala(w.distancia_social, 0, 1, { faixa: faixaDe(st), faixaCor: "ink!12", ancoras: ["0 só eu", "0,5", "1 os outros"], w: 9 })}\\par\\medskip` : ""}`; },
  RR5: (e, x) => { const c = P(e).ccrt || {}, eps = L(c.episodios); if (!eps.length) return obs("Nenhum episódio relacional.");
    const pen = c.penetrancia || {};
    const col = (k: string, t: string) => `\\begin{minipage}[t]{5cm}\\raggedright\\rot{${t}}\\par\\smallskip ${L(pen[k]).map((y) => `{\\small ${tx(y.categoria)}}\\par\\tikz[baseline=-0.5ex]{\\fill[sup2] (0,-0.08) rectangle (3.8,0.08); \\fill[${y.sinal === "positivo" ? "vpos" : "vneg"}] (0,-0.08) rectangle (${f3(Math.max(0.05, clamp(y.proporcao, 0, 1) * 3.8))},0.08);} ${nm(pct(y.proporcao))}\\par\\smallskip`).join("")}\\end{minipage}`;
    const comp = (y: J) => (y ? `${tx(y.categoria || "—")} {\\obs{(${tx(y.sinal || "nulo")})}}${tem(x, "trechos") && y.trecho ? ` \\textit{${aspas(y.trecho)}}` : ""}` : "—");
    return `${tem(x, "graficos") ? `\\noindent ${col("desejo", "O que a pessoa quer")}\\hfill ${col("resposta_do_outro", "Como o outro responde")}\\hfill ${col("resposta_de_si", "Como a pessoa responde")}\\par\\smallskip
{\\footnotesize\\mbox{\\tikz[baseline=-0.6ex]\\fill[vneg] (0,-0.08) rectangle (0.3,0.08);\\,negativo}\\hspace{1em}\\mbox{\\tikz[baseline=-0.6ex]\\fill[vpos] (0,-0.08) rectangle (0.3,0.08);\\,positivo}\\hspace{1em}${eps.length} episódios · a barra é a parte dos episódios com a categoria}\\par` : ""}
${tem(x, "textos") && c.observacao ? obs(tx(c.observacao)) : ""}
${tem(x, "textos") || tem(x, "trechos") ? `\\rot{Os episódios, um por um}\\par{\\small\\begin{longtable}{@{}>{\\fnum}l L{14cm}@{}}
${eps.map((y) => `${y.de}–${y.ate} & \\textbf{com ${tx(y.com_quem)}}\\newline quer: ${comp(y.desejo)}\\newline o outro: ${comp(y.resposta_do_outro)}\\newline a pessoa: ${comp(y.resposta_de_si)}\\\\[3pt]`).join("\n")}
\\end{longtable}}` : ""}`; },
  RR6: (e, x) => { const p = L(I(e).RR6?.pessoas); if (!p.length) return obs("Sem valor nesta consulta.");
    return tem(x, "graficos") ? barras(p.map((y) => ({ t: y.quem, v: y.mencoes, txt: fmt(y.mencoes) })), Math.max(...p.map((y) => y.mencoes)) * 1.1) : obs(tx(p.map((y) => `${y.quem} (${y.mencoes})`).join(", "))); },
  RR7: (e, x) => { const r = DA(e).RR7; if (!r) return obs("Sem valor nesta consulta.");
    return `${tem(x, "textos") ? grandes([[fmt(r.nota_tipica), "típica"], [fmt(r.nota_maxima), "máxima"]]) : ""}${tem(x, "graficos") ? `\\noindent ${escala(r.nota_tipica, -1, 9, { faixa: [r.nota_tipica, r.nota_maxima], max: r.nota_maxima, ancoras: ["−1", "1", "3", "5", "7", "9"], w: 9 })}\\par\\medskip` : ""}${tem(x, "textos") && r.base ? obs(tx(r.base)) : ""}${tem(x, "trechos") ? trechos(r.trechos) : ""}`; },
  RR8: (e, x) => { const m = P(e).mas_a; if (!m) return obs("Sem valor nesta consulta."); const st = sit(e, "RR8.total"), mc = st?.mudanca_confiavel;
    const sub: [string, string, number][] = [["autorreflexividade", "Autorreflexividade", 9], ["mente_do_outro", "Mente do outro", 7], ["descentracao", "Descentração", 3], ["dominio", "Domínio", 9]];
    return `${tem(x, "textos") ? `${grandes([[fmt(m.total), "de 28"]])}${selo(st)}\\par` : ""}
${tem(x, "graficos") ? `\\rot{Total, com as médias publicadas como contexto}\\par\\noindent ${regua(0, 28, [{ v: 11.28, ref: true }, { v: 15.75, ref: true }, { v: m.total, o: "pont" }], null, 9)}\\par{\\obs{${origem("pont")} esta consulta · traços: médias publicadas (psicose 11,28; neurotípicos 15,75).}}\\par` : ""}
${tem(x, "textos") && mc ? obs(tx(`Desde ${dataCurta(mc.desde)}: mudança de ${fmt(mc.rc, 2)} no índice de mudança confiável; ${mc.confiavel ? "é mudança confiável (acima de 1,96)." : "ainda não é mudança confiável (precisa passar de 1,96, uns 7 pontos)."}`)) : ""}
${sub.map(([k, t, mx]) => { const y = m[k] || {}; return `\\par\\noindent{\\fsub ${t}}\\hfill ${nm(`${fmt(y.nota)} de ${mx}`)}\\par ${tem(x, "graficos") ? `\\noindent ${escala(y.nota, 0, mx, { ancoras: [0, mx], w: 9 })}\\par\\medskip` : ""}${tem(x, "textos") && y.base ? obs(tx(y.base)) : ""}${tem(x, "trechos") ? trechos(y.trechos) : ""}`; }).join("\n")}`; },
  RR9: (e) => { const f = L(P(e).fala_sobre_a_fala).slice().sort((a, b) => a.vez - b.vez); if (!f.length) return obs("Nenhuma.");
    return `\\begin{itemize}\n${f.map((y) => `\\item {\\obs{vez ${y.vez}}} \\textbf{${y.tipo === "autocorrecao" ? "autocorreção" : "comentário"}} \\textit{${aspas(y.trecho)}}`).join("\n")}\n\\end{itemize}`; },
};

/** As réguas de cada conjunto na Visão (MINI de public/edlp.html). */
const MINI: Record<string, (e: J) => [string, string, string][]> = {
  afetivo: (e) => { const a = afAsl(e), w = I(e).AF2 || {}, f = I(e).AF3 || {}, g = P(e).gottschalk_gleser?.escores || {};
    return [["Valência: ASL e palavras", regua(1, 9, [{ v: a.valencia, o: "asl" }, { v: w.valencia, o: "calc" }], faixaDe(sit(e, "AF2.valencia"))), `${fmt(a.valencia)} · ${fmt(w.valencia, 1)}`],
      ["Emoção negativa por mil", regua(0, 40, [{ v: f.negativas_por_mil, o: "calc" }], faixaDe(sit(e, "AF3.negativas_por_mil"))), fmt(f.negativas_por_mil, 1)],
      ["Ansiedade (Gottschalk-Gleser)", regua(0.7, 2, [{ v: g.ansiedade, o: "pont" }], null), fmt(g.ansiedade, 2)]]; },
  cognitivo: (e) => { const c = caveRuins(DA(e).CG1?.explicacoes), a = I(e).CG3 || {}, t = I(e).CG5 || {};
    return [["A causa do ruim está na pessoa", regua(1, 7, [{ v: c?.i, o: "asl" }], null), fmt(c?.i, 1)], ["Absolutistas por mil", regua(0, 25, [{ v: a.por_mil, o: "calc" }], faixaDe(sit(e, "CG3.por_mil"))), fmt(a.por_mil, 1)], ["Verbos no futuro", regua(0, 0.5, [{ v: t.futuro, o: "calc" }], faixaDe(sit(e, "CG5.futuro"))), pct(t.futuro)]]; },
  linguistico: (e) => { const g = I(e).LG3 || {}, c = I(e).LG4 || {}, m = I(e).LG2 || {};
    return [["Grafo da fala (LSCz)", regua(-3, 3, [{ v: g.lsc_z, o: "calc" }], faixaDe(sit(e, "LG3.lsc_z"))), fmt(g.lsc_z, 1)], ["Coerência entre falas", regua(0, 1, [{ v: c.media, o: "calc" }], faixaDe(sit(e, "LG4.media"))), fmt(c.media, 2)], ["Diversidade (MATTR)", regua(0.4, 0.9, [{ v: m.mattr, o: "calc" }], faixaDe(sit(e, "LG2.mattr"))), fmt(m.mattr, 2)]]; },
  referencial_relacional_metalinguistico: (e) => { const m = P(e).mas_a || {}, r = I(e).RR3 || {}, d = I(e).RR4 || {};
    return [["Metacognição (MAS-A)", regua(0, 28, [{ v: m.total, o: "pont" }], faixaDe(sit(e, "RR8.total"))), `${fmt(m.total)}/28`], ["\"Eu\" por mil", regua(0, 100, [{ v: r.eu_por_mil, o: "calc" }], faixaDe(sit(e, "RR3.eu_por_mil"))), fmt(r.eu_por_mil, 1)], ["Distância social", regua(0, 1, [{ v: d.distancia_social, o: "calc" }], faixaDe(sit(e, "RR4.distancia_social"))), fmt(d.distancia_social, 2)]]; },
};
const legendaOrigens = (e: J) => `{\\footnotesize ${Object.keys(ORIG).map(origem).join("\\hspace{1.2em}")}${e.serie ? `\\hspace{1.2em}\\mbox{\\tikz[baseline=-0.6ex]\\fill[ink!12,rounded corners=2pt] (0,-0.08) rectangle (0.5,0.08);\\,\\rot{variação habitual}}` : ""}}\\par`;

function edlpVisao(e: J, x: Ctx): string {
  const p = P(e), cj = p.conjuntos || {};
  const out = ["\\subsection{EDLP · A consulta em quatro conjuntos}", obs(tx(`EDLP · ${dataCurta(e.consulta?.data)} · ${fmt(e.consulta?.palavras)} palavras do paciente. Cada conjunto junta indicadores que vêm de três origens: o que o código mede na transcrição, o que a ASL já pontuou e o que o EDLP pontua lendo a consulta.${e.serie ? " A faixa clara é a variação habitual da pessoa nas consultas anteriores." : " A partir da terceira consulta, a faixa clara mostra a variação habitual da pessoa."}`))];
  if (tem(x, "explica")) { const o = EXTRA.origens; out.push(`\\begin{explica}{${tx(o.t)}}\n${tx(o.e)}\\par\\smallskip\n${Object.entries(ORIG).map(([k, v]) => `\\noindent ${origem(k)}\\par{\\small ${tx(v.o)}}\\par\\smallskip`).join("\n")}\n{\\obs{${tx(o.r)}}}\n\\end{explica}`); }
  if (tem(x, "graficos")) out.push(legendaOrigens(e));
  CONJ.forEach((c) => {
    out.push(`\\subsubsection{${tx(c.nome)}}\n{\\obs{Olha ${tx(c.olha)}.}}\\par\\smallskip`);
    if (tem(x, "textos") && cj[c.k]?.leitura) out.push(leitura(cj[c.k].leitura));
    if (tem(x, "graficos")) out.push(`\\begin{tabular}{@{}L{5.2cm} l@{\\hspace{10pt}}>{\\fnum}r@{}}\n${MINI[c.k](e).map(([t, r, v]) => `{\\small ${tx(t)}} & ${r} & ${tx(v)}\\\\[5pt]`).join("\n")}\n\\end{tabular}\\par`);
  });
  if (tem(x, "textos") && L(p.referenciais).length) out.push(`\\subsubsection{Os referenciais da ASL à luz dos indicadores}
{\\obs{O EDLP não dá novas notas aos referenciais: diz se os indicadores sustentam, matizam ou contradizem a posição que a síntese da ASL deu.}}\\par\\smallskip
${L(p.referenciais).map((r) => `\\par\\noindent\\rot{${tx(r.relacao)}}\\hspace{8pt}\\textbf{${tx(r.referencial)}} · ${tx(r.posicao_na_asl)}\\par ${tx(r.leitura)}\\par{\\obs{${L(r.indicadores).map((i) => `${tx(i)} ${tx(IND[i]?.t ?? "")}`).join(" · ")}}}\\par\\smallskip`).join("\n")}`);
  return out.join("\n\n");
}

function edlpIndicadores(e: J, x: Ctx): string {
  const cj = P(e).conjuntos || {};
  const out = ["\\subsection{EDLP · Os indicadores}"];
  CONJ.forEach((c) => {
    const k = cj[c.k] || {};
    out.push(`\\subsubsection{Conjunto ${tx(c.nome.toLowerCase())}}\n{\\obs{Olha ${tx(c.olha)}.}}\\par\\smallskip`);
    if (tem(x, "textos") && k.leitura) out.push(`\\rot{O que os indicadores mostram}\\par ${tx(k.leitura)}\\par`);
    if (tem(x, "trechos")) out.push(trechos(k.trechos));
    if (tem(x, "textos") && L(k.indicadores_citados).length) out.push(obs(`Citados na leitura: ${L(k.indicadores_citados).map(tx).join(", ")}`));
    if (tem(x, "textos") && L(k.cuidados).length) out.push(`{\\small\\textbf{Ler com reserva:} ${L(k.cuidados).map(tx).join(" ")}}\\par`);
    c.ids.forEach((id) => {
      let corpo: string;
      try { corpo = CORPO[id](e, x); } catch (err) { corpo = obs(tx(`Não foi possível desenhar: ${(err as Error).message}`)); }
      out.push(`\\indicador{${id}}{${tx(IND[id].t)}}{${origens(IND[id].o)}}
${tem(x, "explica") ? explicaInd(id) : ""}
${corpo}`);
    });
  });
  return out.join("\n\n");
}

function edlpTemas(e: J, x: Ctx): string {
  const pt = L(e.calculado?.por_tema), out = ["\\subsection{EDLP · Os indicadores dentro de cada tema}"];
  if (!pt.length) return [...out, obs("Sem valores por tema.")].join("\n\n");
  if (tem(x, "explica")) { const t = EXTRA.temas; out.push(`\\begin{explica}{${tx(t.t)}}\n${tx(t.e)}\\par{\\obs{${tx(t.r)}}}\n\\end{explica}`); }
  if (tem(x, "textos")) out.push(obs("Cada linha é um tema da ASL. Quanto mais escura a célula, mais o valor pesa para o lado que costuma acompanhar sofrimento naquela medida (mais palavras negativas, mais absolutistas, menos conexão, menos coerência, mais \"eu\"). A valência usa as cores da ASL. Os tons comparam os temas desta consulta entre si, não com uma norma."));
  const inst = new Set(L(e.calculado?.instavel_temas)), Tt = vezTotal(e);
  const cols: [string, (t: J) => unknown, (v: J) => string, string | null, string | null][] = [
    ["Vezes", (t) => t.vezes / Tt, (v) => pct(v), null, null], ["Valência", (t) => valTema(e, t.tema), (v) => fmt(v), "val", "AF1"],
    ["Emoção neg.", (t) => get(t, "indicadores.AF3.negativas_por_mil"), (v) => fmt(v, 1), "seq", "AF3"], ["Absolutistas", (t) => get(t, "indicadores.CG3.por_mil"), (v) => fmt(v, 1), "seq", "CG3"],
    ["LSCz", (t) => get(t, "indicadores.LG3.lsc_z"), (v) => fmt(v, 1), "inv", "LG3"], ["Coerência", (t) => get(t, "indicadores.LG4.media"), (v) => fmt(v, 2), "inv", "LG4"], ["\"Eu\" por mil", (t) => get(t, "indicadores.RR3.eu_por_mil"), (v) => fmt(v, 1), "seq", "RR3"]];
  const ext = cols.map(([, f]) => { const v = pt.map(f).map(num).filter((y): y is number => y != null); return [Math.min(...v), Math.max(...v)]; });
  out.push(`{\\small\\setlength{\\tabcolsep}{4pt}\\begin{longtable}{@{}L{3.6cm}*{7}{>{\\centering\\arraybackslash\\fnum}p{1.43cm}}@{}}
\\toprule \\rot{Tema} & ${cols.map(([t, , , , id]) => `\\rot{${tx(t)}}${id ? `\\newline{\\fnum\\scriptsize\\color{ink3}${id}}` : ""}`).join(" & ")}\\\\\\midrule\\endhead
${pt.map((t) => `\\textbf{${tx(t.tema)}}\\newline{\\obs{${fmt(t.palavras)} palavras${inst.has(t.tema) ? " · instável" : ""}}} & ${cols.map(([, f, fm, tipo], j) => {
    const v = num(f(t)); const [a, b] = ext[j]; let fundo = "sup";
    if (v != null && tipo === "val") fundo = `${vcor(v)}!70!white`;
    else if (v != null && tipo) { const k = b > a ? (v - a) / (b - a) : 0.5; const r = tipo === "inv" ? 1 - k : k; fundo = `ink!${Math.round(6 + r * 40)}!white`; }
    return `\\cellcolor{${tem(x, "graficos") ? fundo : "white"}}${inst.has(t.tema) && tipo && tipo !== "val" ? "\\itshape " : ""}${tx(fm(v))}`; }).join(" & ")}\\\\`).join("\n")}
\\bottomrule\\end{longtable}}`);
  if (inst.size) out.push(obs("Em itálico: tema com menos de 300 palavras do paciente; o valor é instável."));
  return out.join("\n\n");
}

function edlpMudou(e: J, x: Ctx): string {
  const p = P(e), fora = Object.entries(e.serie?.por_indicador || {}).filter(([, v]) => (v as J).situacao && (v as J).situacao !== "dentro") as [string, J][];
  const out = ["\\subsection{EDLP · O que mudou}"];
  if (tem(x, "explica")) { const s = EXTRA.serie; out.push(`\\begin{explica}{${tx(s.t)}}\n${tx(s.e)}\\par ${s.a ? `\\smallskip{\\small\\begin{tabular}{@{}l@{\\hspace{10pt}}L{12cm}@{}}${s.a.map(([a, b]) => `\\rot{${tx(a)}} & ${tx(b)}\\\\`).join("\n")}\\end{tabular}}\\par` : ""}{\\obs{${tx(s.r)}}}\n\\end{explica}`); }
  if (!p.mudanca && !fora.length) return [...out, obs(e.serie ? "Nada fora da variação habitual." : "Sem linha de base: a faixa habitual aparece a partir da terceira consulta.")].join("\n\n");
  if (tem(x, "textos") && p.mudanca) out.push(leitura(p.mudanca));
  if (fora.length) out.push(`\\rot{Fora da variação habitual}\\par\\smallskip
\\begin{tabular}{@{}L{5.6cm} ${tem(x, "graficos") ? "l@{\\hspace{10pt}}" : ""}>{\\fnum}r@{}}
${fora.map(([k, v]) => { const id = k.split(".")[0], fx = faixaDe(v), lo = Math.min(fx ? fx[0] : v.atual, v.atual), hi = Math.max(fx ? fx[1] : v.atual, v.atual), pad = (hi - lo) * 0.25 || 1;
    return `{\\fnum\\scriptsize\\color{ink3}${id}} ${tx(`${v.situacao === "acima" ? "↑" : "↓"} ${CAMPO[k] || k.split(".")[1].replace(/_/g, " ")}`)} & ${tem(x, "graficos") ? `${regua(lo - pad, hi + pad, [{ v: v.atual, o: IND[id]?.o[0] ?? "pt" }], fx)} & ` : ""}${tx(`${fmt(v.atual, 2)} (média ${fmt(v.media, 2)})`)}\\\\[4pt]`; }).join("\n")}
\\end{tabular}\\par`);
  return out.join("\n\n");
}

function edlpLimites(e: J): string {
  const lim = L(P(e).limites);
  return `\\subsection{EDLP · Limites do material}\n${lim.length ? itens(lim) : obs("Nenhum limite apontado.")}`;
}

/* ---------------- ao longo das consultas ---------------- */

/** Um quadro pequeno da série (os .mult das páginas): a escala inteira da medida, a faixa habitual e o último ponto em ametista. */
function mult(titulo: string, id: string | null, vals: (number | null)[], rots: string[], mn: number, mx: number, d: number, faixa?: [number, number] | null): string {
  const ok = vals.map((v, i) => [i, v] as [number, number | null]).filter((y): y is [number, number] => y[1] != null);
  if (ok.length < 2) return "";
  const W = 4.9, H = 1.9, ml = 0.55, mb = 0.35;
  const X = (i: number) => ml + (rots.length === 1 ? 0 : (i / (rots.length - 1)) * (W - ml - 0.15)), Y = (v: number) => mb + ((clamp(v, mn, mx) - mn) / (mx - mn)) * (H - mb - 0.1);
  const out = ["\\begin{tikzpicture}[x=1cm,y=1cm]"];
  if (faixa) out.push(`\\fill[ink!9,rounded corners=2pt] (${ml},${f3(Y(faixa[0]))}) rectangle (${f3(W - 0.1)},${f3(Y(faixa[1]))});`);
  [mn, mx].forEach((v) => out.push(`\\draw[line,line width=0.4pt] (${ml},${f3(Y(v))}) -- (${f3(W - 0.1)},${f3(Y(v))});`, `\\node[anchor=east,font=\\fnum\\tiny,text=ink3,inner sep=1pt] at (${f3(ml - 0.05)},${f3(Y(v))}) {${tx(fmt(v, d >= 2 ? 1 : 0))}};`));
  out.push(`\\draw[ink,line width=1pt,line join=round] ${ok.map(([i, v]) => `(${f3(X(i))},${f3(Y(v))})`).join(" -- ")};`);
  const ult = rots.length - 1;
  ok.forEach(([i, v]) => out.push(i === ult ? `\\fill[ac] (${f3(X(i))},${f3(Y(v))}) circle (0.08);` : `\\filldraw[fill=white,draw=ink,line width=0.8pt] (${f3(X(i))},${f3(Y(v))}) circle (0.055);`));
  rots.forEach((r, i) => out.push(`\\node[anchor=north${i === 0 ? " west" : i === ult ? " east" : ""},font=\\fnum\\tiny,text=ink3,inner sep=1pt] at (${f3(X(i))},${f3(mb - 0.08)}) {${tx(r)}};`));
  out.push("\\end{tikzpicture}");
  const pri = ok[0][1], fim = ok[ok.length - 1][1];
  return `\\begin{minipage}[t]{5.2cm}\\raggedright{\\rot{${id ? `{\\color{ink3}${id}} ` : ""}${tx(titulo)}}}\\par{\\obs{${tx(`${fmt(pri, Number.isInteger(pri) ? 0 : d || 1)} → ${fmt(fim, Number.isInteger(fim) ? 0 : d || 1)} ${fim > pri ? "↑" : fim < pri ? "↓" : "="}`)}}}\\par\\smallskip ${out.join("\n")}\\end{minipage}`;
}
const grade3 = (cels: string[]) => { const v = cels.filter(Boolean); const out: string[] = []; for (let i = 0; i < v.length; i += 3) out.push(`\\noindent ${v.slice(i, i + 3).join("\\hfill")}${v.slice(i, i + 3).length < 3 ? "\\hfill\\mbox{}" : ""}\\par\\bigskip`); return out.join("\n"); };

function serieAsl(cs: ConsultaAsl[], x: Ctx): string {
  const out = ["\\section{ASL ao longo das consultas}", obs("Cada quadro usa a escala inteira da medida, para a mudança aparecer no tamanho real. O ponto em ametista é a última consulta escolhida.")];
  const rots = cs.map((c) => dataCurta(c.asl.consulta?.data || c.consulta));
  const g = (f: (a: J) => unknown) => cs.map((c) => { try { return num(f(c.asl)); } catch { return null; } });
  const ad = (a: J) => a.semantica?.afeto_dimensional?.consulta || {};
  const series: [string, string, (number | null)[], number, number][] = [
    ["Valência", "vad", g((a) => ad(a).valencia), 1, 9], ["Ativação", "vad", g((a) => ad(a).ativacao), 1, 9], ["Dominância", "vad", g((a) => ad(a).dominancia), 1, 9],
    ["Função reflexiva (típica)", "fr", g((a) => a.pragmatica.funcao_reflexiva.nota_tipica), -1, 9], ["Complexidade integrativa", "ic", g((a) => a.complexidade.complexidade_integrativa.nota_tipica), 1, 7],
    ["Atividade referencial média", "ra", g((a) => raMedia(a.complexidade.atividade_referencial.episodios)), 0, 10],
    ["Causa ruim: é da pessoa?", "cave", g((a) => caveRuins(a.semantica.estilo_explicativo.explicacoes)?.i), 1, 7], ["Causa ruim: vai durar?", "cave", g((a) => caveRuins(a.semantica.estilo_explicativo.explicacoes)?.e), 1, 7], ["Causa ruim: vale para tudo?", "cave", g((a) => caveRuins(a.semantica.estilo_explicativo.explicacoes)?.g), 1, 7],
    ...PERMA5.map((p) => [`PERMA · ${p}`, "perma", g((a) => (L(a.sintese.referenciais.perma).find((y) => igual(y.pilar, p)) || {}).nota), 0, 10] as [string, string, (number | null)[], number, number]),
    ...WHO6.map((p) => [`WHODAS · ${p}`, "whodas", g((a) => (L(a.sintese.referenciais.whodas).find((y) => igual(y.dominio, p)) || {}).dificuldade), 1, 5] as [string, string, (number | null)[], number, number])];
  if (tem(x, "graficos")) {
    const todos: string[] = []; cs.forEach((c) => L(c.asl.consulta?.temas).forEach((t) => { if (!todos.includes(t)) todos.push(t); }));
    out.push(`\\subsection{Quanto cada tema ocupa}
{\\obs{Parte das vezes de fala em cada tema, com a cor da valência do tema naquela consulta.}}\\par\\smallskip
{\\small\\begin{longtable}{@{}L{5cm}*{${cs.length}}{>{\\centering\\arraybackslash\\fnum}p{${f3(Math.min(2.2, 10.5 / cs.length))}cm}}@{}}
\\toprule & ${rots.map((r) => `\\rot{${tx(r)}}`).join(" & ")}\\\\\\midrule\\endhead
${todos.map((t) => `${tx(t)} & ${cs.map((c) => { const D = derivados(c.asl), vezes = D.per.filter((p) => p.tema === t).reduce((s, p) => s + p.ate - p.de + 1, 0), pc = D.T ? vezes / D.T : 0;
      return vezes ? `\\cellcolor{${vcor(D.vad[t]?.valencia)}!${Math.round(Math.min(100, 30 + pc * 130))}!white}${Math.round(pc * 100)}\\%` : "\\cellcolor{sup}"; }).join(" & ")}\\\\`).join("\n")}
\\bottomrule\\end{longtable}}`);
    out.push(`\\subsection{As medidas}\n${grade3(series.map(([t, , v, mn, mx]) => mult(t, null, v, rots, mn, mx, 1)))}`);
  }
  if (tem(x, "textos")) out.push(`\\subsection{O que mais chamou atenção em cada consulta}
${cs.map((c, i) => `\\par\\noindent\\nm{${tx(rots[i])}}\\par ${itens(c.asl.sintese?.achados)}`).join("\n")}`);
  return out.join("\n\n");
}

const SERIES_EDLP: [string, string, (e: J) => unknown, number, number | null, number, string | null][] = [
  ["AF1", "Valência (ASL)", (e) => afAsl(e).valencia, 1, 9, 0, null], ["AF2", "Valência das palavras", (e) => get(I(e), "AF2.valencia"), 1, 9, 1, "AF2.valencia"],
  ["AF3", "Emoção negativa por mil", (e) => get(I(e), "AF3.negativas_por_mil"), 0, null, 1, "AF3.negativas_por_mil"], ["AF3", "Emoção positiva por mil", (e) => get(I(e), "AF3.positivas_por_mil"), 0, null, 1, "AF3.positivas_por_mil"],
  ["AF4", "Ansiedade (Gottschalk-Gleser)", (e) => get(P(e), "gottschalk_gleser.escores.ansiedade"), 0.7, null, 2, null], ["AF5", "Conexão (parte da fala)", (e) => get(I(e), "AF5.conexao"), 0, null, 2, "AF5.conexao"],
  ["CG3", "Absolutistas por mil", (e) => get(I(e), "CG3.por_mil"), 0, null, 1, "CG3.por_mil"], ["CG4", "Distorções por mil", (e) => get(I(e), "CG4.por_mil"), 0, null, 1, "CG4.por_mil"],
  ["CG5", "Verbos no futuro", (e) => get(I(e), "CG5.futuro"), 0, null, 2, "CG5.futuro"], ["CG6", "Compreensão por mil", (e) => get(I(e), "CG6.compreensao_por_mil"), 0, null, 1, "CG6.compreensao_por_mil"],
  ["LG2", "Diversidade (MATTR)", (e) => get(I(e), "LG2.mattr"), 0.4, 0.9, 2, "LG2.mattr"], ["LG3", "Grafo da fala (LSCz)", (e) => get(I(e), "LG3.lsc_z"), -3, 3, 1, "LG3.lsc_z"], ["LG4", "Coerência entre falas", (e) => get(I(e), "LG4.media"), 0, 1, 2, "LG4.media"],
  ["RR3", "\"Eu\" por mil", (e) => get(I(e), "RR3.eu_por_mil"), 0, null, 1, "RR3.eu_por_mil"], ["RR3", "\"Nós\" por mil", (e) => get(I(e), "RR3.nos_por_mil"), 0, null, 1, "RR3.nos_por_mil"], ["RR4", "Distância social", (e) => get(I(e), "RR4.distancia_social"), 0, 1, 2, "RR4.distancia_social"],
  ["RR7", "Função reflexiva (ASL)", (e) => get(DA(e), "RR7.nota_tipica"), -1, 9, 0, null], ["RR8", "Metacognição (MAS-A, total)", (e) => get(P(e), "mas_a.total"), 0, 28, 0, "RR8.total"]];

function serieEdlp(cs: ConsultaEdlp[], x: Ctx): string {
  const out = ["\\section{EDLP ao longo das consultas}", obs("O ponto em ametista é a última consulta escolhida; a faixa clara é a variação habitual da pessoa até ela (a partir da terceira consulta).")];
  if (tem(x, "explica")) { const s = EXTRA.serie; out.push(`\\begin{explica}{${tx(s.t)}}\n${tx(s.e)}\\par{\\obs{${tx(s.r)}}}\n\\end{explica}`); }
  const rots = cs.map((c) => dataCurta(c.edlp.consulta?.data || c.consulta)), eAt = cs[cs.length - 1].edlp;
  if (tem(x, "graficos")) CONJ.forEach((c) => {
    const cels = SERIES_EDLP.filter((s) => CONJ_DE[s[0]] === c.k).map(([id, t, f, mn, mx0, d, campo]) => {
      const vals = cs.map((y) => { try { return num(f(y.edlp)); } catch { return null; } }), ok = vals.filter((v): v is number => v != null);
      if (ok.length < 2) return "";
      const fx = campo ? faixaDe(sit(eAt, campo)) : null;
      const top = mx0 != null ? mx0 : Math.ceil(Math.max(...ok, fx ? fx[1] : 0) * 1.2 * (d >= 2 ? 10 : 1)) / (d >= 2 ? 10 : 1);
      return mult(t, id, vals, rots, mn, top > mn ? top : mn + 1, d, fx);
    });
    if (cels.some(Boolean)) out.push(`\\subsection{${tx(c.nome)}}\n${grade3(cels)}`);
  });
  if (tem(x, "textos")) out.push(`\\subsection{O que mudou, consulta a consulta}
${cs.map((c, i) => `\\par\\noindent\\nm{${tx(rots[i])}}\\quad ${c.edlp.pontuado?.mudanca ? tx(c.edlp.pontuado.mudanca) : `{\\obs{${tx(L(c.edlp.pontuado?.limites).join(" ") || "Sem linha de base.")}}}`}\\par\\smallskip`).join("\n")}`);
  return out.join("\n\n");
}

/* ---------------- Leitura do caso e Frameworks ---------------- */

function secaoLeitura(l: J, nCons: number): string {
  const tit = nCons === 1 ? "O que a consulta mostra" : nCons === 2 ? "O que as duas consultas mostram juntas" : nCons === 3 ? "O que as três consultas mostram juntas" : "O que as consultas mostram juntas";
  return `\\section{Leitura do caso}
${l.resumo ? `{\\ftit\\large ${mdLinha(String(l.resumo))}}\\par\\medskip` : ""}
\\subsection*{${tit}}
${mdTodos(l.juntas)}
${L(l.posicao).length ? `\\subsection*{Posição sobre o material}
${L(l.posicao).map((b) => `\\subsubsection*{${mdLinha(String(b.titulo ?? ""))}}\n${md(b.texto)}${L(b.referenciais).length ? `\\par{\\obs{${L(b.referenciais).map((r) => mdLinha(String(r))).join("\\\\")}}}\\par` : ""}`).join("\n\n")}` : ""}
${L(l.referenciais).length ? `\\subsection*{Leitura pelos referenciais}
${L(l.referenciais).map((r) => `\\subsubsection*{${tx(r.referencial)}}\n${md(r.sintese)}${r.apoio ? `\\par{\\obs{${mdLinha(String(r.apoio))}}}\\par` : ""}`).join("\n\n")}` : ""}
${L(l.proximas).length ? `\\subsection*{Para as próximas consultas}\n\\begin{itemize}\n${L(l.proximas).map((t) => `\\item ${mdLinha(String(t))}`).join("\n")}\n\\end{itemize}` : ""}`;
}

function secaoFrameworks(l: J): string {
  const pg = l.prognostico || {};
  const lista = (v: unknown) => (L(v).length ? `\\begin{itemize}\n${L(v).map((t) => `\\item ${mdLinha(String(t))}`).join("\n")}\n\\end{itemize}` : "—");
  return `\\section{Frameworks e hipóteses}
${L(l.integracao).length ? `\\subsection*{Leitura transversal}\n${mdTodos(l.integracao)}` : ""}
${L(l.hipoteses_diagnosticas).length ? `\\subsection*{Hipóteses diagnósticas}
{\\obs{Da mais sustentada para a menos sustentada.}}\\par
${L(l.hipoteses_diagnosticas).map((h, i) => `\\par\\medskip\\noindent{\\fsub\\nm{${i + 1}.}\\ ${mdLinha(String(h.hipotese ?? ""))}}${L(h.frameworks).length ? ` {\\obs{(${L(h.frameworks).map(tx).join(", ")})}}` : ""}\\par
\\begin{description}[leftmargin=1.2em,font=\\normalfont\\rot]
${h.sustentacao ? `\\item[Sustenta] ${mdLinha(String(h.sustentacao))}` : ""}
${h.contra ? `\\item[Contra ou falta] ${mdLinha(String(h.contra))}` : ""}
${h.o_que_confirmaria ? `\\item[Confirmaria ou descartaria] ${mdLinha(String(h.o_que_confirmaria))}` : ""}
\\end{description}`).join("\n")}` : ""}
${typeof pg === "object" && (pg.texto || L(pg.fatores_de_risco).length) ? `\\subsection*{Prognóstico}
${mdTodos(pg.texto)}
\\par\\noindent\\begin{tabular}{@{}*{3}{p{5.1cm}}@{}}
\\rot{Fatores de risco} & \\rot{Fatores de proteção} & \\rot{O que acompanhar}\\\\[2pt]
${[pg.fatores_de_risco, pg.fatores_de_protecao, pg.marcadores].map((v) => `\\begin{minipage}[t]{\\linewidth}\\raggedright\\small ${L(v).map((t) => `· ${mdLinha(String(t))}`).join("\\par ") || "—"}\\end{minipage}`).join(" & ")}\\\\
\\end{tabular}\\par` : ""}
${L(l.frameworks).map((f) => `\\subsection{${tx(f.nome ?? "Referencial")}}
${f.o_que_e ? `{\\obs{${mdLinha(String(f.o_que_e))}}}\\par\\smallskip` : ""}
${mdTodos(f.leitura)}
${L(f.achados).length ? `\\par\\smallskip{\\footnotesize\\begin{longtable}{@{}L{3.6cm} L{2.8cm} L{9cm}@{}}
\\toprule \\rot{Item} & \\rot{Nível} & \\rot{Evidência no material}\\\\\\midrule\\endhead
${L(f.achados).map((a) => `${tx(a.item)} & ${tx(a.nivel)} & ${mdLinha(String(a.evidencia ?? ""))}\\\\`).join("\n")}
\\bottomrule\\end{longtable}}` : ""}`).join("\n\n")}
${L(l.proximas).length && !L(l.juntas).length ? `\\subsection*{Para as próximas consultas}\n${lista(l.proximas)}` : ""}`;
}

/* ---------------- documento ---------------- */

function dataPorExtenso(d: Date): string {
  return d.toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Sao_Paulo" });
}

export function montarLatexWls(dados: DadosWls, pedido: PedidoWls, agora = new Date()): string {
  const itens = ITENS_WLS.filter((i) => pedido.itens.includes(i));
  const quer = (i: ItemWls) => itens.includes(i);
  const ctx = (g: GrupoWls): Ctx => ({ c: new Set(pedido.conteudo[g] ?? CONTEUDOS_WLS) });
  const escolhidas = [...new Set(pedido.consultas)].sort();
  const aslDe = new Map(dados.asl.filter((c) => c.asl).map((c) => [c.consulta, c]));
  const edlpDe = new Map(dados.edlp.filter((c) => c.edlp).map((c) => [c.consulta, c]));
  const l = (dados.leitura?.leitura as unknown as J) || null;
  const nConsAnalisadas = new Set([...aslDe.keys(), ...edlpDe.keys()]).size;
  const dataDa = (c: string) => aslDe.get(c)?.data || edlpDe.get(c)?.data || c;

  const corpo: string[] = [];
  if (quer("leitura") && l) corpo.push(secaoLeitura(l, Math.max(1, nConsAnalisadas)));
  if (quer("frameworks") && l?.frameworks) corpo.push(secaoFrameworks(l));
  const porConsulta = itens.filter((i) => i.startsWith("asl_") || i.startsWith("edlp_"));
  escolhidas.forEach((c, k) => {
    const a = aslDe.get(c)?.asl, e = edlpDe.get(c)?.edlp, partes: string[] = [];
    if (a) {
      const x = ctx("asl");
      if (quer("asl_sintese")) partes.push(aslSintese(a, x));
      if (quer("asl_percurso")) partes.push(aslPercurso(a, x));
      if (quer("asl_afeto")) partes.push(aslAfeto(a, x));
      if (quer("asl_dominios")) partes.push(aslDominios(a, x));
      if (quer("asl_referenciais")) partes.push(aslReferenciais(a, x));
    }
    if (e) {
      const x = ctx("edlp");
      if (quer("edlp_visao")) partes.push(edlpVisao(e, x));
      if (quer("edlp_indicadores")) partes.push(edlpIndicadores(e, x));
      if (quer("edlp_temas")) partes.push(edlpTemas(e, x));
      if (quer("edlp_mudou")) partes.push(edlpMudou(e, x));
      if (quer("edlp_limites")) partes.push(edlpLimites(e));
    }
    if (porConsulta.length && partes.length) corpo.push(`\\section{Consulta de ${tx(dataBr(dataDa(c)))}}
{\\rot{${k + 1}ª das consultas escolhidas · ${[a ? "ASL" : "", e ? "EDLP" : ""].filter(Boolean).join(" e ")}${a?.consulta?.vezes_de_fala ? ` · ${a.consulta.vezes_de_fala} vezes de fala` : ""}}}\\par\\medskip
${partes.join("\n\n")}`);
  });
  const csAsl = escolhidas.map((c) => aslDe.get(c)).filter((c): c is ConsultaAsl => !!c);
  const csEdlp = escolhidas.map((c) => edlpDe.get(c)).filter((c): c is ConsultaEdlp => !!c);
  if (quer("serie_asl") && csAsl.length > 1) corpo.push(serieAsl(csAsl, ctx("serie")));
  if (quer("serie_edlp") && csEdlp.length > 1) corpo.push(serieEdlp(csEdlp, ctx("serie")));

  const siglas = [...(itens.some((i) => i.startsWith("asl_") || i === "serie_asl") ? ["ASL"] : []), ...(itens.some((i) => i.startsWith("edlp_") || i === "serie_edlp") ? ["EDLP"] : []), ...(quer("leitura") || quer("frameworks") ? ["Leitura do caso"] : [])];
  const nomesItens = Object.values(GRUPOS_WLS).flatMap((g) => g.itens.filter(([k]) => itens.includes(k)).map(([k, n]) => (k.startsWith("asl_") ? `ASL: ${n}` : k.startsWith("edlp_") ? `EDLP: ${n}` : n)));
  const consCapa = escolhidas.map((c) => dataBr(dataDa(c)));
  const fonte = (extra = "") => `[Path=./,Extension=.ttf${extra}]`;
  return `\\documentclass[11pt,a4paper]{article}
\\usepackage[a4paper,top=2.5cm,bottom=2.4cm,left=2.2cm,right=2.2cm,headheight=14pt]{geometry}
\\usepackage{fontspec}
\\usepackage[brazilian]{babel}
% Fontes das páginas /asl e /edlp (Filete): Commissioner 300 nos títulos, Nunito Sans no texto, Mulish nos subtítulos,
% Lexend nos rótulos, Familjen Grotesk nos números (tabulares). Arquivos ao lado do .tex (FONTES_PDF_WLS).
\\directlua{luaotfload.add_fallback("wlsfb", {"file:FamiljenGrotesk-Regular.ttf:mode=node;", "file:DejaVuSans.ttf:mode=node;"})}
\\setmainfont{NunitoSans}${fonte(",UprightFont=*-Regular,BoldFont=*-Bold,ItalicFont=*-Italic,BoldItalicFont=*-BoldItalic,RawFeature={fallback=wlsfb}")}
\\newfontfamily\\ftit{Commissioner-Light}${fonte(",BoldFont=Commissioner-Regular,RawFeature={fallback=wlsfb}")}
\\newfontfamily\\fsub{Mulish-Medium}${fonte(",RawFeature={fallback=wlsfb}")}
\\newfontfamily\\frot{Lexend-Medium}${fonte(",LetterSpace=1,RawFeature={fallback=wlsfb}")}
\\newfontfamily\\fdisplay{Lexend-ExtraLight}${fonte(",LetterSpace=-6.5,RawFeature={fallback=wlsfb}")}
\\newfontfamily\\fmarcadr{LexendMarca-150}${fonte(",LetterSpace=-6.5")}
\\newfontfamily\\fnum{FamiljenGrotesk-Regular}${fonte(",BoldFont=FamiljenGrotesk-Medium,Numbers=Tabular,RawFeature={fallback=wlsfb}")}
\\setsansfont{Lexend-Medium}${fonte(",RawFeature={fallback=wlsfb}")}
\\setmonofont{FamiljenGrotesk-Regular}${fonte(",Numbers=Tabular")}
\\usepackage{microtype}
\\usepackage[table]{xcolor}
% Filete: branco e zinco; ametista só no destaque; valência terracota ↔ azul com cinza no meio; as três origens do EDLP.
\\definecolor{ink}{HTML}{18181B}\\definecolor{ink2}{HTML}{52525B}\\definecolor{ink3}{HTML}{71717A}
\\definecolor{line}{HTML}{E4E4E7}\\definecolor{line2}{HTML}{D4D4D8}\\definecolor{sup}{HTML}{FAFAFA}\\definecolor{sup2}{HTML}{F4F4F5}
\\definecolor{ac}{HTML}{6E3EAD}\\definecolor{ac2}{HTML}{F2EEF9}\\definecolor{ac3}{HTML}{C7B8E5}
\\definecolor{vneg}{HTML}{B24F37}\\definecolor{vpos}{HTML}{2F6FD6}\\definecolor{mid}{HTML}{D4D4D8}
\\definecolor{ocalc}{HTML}{00897B}\\definecolor{oasl}{HTML}{B07D00}\\definecolor{opont}{HTML}{D6457F}
\\color{ink}
\\usepackage{tikz}\\usetikzlibrary{arrows.meta,calc}
\\usepackage{booktabs,longtable,array}
\\arrayrulecolor{line2}\\setlength{\\heavyrulewidth}{0.5pt}\\setlength{\\lightrulewidth}{0.4pt}
\\newcolumntype{L}[1]{>{\\raggedright\\arraybackslash}p{#1}}
\\usepackage{enumitem}
\\setlist{itemsep=2pt,topsep=3pt}
\\setlist[itemize]{label={\\color{ink3}·},leftmargin=1.1em}
\\newlist{trechos}{itemize}{1}
\\setlist[trechos]{label={},leftmargin=1.2em,itemsep=3pt,topsep=4pt,font=\\itshape,before=\\small\\itshape\\color{ink2}}
\\usepackage{fancyhdr,lastpage}
\\usepackage{titlesec,needspace}
\\usepackage[hidelinks]{hyperref}
\\hypersetup{pdftitle={${tx(dados.nome)} — ${tx(siglas.join(" · "))}},pdfauthor={${tx(PROFISSIONAL.nome)}}}
\\setlength{\\parindent}{0pt}\\setlength{\\parskip}{0.5em}\\setlength{\\emergencystretch}{3em}\\tolerance=2000
\\linespread{1.08}\\makeatletter\\renewcommand{\\@pnumwidth}{2.2em}\\makeatother
% Títulos: Commissioner 300 com um filete fino embaixo da seção; subtítulos em Mulish.
\\titleformat{\\section}{\\Needspace{10\\baselineskip}\\ftit\\fontsize{24}{28}\\selectfont\\color{ink}}{}{0pt}{}[\\vspace{5pt}{\\color{line}\\titlerule[0.4pt]}]
\\titlespacing*{\\section}{0pt}{0pt}{10pt}
\\titleformat{\\subsection}{\\Needspace{9\\baselineskip}\\ftit\\fontsize{16.5}{20}\\selectfont\\color{ink}}{}{0pt}{}
\\titlespacing*{\\subsection}{0pt}{20pt}{6pt}
\\titleformat{\\subsubsection}{\\Needspace{7\\baselineskip}\\fsub\\normalsize\\color{ink}}{}{0pt}{}
\\titlespacing*{\\subsubsection}{0pt}{14pt}{3pt}
\\titleformat{\\paragraph}[hang]{\\Needspace{5\\baselineskip}\\fsub\\normalsize\\color{ink}}{}{0pt}{}
\\titlespacing*{\\paragraph}{0pt}{10pt}{0pt}
\\setcounter{secnumdepth}{0}\\setcounter{tocdepth}{2}
\\newcommand{\\nm}[1]{{\\fnum #1}}
\\newcommand{\\rot}[1]{{\\leavevmode\\frot\\footnotesize\\color{ink2}#1}}
\\newcommand{\\obs}[1]{{\\small\\color{ink2}#1}}
\\newcommand{\\grande}[2]{\\mbox{{\\fnum\\fontsize{19}{22}\\selectfont #1}\\,\\rot{#2}}}
% O que é cada medida: texto fixo da página, recuado, com o filete fino à esquerda.
\\newenvironment{explica}[1]{\\par\\smallskip\\begin{list}{}{\\leftmargin=11pt\\rightmargin=0pt\\topsep=0pt\\parsep=4pt}\\item[]\\small\\color{ink2}\\rot{\\color{ink}#1}\\par}{\\end{list}\\par\\smallskip}
\\newcommand{\\indicador}[3]{\\par\\bigskip\\Needspace{8\\baselineskip}\\noindent{\\color{line}\\rule{\\linewidth}{0.4pt}}\\par\\nopagebreak\\noindent{\\fnum\\color{ink3}#1}\\hspace{8pt}{\\fsub\\large #2}\\hfill{\\footnotesize #3}\\par\\nopagebreak\\smallskip}
\\pagestyle{fancy}\\fancyhf{}
\\renewcommand{\\headrulewidth}{0.4pt}\\renewcommand{\\headrule}{\\color{line}\\hrule height\\headrulewidth}
\\fancyhead[L]{\\rot{${tx(dados.nome)} — ${tx(siglas.join(" · "))}}}
\\fancyhead[R]{\\rot{${tx(PROFISSIONAL.nome)} · ${tx(PROFISSIONAL.crm)}}}
\\fancyfoot[C]{\\rot{\\color{ink3}Página \\nm{\\thepage} de \\nm{\\pageref*{LastPage}}}}
\\begin{document}
\\begin{titlepage}
\\vspace*{3.2cm}
{\\frot\\small\\color{ink2}${tx(siglas.join(" · "))}}\\par\\vspace{0.7cm}
{\\ftit\\fontsize{36}{42}\\selectfont\\color{ink}${tx(dados.nome)}}\\par\\vspace{0.5cm}
{\\ftit\\Large\\color{ink2}Análise linguística das consultas}\\par\\vspace{1.4cm}
{\\color{line}\\rule{\\linewidth}{0.4pt}}\\par\\vspace{0.6cm}
{\\small
\\begin{tabular}{@{}l L{13cm}@{}}
\\rot{Consultas} & ${consCapa.length ? consCapa.map((d) => nm(d)).join(", ") : "—"}\\\\[5pt]
\\rot{Seções} & ${nomesItens.map(tx).join(", ")}\\\\
\\end{tabular}}
\\vfill
{\\fdisplay\\large\\color{ink}{\\fmarcadr\\color{ink2}Dr.} ${tx(PROFISSIONAL.nome.replace(/^Dr\.\s*/, ""))}}\\par
{\\rot{${tx(PROFISSIONAL.titulo)} · ${tx(PROFISSIONAL.crm)}}}\\par\\vspace{0.3cm}
{\\rot{${tx(dataPorExtenso(agora))}}}
\\end{titlepage}
${corpo.length > 1 ? "{\\fsub\\tableofcontents}\\newpage" : ""}
${corpo.join("\n\n\\clearpage\n")}
\\end{document}
`;
}

export function nomeArquivoWls(slug: string, agora = new Date(), ext = "pdf"): string {
  const d = agora.toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
  return `${slug}_ASL-EDLP_${d}.${ext}`;
}
