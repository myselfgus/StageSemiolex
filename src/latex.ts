/**
 * Documento LaTeX do painel: capa (paciente, profissional, CRM, data), uma seção por aba
 * escolhida e gráficos em TikZ desenhados a partir das mesmas linhas da página. Fontes e cores
 * são as da página (tipografia.css, superficie.css, c1–c8); os arquivos das fontes vão junto na
 * compilação (FONTES_PDF, em public/fontes-pdf/). Compilado com LuaLaTeX no LatexContainer.
 */
import type { PainelPaciente } from "./dados";
import type { Registro } from "./leitura";
import type { Temas } from "./temas";
import type { Molde } from "./quadros";
import type { Bloco, Roteiro } from "./roteiro";
import type { LasPaciente } from "./las";
import { cartaoDirecao, rotuloLas, secaoEdl, secaoEdlLongo, secaoLas, secaoLasLongo, type ContextoLas } from "./latexLas";

export const ABAS = ["geral", "las", "edl", "las_longo", "edl_longo", "grafo", "eventos", "clusters", "fluxos", "evolucao", "leitura", "frameworks"] as const;
export type Aba = (typeof ABAS)[number];
export const NOME_ABA: Record<Aba, string> = {
  geral: "Visão geral", las: "Leitura da linguagem", edl: "Estudo Dimensional da Linguagem", las_longo: "Leitura da linguagem ao longo das consultas", edl_longo: "Estudo Dimensional ao longo das consultas", grafo: "Grafo em movimento", eventos: "Eventos", clusters: "Clusters", fluxos: "Fluxos e caminhos",
  evolucao: "Evolução", leitura: "Leitura do caso", frameworks: "Frameworks e hipóteses",
};

export const PROFISSIONAL = { nome: "Dr. Gustavo Mendes e Silva", titulo: "Médico psiquiatra", crm: "CRM 218133/SP" };

type L = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/* ---------------- utilitários ---------------- */

const ESC: Record<string, string> = {
  "\\": "\\textbackslash{}", "{": "\\{", "}": "\\}", "$": "\\$", "&": "\\&", "#": "\\#", "^": "\\textasciicircum{}",
  "_": "\\_\\allowbreak{}", "%": "\\%", "~": "\\textasciitilde{}", "<": "\\textless{}", ">": "\\textgreater{}", "|": "\\textbar{}",
};
/** Texto comum para LaTeX. */
export function tx(v: unknown): string {
  if (v === null || v === undefined) return "—";
  return String(v)
    .replace(/(^|[\s(\[{\u201C])'/g, "$1\u2018")
    .replace(/'/g, "\u2019")
    .replace(/"([^"\n]*)"/g, "\u201C$1\u201D")
    .replace(/"/g, "\u201D")
    .replace(/[\\{}$&#^_%~<>|]/g, (c) => ESC[c])
    .replace(/\r?\n/g, " ");
}
const num = (v: unknown, casas = 2) => (v === null || v === undefined || Number.isNaN(Number(v)) ? "—" : Number(v).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas }));
const sgn = (v: unknown) => (Number(v) > 0 ? "+" : "") + num(v);
const nfi = (v: unknown) => (v === null || v === undefined ? "—" : Number(v).toLocaleString("pt-BR"));
const f3 = (x: number) => (Math.round(x * 1000) / 1000).toString();
const pct = (v: number) => Math.max(0, Math.min(100, Math.round(v * 100)));
const paras = (arr: unknown) => ((arr as string[]) || []).map((p) => tx(p)).join("\n\n");
const itens = (arr: unknown) => {
  const a = (arr as string[]) || [];
  return a.length ? `\\begin{itemize}\n${a.map((t) => `  \\item ${tx(t)}`).join("\n")}\n\\end{itemize}` : "";
};

/** Cores do painel (modo claro). */
const CORES = ["1d6a63", "b24f37", "2d5b8a", "8a6d12", "6c3f8f", "a2582c", "4b5d8f", "2e7d4f"];
const cor = (i: number) => `c${(i % CORES.length) + 1}`;

const DIMS: { k: string; l: string; bi?: boolean }[] = [
  { k: "emotional_intensity", l: "Intensidade emocional" }, { k: "affective_valence", l: "Valência afetiva", bi: true },
  { k: "arousal_level", l: "Ativação" }, { k: "agency", l: "Agência" }, { k: "certainty", l: "Certeza" },
  { k: "coherence", l: "Coerência" }, { k: "cognitive_complexity", l: "Complexidade cognitiva" },
  { k: "abstraction_level", l: "Abstração" }, { k: "semantic_centrality", l: "Centralidade semântica" },
  { k: "relational_density", l: "Densidade relacional" }, { k: "temporal_significance", l: "Relevância temporal" },
  { k: "novelty_score", l: "Novidade" },
];

function dataPorExtenso(d: Date): string {
  return d.toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Sao_Paulo" });
}

/* ---------------- gráficos (TikZ) ---------------- */

const LARG = 16; // cm

function clustersDa(p: PainelPaciente, c: string) {
  return p.clusters.filter((r: L) => r.consulta === c).sort((a: L, b: L) => a.numero - b.numero) as L[];
}
function eventosDa(p: PainelPaciente, c: string) {
  return (p.eventos.filter((r: L) => r.consulta === c) as L[]).sort((a, b) => a.ordem - b.ordem);
}
function corDoCluster(cl: L[]) {
  const m: Record<string, string> = {};
  cl.forEach((r, i) => { m[r.cluster_id] = cor(i); });
  return m;
}

function graficoValencia(ev: L[], cc: Record<string, string>): string {
  const H = 6, x0 = 1.1, x1 = LARG - 0.2, n = Math.max(1, ev.length);
  const X = (i: number) => x0 + ((i - 0.5) / n) * (x1 - x0);
  const Y = (v: number) => ((Number(v) + 1) / 2) * H;
  const out: string[] = ["\\begin{tikzpicture}[x=1cm,y=1cm]"];
  for (const t of [-1, -0.5, 0, 0.5, 1]) {
    out.push(`\\draw[${t === 0 ? "cref,dashed" : "cgrid"},line width=0.4pt] (${x0},${f3(Y(t))}) -- (${x1},${f3(Y(t))});`);
    out.push(`\\node[anchor=east,font=\\scriptsize,text=cmuted] at (${x0 - 0.1},${f3(Y(t))}) {${t === 0 ? "0" : tx(sgn(t))}};`);
  }
  const step = Math.max(1, Math.ceil(n / 18));
  ev.forEach((e, i) => { if (i % step === 0) out.push(`\\node[anchor=north,font=\\scriptsize,text=cmuted] at (${f3(X(i + 1))},-0.1) {E${e.ordem}};`); });
  if (ev.length > 1) out.push(`\\draw[cmid,line width=0.5pt,line join=round] ${ev.map((e, i) => `(${f3(X(i + 1))},${f3(Y(e.affective_valence))})`).join(" -- ")};`);
  ev.forEach((e, i) => {
    const r = 0.09 + Number(e.emotional_intensity || 0) * 0.18;
    out.push(`\\fill[${cc[e.cluster] || "cmid"},fill opacity=0.85,draw=white,line width=0.3pt] (${f3(X(i + 1))},${f3(Y(e.affective_valence))}) circle (${f3(r)});`);
  });
  out.push("\\end{tikzpicture}");
  return out.join("\n");
}

function legendaClusters(cl: L[], cc: Record<string, string>): string {
  return cl.map((c) => `\\mbox{\\textcolor{${cc[c.cluster_id]}}{\\large$\\bullet$}\\,${c.numero}. ${tx(c.nome)}}`).join("\\quad ");
}

function mapaDeCalor(ev: L[]): string {
  const ml = 3.6, ch = 0.42, n = Math.max(1, ev.length), cw = (LARG - ml) / n;
  const out: string[] = ["\\begin{tikzpicture}[x=1cm,y=1cm]"];
  const top = DIMS.length * ch;
  DIMS.forEach((d, j) => {
    const y = top - (j + 1) * ch;
    out.push(`\\node[anchor=east,font=\\scriptsize,text=cmuted] at (${f3(ml - 0.1)},${f3(y + ch / 2)}) {${tx(d.l)}};`);
    ev.forEach((e, i) => {
      const v = Number(e[d.k] ?? 0);
      const fill = d.bi ? (v < 0 ? `ccrit!${pct(-v)}!white` : `c1!${pct(v)}!white`) : `c1!${pct(v)}!white`;
      out.push(`\\fill[${fill}] (${f3(ml + i * cw + 0.02)},${f3(y + 0.02)}) rectangle (${f3(ml + (i + 1) * cw - 0.02)},${f3(y + ch - 0.02)});`);
    });
  });
  const step = cw < 0.5 ? 2 : 1;
  ev.forEach((e, i) => { if (i % step === 0) out.push(`\\node[anchor=south,font=\\tiny,text=cmuted] at (${f3(ml + i * cw + cw / 2)},${f3(top + 0.02)}) {E${e.ordem}};`); });
  out.push("\\end{tikzpicture}");
  return out.join("\n");
}

function redeClusters(cl: L[], ar: L[], cc: Record<string, string>): string {
  const W = LARG, H = 9, R = Math.min(W, H) / 2 - 1.1, cx = W / 2, cy = H / 2;
  const maxN = Math.max(1, ...cl.map((c) => Number(c.n_eventos)));
  const pos: Record<string, { x: number; y: number; r: number; c: L }> = {};
  cl.forEach((c, i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / Math.max(1, cl.length);
    pos[c.cluster_id] = { x: cx + R * Math.cos(a), y: cy - R * Math.sin(a), r: 0.3 + 0.45 * Math.sqrt(Number(c.n_eventos) / maxN), c };
  });
  const pesos = ar.map((a) => Number(a.peso));
  const pmin = Math.min(...pesos, 0), pmax = Math.max(...pesos, 1);
  const lw = (p: number) => 0.6 + ((p - pmin) / Math.max(0.0001, pmax - pmin)) * 1.8;
  const out: string[] = ["\\begin{tikzpicture}[x=1cm,y=1cm,>={Stealth[length=2.2mm]}]"];
  cl.forEach((c) => {
    const p = pos[c.cluster_id];
    out.push(`\\node[circle,minimum size=${f3(p.r * 2)}cm,inner sep=0pt,fill=${cc[c.cluster_id]},draw=cfg,line width=0.8pt${c.tipo === "atrito" ? ",dash pattern=on 2pt off 1.5pt" : ""},text=white,font=\\bfseries\\small] (n${c.numero}) at (${f3(p.x)},${f3(p.y)}) {${c.numero}};`);
  });
  ar.filter((a) => pos[a.origem] && pos[a.destino]).forEach((a) => {
    out.push(`\\draw[->,${cc[a.origem]},draw opacity=0.65,line width=${f3(lw(Number(a.peso)))}pt,bend left=14] (n${pos[a.origem].c.numero}) to (n${pos[a.destino].c.numero});`);
  });
  out.push("\\end{tikzpicture}");
  return out.join("\n");
}

function barras(rows: L[], rotulo: string, valor: string): string {
  return rows.slice().sort((a, b) => Number(b[valor]) - Number(a[valor])).map((r) => {
    const v = Math.max(0, Math.min(1, Number(r[valor]) || 0));
    return `\\noindent\\begin{minipage}{\\linewidth}{\\small ${tx(r[rotulo])}\\hfill ${num(r[valor])}}\\\\[1pt]\\tikz{\\fill[cgrid,rounded corners=1.5pt] (0,0) rectangle (\\linewidth,0.22); \\fill[c1,rounded corners=1.5pt] (0,0) rectangle (${f3(v)}\\linewidth,0.22);}\\end{minipage}\\par\\medskip`;
  }).join("\n");
}

function linhasEvolucao(p: PainelPaciente, cons: string[], rot: (c: string) => string): string {
  const EVO = [{ k: "v1", l: "Valência" }, { k: "v2", l: "Ativação" }, { k: "v9", l: "Agência" }, { k: "v3", l: "Coerência" }];
  const H = 6, x0 = 1.1, x1 = LARG - 3.2;
  const X = (i: number) => (cons.length === 1 ? (x0 + x1) / 2 : x0 + 0.4 + (i / (cons.length - 1)) * (x1 - x0 - 0.8));
  const Y = (v: number) => ((v + 1) / 2) * H;
  const val = (c: string, k: string) => { const r = p.dimensoes.find((d: L) => d.consulta === c && d.chave === k) as L | undefined; return r && r.valor != null ? Number(r.valor) : null; };
  const out: string[] = ["\\begin{tikzpicture}[x=1cm,y=1cm]"];
  for (const t of [-1, -0.5, 0, 0.5, 1]) {
    out.push(`\\draw[${t === 0 ? "cref,dashed" : "cgrid"},line width=0.4pt] (${x0},${f3(Y(t))}) -- (${x1 + 0.3},${f3(Y(t))});`);
    out.push(`\\node[anchor=east,font=\\scriptsize,text=cmuted] at (${x0 - 0.1},${f3(Y(t))}) {${t === 0 ? "0" : tx(sgn(t))}};`);
  }
  cons.forEach((c, i) => out.push(`\\node[anchor=north,font=\\scriptsize,text=cmuted] at (${f3(X(i))},-0.1) {${tx(rot(c))}};`));
  const fins: { y: number; t: string; c: string }[] = [];
  EVO.forEach((s, j) => {
    const pts = cons.map((c, i) => ({ i, v: val(c, s.k) })).filter((q) => q.v !== null) as { i: number; v: number }[];
    if (pts.length > 1) out.push(`\\draw[${cor(j)},line width=1.4pt,line cap=round,line join=round] ${pts.map((q) => `(${f3(X(q.i))},${f3(Y(q.v))})`).join(" -- ")};`);
    pts.forEach((q) => out.push(`\\fill[${cor(j)}] (${f3(X(q.i))},${f3(Y(q.v))}) circle (0.07);`));
    const u = pts[pts.length - 1];
    if (u) fins.push({ y: Y(u.v), t: `${s.l} ${s.k === "v1" ? sgn(u.v) : num(u.v)}`, c: cor(j) });
  });
  fins.sort((a, b) => a.y - b.y);
  for (let i = 1; i < fins.length; i++) if (fins[i].y - fins[i - 1].y < 0.38) fins[i].y = fins[i - 1].y + 0.38;
  fins.forEach((f) => out.push(`\\node[anchor=west,font=\\scriptsize,text=${f.c}] at (${f3(x1 + 0.35)},${f3(f.y)}) {${tx(f.t)}};`));
  out.push("\\end{tikzpicture}");
  return out.join("\n");
}

function barrasTemporais(p: PainelPaciente, cons: string[], rot: (c: string) => string): string {
  const H = 5, x0 = 1.1, x1 = LARG - 0.3, keys = ["v5_passado", "v5_presente", "v5_futuro"];
  const banda = (x1 - x0) / Math.max(1, cons.length), bw = Math.min(1.6, banda * 0.55);
  const out: string[] = ["\\begin{tikzpicture}[x=1cm,y=1cm]"];
  for (const t of [0, 0.25, 0.5, 0.75, 1]) {
    out.push(`\\draw[cgrid,line width=0.4pt] (${x0},${f3(t * H)}) -- (${x1},${f3(t * H)});`);
    out.push(`\\node[anchor=east,font=\\scriptsize,text=cmuted] at (${x0 - 0.1},${f3(t * H)}) {${Math.round(t * 100)}\\%};`);
  }
  cons.forEach((c, i) => {
    const xc = x0 + banda * (i + 0.5);
    let acc = 0;
    keys.forEach((k, j) => {
      const r = p.dimensoes.find((d: L) => d.consulta === c && d.chave === k) as L | undefined;
      const v = r && r.valor != null ? Number(r.valor) : 0;
      out.push(`\\fill[${cor(j)}] (${f3(xc - bw / 2)},${f3(acc * H)}) rectangle (${f3(xc + bw / 2)},${f3((acc + v) * H)});`);
      acc += v;
    });
    out.push(`\\node[anchor=north,font=\\scriptsize,text=cmuted] at (${f3(xc)},-0.1) {${tx(rot(c))}};`);
  });
  out.push("\\end{tikzpicture}");
  return out.join("\n");
}

/* ---------------- seções ---------------- */

function secaoGeral(p: PainelPaciente, cons: string[], rot: (c: string) => string, las?: LasPaciente | null): string {
  const partes = [`\\section{${NOME_ABA.geral}}`];
  for (const c of cons) {
    const r = p.consultas.find((x: L) => x.consulta === c) as L;
    const ev = eventosDa(p, c), cl = clustersDa(p, c), cc = corDoCluster(cl);
    const pos = ev.filter((e) => Number(e.affective_valence) > 0).length;
    partes.push(`\\subsection{${tx(r.rotulo)} · ${tx(r.data)}}`);
    partes.push(`Na ${tx(r.rotulo)} (${tx(r.data)}), \\textbf{${pos}} dos \\textbf{${ev.length}} eventos extraídos pelo GEM têm valência afetiva positiva.\n`);
    partes.push(`\\begin{center}\\small\\begin{tabular}{@{}lr@{\\qquad}lr@{\\qquad}lr@{}}\\toprule
Turnos do paciente & ${nfi(r.turnos)} & Palavras do paciente & ${nfi(r.palavras)} & Palavras por turno & ${num(r.palavras_por_turno, 1)}\\\\
Eventos & ${nfi(r.eventos)} & Clusters & ${nfi(r.clusters)} & Fluxos diagnósticos & ${nfi(r.fluxos)}\\\\
Caminhos emergenáveis & ${nfi(r.caminhos)} & & & & \\\\\\bottomrule\\end{tabular}\\end{center}`);
    partes.push(`\\subsubsection*{Valência afetiva ao longo da consulta}
{\\footnotesize\\color{cmuted} Cada ponto é um evento, na ordem em que aparece na transcrição, na cor do cluster a que pertence; o tamanho é a intensidade emocional. A transcrição não tem marcação de tempo, então o eixo é a ordem dos eventos.}\\par\\smallskip
\\begin{center}${graficoValencia(ev, cc)}\\end{center}
{\\footnotesize ${legendaClusters(cl, cc)}}`);
    const lc = las?.consultas.find((x) => x.consulta === c);
    if (lc?.las) partes.push(cartaoDirecao(lc.las as L));
  }
  return partes.join("\n\n");
}

function secaoEventos(p: PainelPaciente, cons: string[]): string {
  const partes = [`\\section{${NOME_ABA.eventos}}`];
  for (const c of cons) {
    const r = p.consultas.find((x: L) => x.consulta === c) as L;
    const ev = eventosDa(p, c);
    partes.push(`\\subsection{${tx(r.rotulo)} · ${tx(r.data)}}`);
    partes.push(`\\subsubsection*{Perfil dimensional dos eventos}
{\\footnotesize\\color{cmuted} Linhas: as doze propriedades de cada evento. Colunas: os eventos na ordem da consulta. Nas propriedades de 0 a 1, cor mais forte é valor mais alto; valência vai do vermelho (negativo) à cor de destaque (positivo). Cada valor combina a dimensão global da VDLP da consulta (30\\%) com a estimativa feita para o trecho (70\\%).}\\par\\smallskip
\\begin{center}${mapaDeCalor(ev)}\\end{center}`);
    partes.push(`\\subsubsection*{Todos os eventos}
{\\footnotesize
\\begin{longtable}{@{}r L{2.9cm} L{2.6cm} L{1.8cm} r r L{4.0cm}@{}}
\\toprule Nº & Evento & Cluster & Emoção dominante & Valência & Agência & Fala\\\\\\midrule\\endhead
${ev.map((e) => `${e.ordem} & ${tx(e.nome ?? e.event_id)} & ${tx(e.cluster_nome)} & ${tx(e.dominant_emotion)} & ${tx(sgn(e.affective_valence))} & ${num(e.agency)} & \\textit{${tx(e.literal_text)}}\\\\`).join("\n")}
\\bottomrule\\end{longtable}}`);
  }
  return partes.join("\n\n");
}

function secaoClusters(p: PainelPaciente, cons: string[]): string {
  const partes = [`\\section{${NOME_ABA.clusters}}`];
  for (const c of cons) {
    const r = p.consultas.find((x: L) => x.consulta === c) as L;
    const cl = clustersDa(p, c), cc = corDoCluster(cl), ar = p.arestas.filter((a: L) => a.consulta === c) as L[];
    partes.push(`\\subsection{${tx(r.rotulo)} · ${tx(r.data)}}`);
    partes.push(`\\subsubsection*{Relações entre clusters}
{\\footnotesize\\color{cmuted} Cada círculo é um cluster, numerado como na lista abaixo; o tamanho é o número de eventos. Contorno cheio é cluster de alavancagem (recurso); tracejado é cluster de atrito (fonte de sofrimento). As setas são as ligações declaradas no GEM; a espessura é a força causal.}\\par\\smallskip
\\begin{center}${redeClusters(cl, ar, cc)}\\end{center}`);
    partes.push(`\\subsubsection*{Clusters}
\\begin{description}[style=nextline,leftmargin=1.2em,font=\\normalfont\\bfseries]
${cl.map((k) => `\\item[{\\textcolor{${cc[k.cluster_id]}}{$\\bullet$} ${k.numero}. ${tx(k.nome)} {\\normalfont\\small\\color{cmuted}(${tx(k.tipo)})}}] {\\small ${nfi(k.n_eventos)} evento(s): ${tx(k.eventos)}.\\\\ Centralidade ${num(k.semantic_centrality)} · densidade ${num(k.relational_density)} · coerência ${num(k.coherence)}.\\\\ HiTOP: ${tx(k.hitop)}.}`).join("\n")}
\\end{description}`);
  }
  return partes.join("\n\n");
}

function secaoFluxos(p: PainelPaciente, cons: string[]): string {
  const partes = [`\\section{${NOME_ABA.fluxos}}`];
  for (const c of cons) {
    const r = p.consultas.find((x: L) => x.consulta === c) as L;
    const fl = p.fluxos.filter((x: L) => x.consulta === c) as L[];
    const ep = p.caminhos.filter((x: L) => x.consulta === c && !String(x.pathway_id).startsWith("INSIGHT")) as L[];
    const ins = p.caminhos.filter((x: L) => x.consulta === c && String(x.pathway_id).startsWith("INSIGHT")) as L[];
    partes.push(`\\subsection{${tx(r.rotulo)} · ${tx(r.data)}}`);
    partes.push(`\\subsubsection*{Fluxos diagnósticos}
{\\footnotesize\\color{cmuted} O que emergiu: trajetórias que ligam eventos a clusters, com a força causal atribuída (0 a 1).}\\par\\smallskip
${barras(fl, "titulo", "causal_strength")}
\\begin{description}[style=nextline,leftmargin=1.2em,font=\\normalfont\\bfseries]
${fl.map((f) => `\\item[{${tx(f.titulo)}}] ${tx(f.descricao)}\\\\{\\small\\color{cmuted} Eventos: ${tx(f.eventos)} · Clusters: ${tx(f.clusters)} · direção: ${tx(f.direcao)} · valência ${tx(sgn(f.v1_valencia))} · agência ${num(f.v9_agencia)} · social ${num(f.v7_social)}${f.narrative ? `\\\\ ${tx(f.narrative)}` : ""}}`).join("\n")}
\\end{description}`);
    partes.push(`\\subsubsection*{Caminhos emergenáveis}
{\\footnotesize\\color{cmuted} O que pode emergir: como a energia de um cluster de atrito pode ser levada a um cluster de alavancagem. O potencial é viabilidade × impacto (0 a 1).}\\par\\smallskip
${barras(ep, "titulo", "potencial")}
\\begin{description}[style=nextline,leftmargin=1.2em,font=\\normalfont\\bfseries]
${ep.map((q) => `\\item[{${tx(q.titulo)}}] ${tx(q.descricao)}\\\\{\\small\\color{cmuted} Atrito: ${tx(q.clusters_atrito)} · alavancagem: ${tx(q.clusters_alavanca)} · eventos-chave: ${tx(q.eventos_chave)}}\\\\{\\small Condições necessárias: ${tx(q.condicoes)}}`).join("\n")}
\\end{description}`);
    if (ins.length) partes.push(`\\subsubsection*{Insights do GEM}\n${itens(ins.map((x) => x.descricao))}`);
  }
  return partes.join("\n\n");
}

function secaoEvolucao(p: PainelPaciente, cons: string[], rot: (c: string) => string): string {
  const fmt = (r: L, v: unknown) => v == null ? "—" : r.escala === "contagem" ? nfi(v) : r.escala === "palavras" ? num(v, 2)
    : r.escala === "proporção" ? `${num(Number(v) * 100, 2)}\\%` : r.escala === "-1 a +1" ? tx(sgn(v)) : num(v, 3);
  const linhas: Record<string, L> = {};
  (p.dimensoes as L[]).filter((d) => cons.includes(d.consulta)).forEach((d) => {
    const o = linhas[d.chave] || (linhas[d.chave] = { chave: d.chave, grupo: d.grupo, dimensao: d.dimensao, escala: d.escala, vals: {} });
    o.vals[d.consulta] = d.valor;
  });
  const n = cons.length;
  return `\\section{${NOME_ABA.evolucao}}
\\subsection*{Valência, ativação, agência e coerência}
{\\footnotesize\\color{cmuted} Quatro dimensões da VDLP ${n === 1 ? "na consulta" : `nas ${n} consultas`}. Valência vai de −1 a +1; as outras, de 0 a 1.}\\par\\smallskip
\\begin{center}${linhasEvolucao(p, cons, rot)}\\end{center}
\\subsection*{Orientação temporal}
{\\footnotesize\\color{cmuted} Distribuição dos tempos verbais da fala do paciente (v5): passado, presente e futuro somam 1.}\\par\\smallskip
\\begin{center}${barrasTemporais(p, cons, rot)}\\\\[2pt]
{\\footnotesize\\textcolor{c1}{\\rule{0.7em}{0.7em}}~Passado\\quad\\textcolor{c2}{\\rule{0.7em}{0.7em}}~Presente\\quad\\textcolor{c3}{\\rule{0.7em}{0.7em}}~Futuro}\\end{center}
\\subsection*{Todas as dimensões e métricas}
{\\footnotesize\\color{cmuted} VDLP: as quinze dimensões calculadas a partir da ASL. ASL: métricas contadas diretamente na fala do paciente.}\\par\\smallskip
{\\footnotesize
\\begin{longtable}{@{}l L{4.6cm} ${"r".repeat(n)} l@{}}
\\toprule Origem & Dimensão & ${cons.map((c) => tx(rot(c))).join(" & ")} & Escala\\\\\\midrule\\endhead
${Object.values(linhas).map((r) => `${tx(r.grupo)} & ${tx(r.dimensao)} & ${cons.map((c) => fmt(r, r.vals[c])).join(" & ")} & ${tx(r.escala)}\\\\`).join("\n")}
\\bottomrule\\end{longtable}}`;
}

const NOTACAO = `Notação: 1.E2 é o evento E2 da 1ª consulta, 2.F1 o fluxo F1 da 2ª e 3.P2 o caminho emergenável 2 da 3ª. Os eventos estão listados por consulta na seção Eventos; fluxos e caminhos, em Fluxos e caminhos.`;

/** Diagrama "Temas ao longo das consultas": colunas por consulta, caixas por cluster, ligações por semelhança. */
function diagramaTemas(t: Temas): string {
  if (!t || t.consultas.length < 2 || !t.clusters.length) return "";
  const colW = 5.0, bw = 3.6, passo = 1.5;
  const pos: Record<string, { x: number; y: number }> = {};
  const nos: string[] = [];
  t.consultas.forEach((c, i) => {
    nos.push(`\\node[anchor=south west,font=\\sffamily\\scriptsize,text=cmuted] at (${f3(i * colW)},0.15) {${tx(c.rotulo)} · ${tx(c.data)}};`);
    t.clusters.filter((k) => k.consulta === c.consulta).forEach((k, j) => {
      const x = i * colW, y = -(j * passo) - 0.65;
      pos[k.id] = { x, y };
      const cor = k.tipo === "alavancagem" ? "c1" : "c2";
      nos.push(`\\node[anchor=west,draw=${cor}!55,fill=${cor}!7,rounded corners=2pt,line width=0.5pt,text width=${bw - 0.2}cm,minimum height=1.15cm,inner sep=3pt,align=flush left,font=\\scriptsize] (n${Object.keys(pos).length}) at (${f3(x)},${f3(y)}) {\\textbf{${tx(k.nome)}}\\\\{\\color{cmuted}${k.n_eventos} evento${k.n_eventos === 1 ? "" : "s"}}};`);
      nos.push(`\\fill[${cor}] (${f3(x)},${f3(y - 0.575)}) rectangle (${f3(x + 0.07)},${f3(y + 0.575)});`);
    });
  });
  const lim = t.limiar || 0.785;
  const linhas = t.ligacoes.map((l) => {
    const a = pos[l.de], b = pos[l.para];
    if (!a || !b) return "";
    const f = Math.max(0, Math.min(1, (l.semelhanca - lim) / (t.amplitude || 0.07)));
    return `\\draw[cmid,line width=${f3(0.5 + f * 2.6)}pt,opacity=${f3(0.35 + f * 0.5)}] (${f3(a.x + bw)},${f3(a.y)}) .. controls (${f3(a.x + bw + 0.35)},${f3(a.y)}) and (${f3(b.x - 0.35)},${f3(b.y)}) .. (${f3(b.x)},${f3(b.y)});`;
  }).filter(Boolean);
  const largura = t.consultas.length * colW - (colW - bw);
  const escala = largura > 16.4 ? `\\resizebox{\\linewidth}{!}{` : "{";
  return `\\subsection*{Temas ao longo das consultas}
{\\small\\color{cmuted} Cada coluna é uma consulta e cada caixa, um cluster do GEM dela (borda vermelha: atrito; verde: alavancagem). As linhas ligam temas de consultas seguidas que tratam do mesmo assunto, mesmo com outro nome; quanto mais grossa, mais parecidos. A semelhança é calculada por embeddings (${tx(t.modelo.replace(/^@cf\//, ""))}, Workers AI) do nome do cluster e dos resumos dos eventos dele.}\\par\\medskip
\\begin{center}${escala}\\begin{tikzpicture}
${linhas.join("\n")}
${nos.join("\n")}
\\end{tikzpicture}}\\end{center}`;
}

const REFS_TEX: [string, RegExp][] = [["RDoC", /rdoc/i], ["HiTOP", /hitop/i], ["Big Five", /big\s*five|big5/i], ["PERMA", /perma/i], ["WHODAS 2.0", /whodas/i], ["Teoria de redes", /rede/i]];
const refDeTex = (s: string) => { const pre = String(s).split(/\s+[—–]\s+|:\s/)[0]; const r = REFS_TEX.find(([, re]) => re.test(pre)); return r ? r[0] : null; };
function faixaTex(escala: unknown, vals: (number | null)[]): [number, number] {
  const m = /(-?\d+(?:[.,]\d+)?)\s*a\s*\+?(-?\d+(?:[.,]\d+)?)/.exec(String(escala || ""));
  if (m) return [Number(m[1].replace(",", ".")), Number(m[2].replace(",", "."))];
  const v = vals.filter((x) => x != null) as number[]; const lo = Math.min(...v), hi = Math.max(...v); return lo === hi ? [lo - 1, hi + 1] : [lo, hi];
}

/** As dimensões da VDLP que mais mudaram entre a primeira e a última consulta, em minigráficos. */
// Fora do documento desde 10/11: os minigráficos de dimensões não entram mais na Leitura do caso.
export function mudancasTex(p: PainelPaciente): string {
  const cons = (p.consultas as L[]).map((c) => String(c.consulta));
  if (cons.length < 2) return "";
  const dims = p.dimensoes as L[];
  const chaves = [...new Set(dims.filter((d) => d.grupo === "VDLP").map((d) => String(d.chave)))];
  const series = chaves.map((k) => {
    const rows = dims.filter((d) => d.chave === k);
    const vals = cons.map((c) => { const r = rows.find((d) => d.consulta === c); return r && r.valor != null ? Number(r.valor) : null; });
    const [lo, hi] = faixaTex(rows[0]?.escala, vals);
    const a = vals[0], b = vals[vals.length - 1];
    return { k, nome: String(rows[0]?.dimensao ?? k), vals, lo, hi, delta: a != null && b != null ? (b - a) / (hi - lo || 1) : 0, ok: a != null && b != null };
  }).filter((s) => s.ok).sort((x, y) => Math.abs(y.delta) - Math.abs(x.delta)).slice(0, 4);
  if (!series.length) return "";
  const w = 3.5, h = 1.1, gap = 0.6;
  const partes = series.map((s, j) => {
    const x0 = j * (w + gap); const n = s.vals.length;
    const X = (i: number) => x0 + 0.1 + (i / (n - 1)) * (w - 0.2), Y = (v: number) => ((v - s.lo) / (s.hi - s.lo || 1)) * h;
    const pts = s.vals.map((v, i) => (v == null ? null : `(${f3(X(i))},${f3(Y(v))})`)).filter(Boolean) as string[];
    const zero = s.lo < 0 && s.hi > 0 ? `\\draw[cref,dashed,line width=0.3pt] (${f3(x0)},${f3(Y(0))}) -- (${f3(x0 + w)},${f3(Y(0))});` : "";
    return `\\node[anchor=south west,font=\\scriptsize\\bfseries,text width=${w}cm,align=flush left] at (${f3(x0)},${f3(h + 0.12)}) {${tx(s.k)} · ${tx(s.nome)}};
\\draw[cgrid,line width=0.3pt] (${f3(x0)},0) rectangle (${f3(x0 + w)},${f3(h)});
${zero}
\\draw[c1,line width=1.2pt,line join=round] ${pts.join(" -- ")};
${pts.map((q) => `\\fill[c1] ${q} circle (0.05);`).join("\n")}
\\node[anchor=north west,font=\\scriptsize,text=cmuted] at (${f3(x0)},-0.05) {${num(s.vals[0])} $\\rightarrow$ ${num(s.vals[s.vals.length - 1])}};`;
  });
  return `\\paragraph{Dimensões que mais mudaram} {\\small\\color{cmuted} Da VDLP, entre a primeira e a última consulta, em relação à escala de cada uma.}\\par\\smallskip
\\begin{center}\\begin{tikzpicture}[x=1cm,y=1cm]
${partes.join("\n")}
\\end{tikzpicture}\\end{center}`;
}

/** Tabela: blocos de Posição sobre o material × referenciais que cada um toca. */
export function matrizTex(l: L): string {
  const blocos = ((l.posicao as L[]) || []).filter((b) => (b.referenciais as string[])?.length);
  if (!blocos.length) return "";
  return `\\paragraph{Referenciais tocados por cada posição}\\par\\smallskip
{\\footnotesize\\begin{longtable}{@{}L{5.6cm}${" c".repeat(REFS_TEX.length)}@{}}
\\toprule & ${REFS_TEX.map(([n]) => tx(n)).join(" & ")}\\\\\\midrule\\endhead
${blocos.map((b) => `${tx(String(b.titulo).replace(/\.$/, ""))} & ${REFS_TEX.map(([n]) => ((b.referenciais as string[]).some((r) => refDeTex(r) === n) ? "\\textcolor{c1}{$\\bullet$}" : "")).join(" & ")}\\\\`).join("\n")}
\\bottomrule\\end{longtable}}`;
}

/** Falas, fluxos e caminhos citados na leitura pela notação curta (1.E2, 2.F1, 3.P2). */
function falasTex(p: PainelPaciente, l: L): string {
  const cons = (p.consultas as L[]).map((c) => String(c.consulta));
  const rot = (c: string) => String((p.consultas as L[]).find((x) => x.consulta === c)?.rotulo ?? c);
  const textos = [...((l.juntas as string[]) || []), ...((l.posicao as L[]) || []).flatMap((b) => [String(b.texto), ...((b.referenciais as string[]) || [])]), ...((l.referenciais as L[]) || []).flatMap((r) => [String(r.sintese), String(r.apoio)])].join("\n");
  const numId = (id: unknown) => { const m = /^[A-Z]+_?0*(\d+)/i.exec(String(id ?? "")); return m ? Number(m[1]) : null; };
  const vistos = new Set<string>(); const out: { nota: string; i: number; tipo: string; texto: string }[] = [];
  for (const m of textos.matchAll(/\b(\d{1,2})\.(E|F|P)(\d{1,3})\b/g)) {
    const [all, ci, tipo, n] = m; const c = cons[Number(ci) - 1];
    if (!c || vistos.has(all)) continue; vistos.add(all);
    const lista = (tipo === "E" ? p.eventos : tipo === "F" ? p.fluxos : p.caminhos) as L[];
    const campo = tipo === "E" ? "event_id" : tipo === "F" ? "flow_id" : "pathway_id";
    const r = lista.find((x) => x.consulta === c && numId(x[campo]) === Number(n));
    if (r) out.push({ nota: all, i: Number(ci), tipo, texto: String(tipo === "E" ? r.literal_text : r.titulo) });
  }
  if (!out.length) return "";
  out.sort((a, b) => a.i - b.i || a.nota.localeCompare(b.nota, "pt-BR", { numeric: true }));
  return `\\subsection*{Falas e fluxos citados na leitura}
{\\footnotesize\\begin{longtable}{@{}l L{2.2cm} L{12.2cm}@{}}
\\toprule Notação & Consulta & Fala, fluxo ou caminho\\\\\\midrule\\endhead
${out.map((x) => `${tx(x.nota)} & ${tx(rot(cons[x.i - 1]))} & ${x.tipo === "E" ? `\\textit{${tx(x.texto)}}` : `${x.tipo === "F" ? "Fluxo" : "Caminho"}: ${tx(x.texto)}`}\\\\`).join("\n")}
\\bottomrule\\end{longtable}}`;
}

/** Um bloco do roteiro do Grafo em movimento, em LaTeX. */
function blocoTex(b: Bloco): string {
  if ("h" in b) return `\\paragraph{${tx(b.h)}}`;
  if ("q" in b) return `\\begin{quote}${b.cod ? `{\\footnotesize\\bfseries ${tx(b.cod)}}\\\\` : ""}\\textit{${tx(`“${b.q}”`)}}${b.nota ? `\\\\{\\footnotesize\\color{cmuted} ${tx(b.nota)}}` : ""}\\end{quote}`;
  if ("itens" in b) return b.itens.length ? `\\begin{description}[style=nextline,leftmargin=1.2em,font=\\normalfont\\bfseries]
${b.itens.map((x) => `\\item[{${tx(x.b)}${x.rotulo ? ` {\\normalfont\\small\\color{cmuted}(${tx(x.rotulo)})}` : ""}}] ${tx(x.t) || "~"}`).join("\n")}
\\end{description}` : "";
  if ("dl" in b) return b.dl.length ? `\\begin{description}[leftmargin=1.2em,font=\\normalfont\\bfseries]
${b.dl.map(([k, v]) => `\\item[{${tx(k)}}] ${tx(v)}`).join("\n")}
\\end{description}` : "";
  if ("ul" in b) return b.ul.length ? `\\begin{itemize}[nosep]\n${b.ul.map((x) => `  \\item ${tx(x)}`).join("\n")}\n\\end{itemize}` : "";
  return b.nota ? `{\\small\\color{cmuted} ${tx(b.p)}\\par}` : tx(b.p);
}

/** Grafo em movimento no papel: o mesmo percurso da aba, passo a passo, com o desenho dos temas de cada consulta e o diagrama de todas. */
function secaoGrafo(p: PainelPaciente, r: Roteiro, cons: string[], temas?: Temas | null): string {
  const partes = [`\\section{${NOME_ABA.grafo}}
{\\small\\color{cmuted} No painel, esta parte é animada: o grafo se transforma a cada passo. Aqui está o mesmo percurso, passo a passo, com o desenho dos temas de cada consulta e, no fim, o de todas as consultas.\\par}`];
  for (const c of cons) {
    const row = p.consultas.find((x: L) => x.consulta === c) as L;
    const cl = clustersDa(p, c), cc = corDoCluster(cl), ar = p.arestas.filter((a: L) => a.consulta === c) as L[];
    partes.push(`\\subsection{${tx(row.rotulo)} · ${tx(row.data)}}`);
    for (const ps of r.consultas[c] ?? []) {
      partes.push(`\\subsubsection*{${tx(ps.titulo)}}`);
      if (ps.sec === "ire" && cl.length) partes.push(`\\begin{center}${redeClusters(cl, ar, cc)}\\end{center}
{\\footnotesize\\color{cmuted} Cada círculo é um tema; os números seguem a ordem da lista abaixo (o primeiro tema da lista é o 1). O tamanho é o número de momentos da fala. Contorno cheio: recurso. Tracejado: fonte de sofrimento.\\par}`);
      partes.push(ps.blocos.map(blocoTex).filter(Boolean).join("\n\n"));
    }
  }
  if (r.longo.length) {
    partes.push(`\\subsection{Ao longo das consultas}`);
    if (temas) partes.push(diagramaTemas(temas));
    for (const ps of r.longo) partes.push(`\\subsubsection*{${tx(ps.titulo)}}`, ps.blocos.map(blocoTex).filter(Boolean).join("\n\n"));
  }
  return partes.join("\n\n");
}

/** Complemento da Leitura do caso: mudança na fala e nos assuntos e quadros dos referenciais. */
function complementoTex(c: L | null | undefined, moldes: Molde[], l?: L | null): string {
  if (!c) return "";
  const fala = (c.fala as L) || {}, temas = (c.temas as L) || {}, quadros = (c.quadros as L[]) || [];
  const out: string[] = [];
  const fm = (fala.mudancas as L[]) || [], tm = (temas.mudancas as L[]) || [];
  if ((fala.texto as string[])?.length || (temas.texto as string[])?.length) {
    out.push(`\\subsection*{O que mudou na fala e nos assuntos}`, paras(fala.texto));
    if (fm.length) out.push(`{\\footnotesize\\begin{longtable}{@{}L{2.8cm} L{3.2cm} L{3.2cm} L{5.6cm}@{}}
\\toprule Na fala & Antes & Depois & Na prática\\\\\\midrule\\endhead
${fm.map((x) => `${tx(x.aspecto)} & ${tx(x.antes)} & ${tx(x.depois)} & ${tx(x.na_pratica)}\\\\`).join("\n")}
\\bottomrule\\end{longtable}}`);
    out.push(paras(temas.texto));
    if (tm.length) out.push(`{\\footnotesize\\begin{longtable}{@{}L{3.2cm} L{6.1cm} L{6.1cm}@{}}
\\toprule Assunto & Percurso & Na prática\\\\\\midrule\\endhead
${tm.map((x) => `${tx(x.tema)} & ${tx(x.percurso)} & ${tx(x.na_pratica)}\\\\`).join("\n")}
\\bottomrule\\end{longtable}}`);
  }
  const TD: Record<string, string> = { sobe: "subindo", desce: "descendo", "estável": "estável", oscila: "oscila" };
  if (quadros.length) {
    out.push(`\\subsection*{Onde o caso se situa em cada referencial}`);
    moldes.forEach((md, i) => {
      const q = quadros[i]; if (!q) return;
      const linhas = (q.linhas as L[]) || [];
      const rows = md.itens.map((it, j) => {
        const ln = linhas[j] || {}; const nv = Number(ln.nivel);
        const pos = md.escala && Number.isInteger(nv) && nv >= 0 && nv < md.escala.length ? md.escala[nv] + (TD[String(ln.tendencia)] ? ` (${TD[String(ln.tendencia)]})` : "") : "";
        return md.escala ? `${tx(it.nome)} & ${tx(pos || "—")} & ${tx(ln.leitura ?? "")}\\\\` : `${tx(it.nome)} & ${tx(ln.leitura ?? "")}\\\\`;
      });
      const rr = REFS_TEX.find(([n]) => n === md.nome); const rf = rr && ((l?.referenciais as L[]) || []).find((r) => rr[1].test(String(r.referencial)));
      out.push(`\\paragraph{${tx(md.nome)}} ${tx(md.o_que_e)}\\par${rf?.sintese ? `\n${tx(rf.sintese)}\\par` : ""}\\smallskip
{\\footnotesize\\begin{longtable}{@{}${md.escala ? "L{3.6cm} L{3.2cm} L{8.6cm}" : "L{4.6cm} L{11.2cm}"}@{}}
\\toprule ${md.escala ? " & Posição & Como aparece" : " & Como aparece"}\\\\\\midrule\\endhead
${rows.join("\n")}
\\bottomrule\\end{longtable}}
${q.sintese ? `${tx(q.sintese)}\\par` : ""}`);
    });
  }
  return out.join("\n");
}

function secaoLeitura(l: L, nCons: number, temas?: Temas | null, p?: PainelPaciente, temQuadros = false): string {
  const tit = nCons === 1 ? "O que a consulta mostra" : nCons === 2 ? "O que as duas consultas mostram juntas" : nCons === 3 ? "O que as três consultas mostram juntas" : "O que as consultas mostram juntas";
  return `\\section{${NOME_ABA.leitura}}
\\subsection*{${tit}}
${paras(l.juntas)}
\\subsection*{Posição sobre o material}
${((l.posicao as L[]) || []).map((b) => `\\paragraph{${tx(String(b.titulo).replace(/\.?$/, "."))}} ${tx(b.texto)}${(b.referenciais as string[])?.length ? `\\par{\\small\\color{cmuted}${(b.referenciais as string[]).map(tx).join("\\\\")}\\par}` : ""}`).join("\n\n")}
${!temQuadros && (l.referenciais as L[])?.length ? `\\subsection*{Leitura pelos referenciais}
\\begin{description}[leftmargin=0pt,style=nextline]
${(l.referenciais as L[]).map((r) => `  \\item[{${tx(r.referencial)}}] ${tx(r.sintese)}\\\\{\\small\\color{cmuted} ${tx(r.apoio)}}`).join("\n")}
\\end{description}` : ""}
${p ? falasTex(p, l) : ""}
${temas ? diagramaTemas(temas) : ""}
{\\small\\color{cmuted} ${NOTACAO}}`;
}

function secaoFrameworks(l: L): string {
  const pg = (l.prognostico as L) || {};
  const fws = ((l.frameworks as L[]) || []).map((f) => `\\subsection{${tx(f.nome)}}
{\\small\\color{cmuted} ${tx(f.o_que_e)}}\\par\\smallskip
${paras(f.leitura)}
${(f.achados as L[])?.length ? `\\par\\smallskip{\\footnotesize
\\begin{longtable}{@{}L{3.4cm} L{3cm} L{9cm}@{}}
\\toprule Item & Nível & Evidência no material\\\\\\midrule\\endhead
${(f.achados as L[]).map((a) => `${tx(a.item)} & ${tx(a.nivel)} & ${tx(a.evidencia)}\\\\`).join("\n")}
\\bottomrule\\end{longtable}}` : ""}`).join("\n\n");
  return `\\section{${NOME_ABA.frameworks}}
\\subsection*{Leitura transversal}
${paras(l.integracao)}
\\subsection*{Hipóteses diagnósticas}
{\\footnotesize\\color{cmuted} Da mais sustentada para a menos sustentada.}
\\begin{enumerate}[leftmargin=1.4em]
${((l.hipoteses_diagnosticas as L[]) || []).map((h) => `\\item \\textbf{${tx(h.hipotese)}}${(h.frameworks as string[])?.length ? ` {\\small\\color{cmuted}(${(h.frameworks as string[]).map(tx).join(", ")})}` : ""}
  \\begin{description}[leftmargin=1em,font=\\normalfont\\itshape]
    \\item[O que sustenta:] ${tx(h.sustentacao)}
    \\item[O que vai contra ou falta:] ${tx(h.contra)}
    \\item[O que confirmaria ou descartaria:] ${tx(h.o_que_confirmaria)}
  \\end{description}`).join("\n")}
\\end{enumerate}
\\subsection*{Prognóstico}
${paras(pg.texto)}
\\paragraph{Fatores de risco}
${itens(pg.fatores_de_risco)}
\\paragraph{Fatores de proteção}
${itens(pg.fatores_de_protecao)}
\\paragraph{O que acompanhar}
${itens(pg.marcadores)}
${fws}
${(l.proximas as string[])?.length ? `\\subsection*{Para as próximas consultas}
${itens(l.proximas)}` : ""}`;
}

/* ---------------- documento ---------------- */

export interface PedidoExport { abas: Aba[]; consultas: string[]; temas?: Temas | null; complemento?: unknown; moldes?: Molde[]; roteiro?: Roteiro | null; las?: LasPaciente | null }

/** Arquivos de fonte (public/fontes-pdf/) que o .tex usa; vão junto para a compilação. */
export const FONTES_PDF = ["NunitoSans-Regular.ttf", "NunitoSans-Bold.ttf", "NunitoSans-Italic.ttf", "NunitoSans-BoldItalic.ttf", "Mulish-Light.ttf", "Mulish-Medium.ttf", "Lexend-ExtraLight.ttf", "LexendMarca-150.ttf", "Lexend-Medium.ttf", "SchibstedGrotesk-Regular.ttf", "SchibstedGrotesk-SemiBold.ttf", "FamiljenGrotesk-Regular.ttf", "FamiljenGrotesk-Medium.ttf"];

export function montarLatex(p: PainelPaciente, leitura: Registro | null, pedido: PedidoExport, agora = new Date()): string {
  const abas = ABAS.filter((a) => pedido.abas.includes(a));
  const todas = (p.consultas as L[]).map((c) => c.consulta as string);
  const cons = todas.filter((c) => pedido.consultas.includes(c));
  const lasTodas = pedido.las?.consultas ?? [];
  const longo = (pedido.las?.longitudinal?.dados as L) || null;
  const comLongo = abas.includes("las_longo") || abas.includes("edl_longo");
  const rotuloDe = (c: string) => { const r = p.consultas.find((x: L) => x.consulta === c) as L | undefined; return r ? `${r.rotulo} · ${r.data}` : rotuloLas(c); };
  const ctxLas: ContextoLas = { todas: lasTodas, escolhidas: pedido.consultas, rotulo: rotuloDe, naGeral: new Set(abas.includes("geral") ? cons : []) };
  const temPainel = abas.some((a) => ["geral", "grafo", "eventos", "clusters", "fluxos", "evolucao"].includes(a)) || abas.includes("leitura") || abas.includes("frameworks");
  const siglas = [...(temPainel ? ["ASL", "VDLP", "GEM"] : []), ...(abas.includes("las") || abas.includes("las_longo") ? ["LAS"] : []), ...(abas.includes("edl") || abas.includes("edl_longo") ? ["EDL"] : [])];
  const siglasTxt = siglas.length > 1 ? `${siglas.slice(0, -1).join(", ")} e ${siglas[siglas.length - 1]}` : siglas.join("");
  const rot = (c: string) => String((p.consultas.find((x: L) => x.consulta === c) as L)?.data ?? c).slice(0, 5);
  const l = (leitura?.leitura as unknown as L) || null;
  const precisaLeitura = abas.includes("leitura") || abas.includes("frameworks");
  const consultasCapa = [...new Set([...cons, ...lasTodas.map((c) => c.consulta).filter((c) => comLongo || (pedido.consultas.includes(c) && (abas.includes("las") || abas.includes("edl"))))])]
    .sort().map((c) => { const r = p.consultas.find((x: L) => x.consulta === c) as L | undefined; return r ? `${r.rotulo} (${r.data})` : rotuloLas(c); });

  const corpo: string[] = [];
  for (const a of abas) {
    if (a === "geral") corpo.push(secaoGeral(p, cons, rot, pedido.las));
    if (a === "las" && lasTodas.some((c) => c.las && pedido.consultas.includes(c.consulta))) corpo.push(secaoLas(ctxLas, NOME_ABA.las));
    if (a === "edl" && lasTodas.some((c) => c.edl && pedido.consultas.includes(c.consulta))) corpo.push(secaoEdl(ctxLas, NOME_ABA.edl));
    if (a === "las_longo" && longo && lasTodas.filter((c) => c.las).length > 1) corpo.push(secaoLasLongo(ctxLas, longo, NOME_ABA.las_longo));
    if (a === "edl_longo" && longo && lasTodas.filter((c) => c.las).length > 1) corpo.push(secaoEdlLongo(ctxLas, longo, NOME_ABA.edl_longo));
    if (a === "grafo" && pedido.roteiro) corpo.push(secaoGrafo(p, pedido.roteiro, cons, pedido.temas));
    if (a === "eventos") corpo.push(secaoEventos(p, cons));
    if (a === "clusters") corpo.push(secaoClusters(p, cons));
    if (a === "fluxos") corpo.push(secaoFluxos(p, cons));
    if (a === "evolucao") corpo.push(secaoEvolucao(p, cons, rot));
    if (a === "leitura" && l) { corpo.push(secaoLeitura(l, todas.length, pedido.temas, p, !!pedido.complemento)); corpo.push(complementoTex(pedido.complemento as L | null, pedido.moldes ?? [], l)); }
    if (a === "frameworks" && l?.frameworks) corpo.push(secaoFrameworks(l));
  }

  const fonte = (extra = "") => `[Path=./,Extension=.ttf${extra}]`;
  return `\\documentclass[11pt,a4paper]{article}
\\usepackage[a4paper,top=2.5cm,bottom=2.5cm,left=2.2cm,right=2.2cm,headheight=14pt]{geometry}
\\usepackage{fontspec}
\\usepackage[brazilian]{babel}
% Fontes da página (tipografia.css): Nunito Sans no texto, Mulish nos títulos, Lexend fina no nome (a marca do site:
% nome em 200 e "Dr." em 150, −0,065em), Lexend nos rótulos,
% Schibsted Grotesk nas legendas e metadados, Familjen Grotesk nos números. Arquivos ao lado do .tex.
\\directlua{luaotfload.add_fallback("wlsfb", {"file:FamiljenGrotesk-Regular.ttf:mode=node;", "file:DejaVuSans.ttf:mode=node;"})}
\\setmainfont{NunitoSans}${fonte(",UprightFont=*-Regular,BoldFont=*-Bold,ItalicFont=*-Italic,BoldItalicFont=*-BoldItalic,RawFeature={fallback=wlsfb}")}
\\setsansfont{SchibstedGrotesk}${fonte(",UprightFont=*-Regular,BoldFont=*-SemiBold,RawFeature={fallback=wlsfb}")}
\\setmonofont{FamiljenGrotesk}${fonte(",UprightFont=*-Regular,BoldFont=*-Medium,RawFeature={fallback=wlsfb}")}
\\newfontfamily\\ftit{Mulish-Light}${fonte(",BoldFont=Mulish-Medium,RawFeature={fallback=wlsfb}")}
\\newfontfamily\\fmed{Mulish-Medium}${fonte(",RawFeature={fallback=wlsfb}")}
\\newfontfamily\\fdisplay{Lexend-ExtraLight}${fonte(",LetterSpace=-6.5,RawFeature={fallback=wlsfb}")}
\\newfontfamily\\fmarcadr{LexendMarca-150}${fonte(",LetterSpace=-6.5")}
\\newfontfamily\\feyebrow{Lexend-Medium}${fonte(",LetterSpace=8,RawFeature={fallback=wlsfb}")}
\\newfontfamily\\fnum{FamiljenGrotesk-Regular}${fonte(",BoldFont=FamiljenGrotesk-Medium,Numbers=Tabular")}
\\newcommand{\\fmeta}{\\sffamily}
\\usepackage{microtype}
\\usepackage{xcolor}
${CORES.map((h, i) => `\\definecolor{c${i + 1}}{HTML}{${h}}`).join("\n")}
% Neutros: zinco (superficie.css)
\\definecolor{cfg}{HTML}{18181B}\\definecolor{cmuted}{HTML}{71717A}\\definecolor{cgrid}{HTML}{F4F4F5}\\definecolor{czinc100}{HTML}{F4F4F5}
\\definecolor{capagada}{HTML}{52525B}\\definecolor{cametista}{HTML}{6E3EAD}\\definecolor{cref}{HTML}{A1A1AA}\\definecolor{cmid}{HTML}{A1A1AA}\\definecolor{ccrit}{HTML}{B23A3A}\\definecolor{cline}{HTML}{E4E4E7}
\\color{cfg}
\\usepackage{tikz}\\usetikzlibrary{arrows.meta,fadings,calc}
\\usepackage[most]{tcolorbox}
\\usepackage{booktabs,longtable,array}
\\newcolumntype{L}[1]{>{\\raggedright\\arraybackslash}p{#1}}
\\usepackage{enumitem}
\\setlist{itemsep=2pt}
\\usepackage{fancyhdr,lastpage}
\\usepackage{titlesec}
\\usepackage[hidelinks]{hyperref}
\\hypersetup{pdftitle={${tx(p.nome)} — ${siglasTxt}},pdfauthor={${PROFISSIONAL.nome}}}
\\setlength{\\parindent}{0pt}\\setlength{\\parskip}{0.55em}\\makeatletter\\renewcommand{\\@pnumwidth}{2.2em}\\makeatother
\\setlength{\\emergencystretch}{3em}\\tolerance=2000
\\titleformat{\\section}{\\ftit\\LARGE\\color{cfg}}{}{0pt}{}[\\vspace{3pt}{\\color{cline}\\titlerule[0.6pt]}]
\\titleformat{\\subsection}{\\fmed\\large\\color{cfg}}{}{0pt}{}
\\titleformat{\\subsubsection}{\\fmed\\normalsize\\color{cfg}}{}{0pt}{}
\\titleformat{\\paragraph}[runin]{\\normalfont\\bfseries}{}{0pt}{}
% Fio de luz no topo de cada página e esfumado em cima e embaixo, na ametista do Semiolex (como na página).
\\pgfdeclarehorizontalshading{fio}{100bp}{color(0bp)=(white); color(25bp)=(white); color(37.5bp)=(cametista); color(50bp)=(cametista); color(62.5bp)=(cametista); color(75bp)=(white); color(100bp)=(white)}
\\AddToHook{shipout/background}{\\put(0,0){\\begin{tikzpicture}[overlay]
\\shade[shading=fio,opacity=0.10,path fading=south] (0,-0.9cm) rectangle (\\paperwidth,0);
\\shade[shading=fio] (0.15\\paperwidth,-2.2pt) rectangle (0.85\\paperwidth,0);
\\shade[shading=fio,opacity=0.07,path fading=north] (0,-\\paperheight) rectangle (\\paperwidth,-\\paperheight+0.8cm);
\\end{tikzpicture}}}
% Cartões: branco, borda zinco-200, cantos de 6pt, esfumado da cor do conteúdo no canto superior direito.
\\newtcolorbox{cartao}[1]{enhanced,breakable,colback=white,colframe=cline,boxrule=0.6pt,arc=6pt,left=11pt,right=11pt,top=9pt,bottom=9pt,before skip=7pt,after skip=7pt,
  interior code={\\path[fill=white,rounded corners=6pt] (interior.south west) rectangle (interior.north east);
    \\begin{scope}\\clip[rounded corners=6pt] (interior.south west) rectangle (interior.north east);
    \\shade[inner color=#1!16,outer color=white] (interior.north east) circle (2.8cm);\\end{scope}}}
\\tcbset{numero/.style={enhanced,colback=czinc100,frame hidden,arc=5pt,left=7pt,right=7pt,top=6pt,bottom=6pt,boxsep=0pt,nobeforeafter},
  mini/.style={enhanced,colback=white,colframe=cline,boxrule=0.6pt,arc=6pt,left=8pt,right=8pt,top=7pt,bottom=7pt,boxsep=0pt,nobeforeafter,box align=top,width=0.322\\linewidth,
    interior code={\\path[fill=white,rounded corners=6pt] (interior.south west) rectangle (interior.north east);
      \\begin{scope}\\clip[rounded corners=6pt] (interior.south west) rectangle (interior.north east);
      \\shade[inner color=#1!14,outer color=white] (interior.north east) circle (2cm);\\end{scope}}}}
\\newcommand{\\qcor}[1]{\\tikz[baseline=-0.1ex]\\fill[#1,rounded corners=1pt] (0,0) rectangle (6pt,6pt);}
\\newcommand{\\chip}[3]{\\tikz[baseline=(t.base)]\\node[draw=#1,text=#2,rounded corners=6pt,inner xsep=6pt,inner ysep=2.2pt,line width=0.6pt,font=\\fmeta\\scriptsize](t){\\strut #3};}
\\newcommand{\\domcab}[3]{\\noindent\\tikz[baseline=(n.base)]\\node[circle,fill=#1,text=white,inner sep=0pt,minimum size=16pt,font=\\fnum\\footnotesize](n){#2};\\hspace{8pt}{\\fmed\\large\\color{cfg}#3}\\par\\vspace{8pt}}
\\newcommand{\\grupo}[3]{\\par\\bigskip\\noindent{\\color{#1}\\rule[-3pt]{3.2pt}{16pt}}\\hspace{9pt}{\\ftit\\Large\\color{cfg}#2}\\hspace{8pt}{\\fmeta\\small\\color{cmuted}#3}\\par\\medskip}
\\pagestyle{fancy}\\fancyhf{}
\\renewcommand{\\headrulewidth}{0.4pt}\\renewcommand{\\headrule}{\\color{cline}\\hrule height\\headrulewidth}
\\fancyhead[L]{\\fmeta\\footnotesize\\color{cmuted}${tx(p.nome)} — ${siglasTxt}}
\\fancyhead[R]{\\fmeta\\footnotesize\\color{cmuted}${tx(PROFISSIONAL.nome)} · ${tx(PROFISSIONAL.crm)}}
\\fancyfoot[C]{\\fmeta\\footnotesize\\color{cmuted}Página \\thepage\\ de \\pageref*{LastPage}}
\\begin{document}
\\begin{titlepage}
\\vspace*{3.2cm}
{\\feyebrow\\small\\color{cmuted}${siglas.join(" · ")}}\\par\\vspace{0.7cm}
{\\fdisplay\\fontsize{34}{40}\\selectfont\\color{cfg}${tx(p.nome)}}\\par\\vspace{0.5cm}
{\\ftit\\Large\\color{cmuted}Análise linguística das consultas}\\par\\vspace{1.4cm}
{\\color{cline}\\rule{\\linewidth}{0.6pt}}\\par\\vspace{0.6cm}
{\\small
\\begin{tabular}{@{}l L{13.2cm}@{}}
{\\feyebrow\\scriptsize\\color{cmuted}CONSULTAS} & ${consultasCapa.map(tx).join(", ")}\\\\[5pt]
{\\feyebrow\\scriptsize\\color{cmuted}SEÇÕES} & ${abas.map((a) => NOME_ABA[a]).join(", ")}\\\\
\\end{tabular}}
\\vfill
{\\fdisplay\\large\\color{cfg}{\\fmarcadr\\color{capagada}Dr.} ${tx(PROFISSIONAL.nome.replace(/^Dr\.\s*/, ""))}}\\par
{\\fmeta\\color{cmuted}${tx(PROFISSIONAL.titulo)} · ${tx(PROFISSIONAL.crm)}}\\par\\vspace{0.3cm}
{\\fmeta\\color{cmuted}${tx(dataPorExtenso(agora))}}
\\end{titlepage}
${abas.length > 1 ? "{\\fmeta\\tableofcontents}\\newpage" : ""}
${corpo.join("\n\n\\clearpage\n")}
\\end{document}
`;
}

export function nomeArquivo(p: PainelPaciente, agora = new Date(), ext = "pdf"): string {
  const d = agora.toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
  return `${p.slug}_ASL-VDLP-GEM_${d}.${ext}`;
}
