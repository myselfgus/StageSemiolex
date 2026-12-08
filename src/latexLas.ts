/**
 * Leitura da linguagem (LAS), Estudo Dimensional da Linguagem (EDL) e "Para onde a fala aponta" no PDF.
 * Mesmo recorte das abas da página: entra o que a página mostra aberto; o que ela deixa recolhido não entra.
 * Gráficos em TikZ, com as mesmas cores (c1–c8) e os mesmos cálculos da página.
 * As seções "ao longo das consultas" usam o JSON da skill longitudinal do plugin las (*_LONGITUDINAL.json).
 */
import type { ConsultaLas } from "./las";
import { tx } from "./latex";

type L = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/* ---------------- dados ---------------- */

const g = (o: unknown, caminho: string): any => caminho.split(".").reduce((a: any, k) => (a == null ? a : a[k]), o); // eslint-disable-line @typescript-eslint/no-explicit-any
const nm = (v: unknown): number | null =>
  v && typeof v === "object" && typeof (v as L).count === "number" ? (v as L).count : typeof v === "number" && Number.isFinite(v) ? v : null;
const MQ = (las: L, bloco: string): L => (g(las, bloco) || {}).metricas_quantitativas || {};
const vazio = (v: unknown) => v === null || v === undefined || v === "";
const lista = (v: unknown): unknown[] => (Array.isArray(v) ? v.filter((x) => !vazio(x)) : []);
const FMT = new Intl.NumberFormat("pt-BR");
const fmt = (v: number) => FMT.format(v);
const f3 = (x: number) => (Math.round(x * 1000) / 1000).toString();
const rot = (k: string) => String(k).replace(/_/g, " ");
const obj = (o: unknown): Item[] => Object.entries((o as L) || {}).map(([k, v]) => ({ rotulo: rot(k), valor: v }));
const paragrafos = (t: unknown) => String(t ?? "").split(/\n\s*\n|\n/).map((x) => x.trim()).filter(Boolean);
const dataLonga = (c: string) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(c); return m ? `${m[3]}/${m[2]}/${m[1]}` : c; };
const dataCurta = (c: string) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(c); return m ? `${m[3]}/${m[2]}` : c; };

export const NOMES_DOM: Record<string, string> = { morfossintaxe: "Morfossintaxe", semantica: "Semântica", pragmatica: "Pragmática", coerencia: "Coerência", complexidade: "Complexidade", fluencia: "Fluência", consistencia: "Consistência", predicao: "Predição" };
const COR_DOM: Record<string, string> = { morfossintaxe: "c1", semantica: "c2", pragmatica: "c3", coerencia: "c4", complexidade: "c5", fluencia: "c6", consistencia: "c7", predicao: "c8" };
const PALETA = ["c1", "c2", "c3", "c4", "c5", "c6", "c7", "c8"];

interface Item { rotulo: string; valor: unknown; cor?: string }

/* ---------------- peças ---------------- */

let grupo = 0;
const novoGrupo = () => `g${++grupo}`;

const sub = (t: string) => (t ? `{\\fmed\\small\\color{cfg}${tx(t)}}\\par\\nobreak\\vspace{4pt}` : "");

/** Barra empilhada: como um conjunto se divide (composicao da página). */
function composicao(titulo: string, itens: Item[]): string {
  const v = itens.map((d, i) => ({ rotulo: d.rotulo, n: nm(d.valor), cor: d.cor || PALETA[i % PALETA.length] })).filter((d): d is { rotulo: string; n: number; cor: string } => d.n != null);
  const total = v.reduce((s, d) => s + d.n, 0);
  if (!total) return `${sub(titulo)}{\\small\\color{cmuted}—}\\par`;
  const segs: string[] = [];
  let acc = 0;
  for (const d of v) {
    if (!d.n) continue;
    const a = acc / total; acc += d.n;
    const b = acc / total, fim = b > 0.9999 ? 1 : Math.max(a + 0.003, b - 0.004);
    segs.push(`\\fill[${d.cor}] (${f3(a)},0) rectangle (${f3(fim)},7);`);
  }
  const barra = `\\noindent\\begin{tikzpicture}[x=\\linewidth,y=1pt]\\begin{scope}\\clip[rounded corners=3.5pt] (0,0) rectangle (1,7);\\fill[cgrid] (0,0) rectangle (1,7);${segs.join("")}\\end{scope}\\end{tikzpicture}`;
  const leg = v.map((d) => `\\mbox{\\qcor{${d.cor}}\\,${tx(d.rotulo)} ${fmt(d.n)}}`).join("\\hspace{9pt plus 3pt}\\allowbreak ");
  return `${sub(titulo)}${barra}\\par\\vspace{3pt}{\\fmeta\\scriptsize\\color{cmuted}\\raggedright ${leg}\\par}`;
}

/** Números em destaque (numeros da página): quatro por linha. */
function numeros(itens: Item[], cor: string): string {
  const v = itens.filter((d) => !vazio(d.valor));
  if (!v.length) return "";
  const linhas: string[] = [];
  for (let i = 0; i < v.length; i += 4) {
    const gp = novoGrupo();
    linhas.push(v.slice(i, i + 4).map((d) => {
      const val = typeof d.valor === "number" ? fmt(d.valor) : tx(String(d.valor));
      return `\\begin{minipage}[t]{0.235\\linewidth}\\begin{tcolorbox}[numero,equal height group=${gp}]{\\fnum\\Large\\color{${cor}}${val}}\\par\\vspace{2pt}{\\fmeta\\scriptsize\\color{cmuted}${tx(d.rotulo)}}\\end{tcolorbox}\\end{minipage}`;
    }).join("\\hspace{0.02\\linewidth}"));
  }
  return `\\noindent ${linhas.join("\\par\\vspace{0.02\\linewidth}\\noindent ")}\\par`;
}

/** Barras horizontais (barrasBox da página). */
function barrasBox(titulo: string, itens: Item[], cor: string): string {
  const v = itens.map((d) => ({ rotulo: d.rotulo, n: nm(d.valor) })).filter((d): d is { rotulo: string; n: number } => d.n != null);
  if (!v.length) return "";
  v.sort((a, b) => b.n - a.n);
  const max = Math.max(...v.map((d) => d.n)) || 1;
  const linhas = v.map((d) => `{\\footnotesize ${tx(d.rotulo)}\\hfill{\\fnum ${fmt(d.n)}}}\\par\\nobreak\\vspace{1.5pt}\\noindent\\tikz{\\fill[cgrid,rounded corners=1.5pt] (0,0) rectangle (\\linewidth,0.15);\\fill[${cor},rounded corners=1.5pt] (0,0) rectangle (${f3(Math.max(0, d.n) / max)}\\linewidth,0.15);}\\par\\vspace{4pt}`);
  return `${sub(titulo)}${linhas.join("\n")}`;
}

const texto = (x: unknown): string => (typeof x === "string" ? x : x && typeof x === "object" ? Object.values(x as L).filter((s) => typeof s === "string").join(" — ") : String(x ?? ""));
const chip = (t: string, borda: string, letra = "cfg") => `\\chip{${borda}}{${letra}}{${tx(t)}}`;
const chips = (v: string[], cor: string) => `{\\raggedright ${v.map((t) => chip(t, cor)).join("\\hspace{3pt plus 2pt}\\allowbreak ")}\\par}`;

function chipsBox(titulo: string, itens: unknown, cor: string): string {
  const v = lista(itens).map(texto).filter(Boolean);
  return v.length ? `${sub(titulo)}${chips(v, cor)}` : "";
}

const itensTex = (v: unknown, cls = "") => {
  const a = lista(v).map(texto).filter(Boolean);
  return `\\begin{itemize}[leftmargin=1.1em,nosep,itemsep=2pt${cls}]\n${(a.length ? a : ["—"]).map((t) => `  \\item ${tx(t)}`).join("\n")}\n\\end{itemize}`;
};

/** Conteúdo do cartão: meia largura vai em pares lado a lado; largura cheia vai sozinha. */
type Peca = { tex: string; cheia?: boolean };
function arrumar(pecas: (Peca | null)[]): string {
  const out: string[] = [];
  let par: string[] = [];
  const fechar = () => {
    if (!par.length) return;
    out.push(`\\noindent${par.map((t) => `\\begin{minipage}[t]{0.48\\linewidth}${t}\\end{minipage}`).join("\\hfill")}\\par`);
    par = [];
  };
  for (const p of pecas) {
    if (!p || !p.tex) continue;
    if (p.cheia) { fechar(); out.push(p.tex); } else { par.push(p.tex); if (par.length === 2) fechar(); }
  }
  fechar();
  return out.join("\\vspace{9pt}\n");
}
const meia = (tex: string): Peca => ({ tex });
const cheia = (tex: string): Peca => ({ tex, cheia: true });

function significados(las: L, blocos: [string, string][], cor: string): string {
  const ps = blocos.map(([cam, r]) => {
    const a = (g(las, cam) || {}).analise_contextual;
    return a && a.significado_observado ? `{\\color{${cor}}\\textbf{${tx(r)}.}} ${tx(a.significado_observado)}` : "";
  }).filter(Boolean);
  return ps.length ? `{\\small ${ps.join("\\par\\vspace{4pt}\n")}\\par}` : "";
}

function cartaoDominio(n: number, chave: string, blocos: [string, string][], pecas: (Peca | null)[], las: L): string {
  const cor = COR_DOM[chave];
  return `\\begin{cartao}{${cor}}
\\domcab{${cor}}{${n}}{${tx(NOMES_DOM[chave])}}
${arrumar(pecas)}
\\vspace{8pt}
${significados(las, blocos, cor)}
\\end{cartao}`;
}

/* ---------------- Leitura da linguagem: os 8 domínios ---------------- */

function dominios(las: L): string[] {
  const m = (b: string) => MQ(las, b);
  const es = m("morfossintaxe.estrutura_sintatica"), pg = m("morfossintaxe.pessoa_gramatical");
  const tr = m("semantica.transitividade"), em = m("semantica.emocao_e_avaliacao"), af = m("semantica.afetos"), cs = m("semantica.campos_semanticos"), mt = m("semantica.metaforas_e_simbolos");
  const at = m("pragmatica.atos_de_fala"), md = m("pragmatica.modalizacao"), po = m("pragmatica.posicionamento");
  const co = m("coerencia.coesao"), ct = m("coerencia.coerencia_textual"), cm = m("coerencia.coerencia_semantica");
  const el = m("complexidade.elaboracao");
  const fl = (las.fluencia || {}).metricas_quantitativas || {};
  const tp = m("consistencia.temporal"), nr = m("consistencia.narrativa"), nc = m("consistencia.nao_contradicao"), an = m("consistencia.antecipacao");
  const ad = m("predicao.afetos_derivados"), inc = m("predicao.inconsciente");
  const tot = (o: L, k: string) => { const v = o[k]; return v && typeof v === "object" ? (typeof v.total === "number" ? v.total : nm(v)) : v; };
  const rup = (lista((las.fluencia || {}).onde_as_rupturas_se_concentram) as L[]).map((r) => ({ rotulo: String(r.topico_ou_trecho ?? ""), valor: r.rupturas })).sort((a, b) => (nm(b.valor) || 0) - (nm(a.valor) || 0)).slice(0, 6);
  const top = (lista(g(las, "coerencia.coerencia_textual.topicos_discursivos")) as L[]).map((t) => String(t.topico) + (t.retornos ? ` · volta ${t.retornos}×` : ""));
  const afd = lista(g(las, "predicao.afetos_derivados.afetos")) as L[];
  const aumenta = (a: L) => /aument/i.test(String(a.potencia_de_agir || ""));
  const afBox = afd.length ? `${sub("Afetos derivados")}{\\raggedright ${afd.map((a) => chip(String(a.afeto), aumenta(a) ? "c8" : "c2", aumenta(a) ? "c8" : "c2")).join("\\hspace{3pt plus 2pt}\\allowbreak ")}\\par}` : "";
  const hip = (lista(g(las, "predicao.inconsciente.hipoteses")) as L[]).map((h) => h.hipotese).filter(Boolean);
  const hipBox = hip.length ? `${sub("Hipóteses do inconsciente")}{\\small ${itensTex(hip)}}` : "";
  const quebras = (nm(cm.num_quebras_primeira_ordem) || 0) + (nm(cm.num_quebras_segunda_ordem) || 0);
  const C = COR_DOM;
  return [
    cartaoDominio(1, "morfossintaxe", [["morfossintaxe.estrutura_sintatica", "Frases"], ["morfossintaxe.pessoa_gramatical", "Pessoa"]], [
      meia(composicao("Tipos de frase", obj(es.tipos_sentencas))),
      meia(composicao("Complexidade das frases", [{ rotulo: "simples", valor: g(es, "complexidade_distribuicao.simples") }, { rotulo: "coordenadas", valor: g(es, "complexidade_distribuicao.composta_coordenacao") }, { rotulo: "subordinadas", valor: g(es, "complexidade_distribuicao.composta_subordinacao") }])),
      meia(composicao("De quem a fala fala", [{ rotulo: "eu", valor: tot(pg, "primeira_singular") }, { rotulo: "nós", valor: tot(pg, "primeira_plural") }, { rotulo: "você (quem escuta)", valor: pg.segunda_pessoa_interlocutor }, { rotulo: "você (genérico)", valor: pg.voce_indeterminado }, { rotulo: "ele, ela, eles", valor: pg.terceira_pessoa }])),
    ], las),
    cartaoDominio(2, "semantica", [["semantica.emocao_e_avaliacao", "Emoção"], ["semantica.transitividade", "Lugar de quem fala"], ["semantica.afetos", "Afetos"], ["semantica.metaforas_e_simbolos", "Metáforas"]], [
      meia(composicao("Palavras de emoção", [{ rotulo: "positivas", valor: em.palavras_emocao_positiva, cor: "c8" }, { rotulo: "negativas", valor: em.palavras_emocao_negativa, cor: "c2" }])),
      meia(composicao("Nas frases, quem fala…", [{ rotulo: "faz", valor: tr.falante_como_ator_de_processo_material }, { rotulo: "sofre a ação", valor: tr.falante_como_meta_de_processo_material }, { rotulo: "sente e pensa", valor: tr.falante_como_experienciador_de_processo_mental }, { rotulo: "é descrito", valor: tr.falante_como_portador_de_atributo }])),
      meia(barrasBox("Afetos primários", obj(af.por_afeto_primario), C.semantica)),
      meia(chipsBox("Campos de sentido", cs.campos_predominantes, C.semantica)),
      cheia(numeros([{ rotulo: "palavras absolutistas", valor: nm(em.palavras_absolutistas) }, { rotulo: "metáforas", valor: nm(mt.num_metaforas) }, { rotulo: "metáforas novas", valor: nm(mt.num_metaforas_novas) }, { rotulo: "símbolos que voltam", valor: nm(mt.num_simbolos_recorrentes) }], C.semantica)),
    ], las),
    cartaoDominio(3, "pragmatica", [["pragmatica.atos_de_fala", "Atos de fala"], ["pragmatica.modalizacao", "Modalização"], ["pragmatica.posicionamento", "Posicionamento"]], [
      meia(composicao("O que a fala faz", [{ rotulo: "afirma", valor: at.assertivos }, { rotulo: "pede ou ordena", valor: at.diretivos }, { rotulo: "se compromete", valor: at.comissivos }, { rotulo: "expressa", valor: at.expressivos }, { rotulo: "declara", valor: at.declarativos }])),
      meia(composicao("Certeza e obrigação", [{ rotulo: "certeza", valor: g(md, "epistemica.asseverativa") }, { rotulo: "quase certeza", valor: g(md, "epistemica.quase_asseverativa") }, { rotulo: "delimita", valor: g(md, "epistemica.delimitadora") }, { rotulo: "obrigação", valor: md.deontica }, { rotulo: "avaliação", valor: md.avaliativa }])),
      cheia(numeros([{ rotulo: "pedidos de licença e desculpas", valor: nm(po.num_pedidos_de_permissao_e_desculpas) }, { rotulo: "negações sem ninguém perguntar", valor: nm(po.num_negacoes_nao_solicitadas) }, { rotulo: "falas dos outros sobre ele", valor: nm(po.num_discurso_relatado_sobre_o_falante) }, { rotulo: "pedidos indiretos", valor: nm(at.num_atos_indiretos) }], C.pragmatica)),
    ], las),
    cartaoDominio(4, "coerencia", [["coerencia.coesao", "Coesão"], ["coerencia.coerencia_textual", "Tópicos"], ["coerencia.coerencia_semantica", "Sentido"]], [
      meia(composicao("Como liga as ideias", obj(co.conectivos))),
      meia(chipsBox("Tópicos da conversa", top, C.coerencia)),
      cheia(numeros([{ rotulo: "tópicos", valor: nm(ct.num_topicos) }, { rotulo: "retornos a um tópico", valor: nm(ct.num_retornos_de_topico) }, { rotulo: "trocas de assunto sem aviso", valor: nm(ct.num_mudancas_de_topico_sem_marca) }, { rotulo: "quebras de sentido", valor: quebras }], C.coerencia)),
    ], las),
    cartaoDominio(5, "complexidade", [["complexidade.elaboracao", "Elaboração"]], [
      meia(numeros([{ rotulo: "grau de elaboração", valor: el.grau_de_elaboracao }], C.complexidade).replace("0.235\\linewidth", "0.6\\linewidth")),
      meia(composicao("Explica ou responde curto", [{ rotulo: "explica causa ou consequência", valor: el.num_trechos_com_explicacao_de_causa_ou_consequencia }, { rotulo: "respostas mínimas", valor: el.num_respostas_minimas }])),
    ], las),
    cartaoDominio(6, "fluencia", [["fluencia", "Fluência"]], [
      meia(barrasBox("Disfluências", obj(fl.disfluencias), C.fluencia)),
      rup.length ? meia(barrasBox("Onde a fala mais se rompe", rup, C.fluencia)) : null,
      cheia(numeros([{ rotulo: "frases abandonadas", valor: nm(fl.enunciados_abandonados_sem_reparo) }, { rotulo: "bloqueios", valor: nm(fl.bloqueios) }, { rotulo: "disfluências de gagueira", valor: nm(fl.disfluencias_gagas) }], C.fluencia)),
    ], las),
    cartaoDominio(7, "consistencia", [["consistencia.temporal", "Tempo"], ["consistencia.narrativa", "Narrativas"], ["consistencia.nao_contradicao", "Contradição"], ["consistencia.antecipacao", "Antecipação"]], [
      meia(composicao("Tempo da fala", [{ rotulo: "passado", valor: tp.referencias_ao_passado }, { rotulo: "presente", valor: tp.referencias_ao_presente }, { rotulo: "futuro", valor: tp.referencias_ao_futuro }])),
      meia(composicao("Narrativas", [{ rotulo: "completas", valor: nr.num_narrativas_completas, cor: "c7" }, { rotulo: "sem resolução", valor: nr.num_narrativas_sem_resolucao, cor: "c2" }])),
      meia(composicao("O que antecipa e o que relata", [{ rotulo: "se sustenta", valor: an.sustentadas_no_relato, cor: "c8" }, { rotulo: "é contradito", valor: an.contraditas_no_relato, cor: "c2" }, { rotulo: "sem relação", valor: an.sem_relacao_no_relato, cor: "c4" }])),
      meia(numeros([{ rotulo: "contradições", valor: nm(nc.num_contradicoes) }, { rotulo: "mudanças de posição assumidas", valor: nm(nc.num_mudancas_de_posicao_marcadas) }], C.consistencia).replace(/0\.235\\linewidth/g, "0.49\\linewidth")),
    ], las),
    cartaoDominio(8, "predicao", [["predicao.afetos_derivados", "Afetos"], ["predicao.inconsciente", "Inconsciente"]], [
      meia(composicao("Potência de agir", [{ rotulo: "afetos que aumentam", valor: ad.aumentam_a_potencia_de_agir, cor: "c8" }, { rotulo: "afetos que diminuem", valor: ad.diminuem_a_potencia_de_agir, cor: "c2" }])),
      meia(afBox),
      meia(numeros([{ rotulo: "marcadores do inconsciente", valor: nm(inc.num_marcadores) }], C.predicao).replace("0.235\\linewidth", "0.6\\linewidth")),
      meia(hipBox),
    ], las),
  ];
}

/** Para onde a fala aponta (cartão da Visão geral). */
export function cartaoDirecao(las: L): string {
  const dir = g(las, "predicao.direcao");
  if (!dir) return "";
  const cols = ([["O que favorece a mudança", dir.o_que_favorece_a_mudanca, "c8"], ["O que dificulta a mudança", dir.o_que_dificulta_a_mudanca, "c2"], ["O que acompanhar", dir.o_que_acompanhar, "c3"]] as [string, unknown, string][])
    .filter(([, v]) => lista(v).length)
    .map(([t, v, cor]) => `\\begin{minipage}[t]{0.31\\linewidth}{\\color{${cor}}\\rule{\\linewidth}{2.4pt}}\\par\\vspace{5pt}${sub(t)}{\\small ${itensTex(v)}}\\end{minipage}`);
  return `\\begin{cartao}{c3}
{\\fmed\\large\\color{cfg}Para onde a fala aponta}\\par\\vspace{6pt}
${dir.para_onde_a_linguagem_aponta ? `${tx(dir.para_onde_a_linguagem_aponta)}\\par` : ""}
${cols.length ? `\\vspace{8pt}\\noindent ${cols.join("\\hfill")}\\par` : ""}
\\end{cartao}`;
}

/* ---------------- evolução ao longo das consultas ---------------- */

function mini(titulo: string, vals: (number | null)[], rotulos: string[], cor: string, fv: (v: number) => string, sel: Set<number>, gp: string): string {
  const ok = vals.map((v, i) => [i, v] as [number, number | null]).filter((x): x is [number, number] => x[1] != null);
  const lo = Math.min(...ok.map((x) => x[1])), hi = Math.max(...ok.map((x) => x[1]));
  const n = vals.length, H = 1.35;
  const X = (i: number) => 0.04 + (n === 1 ? 0.46 : (i * 0.92) / (n - 1));
  const Y = (v: number) => (hi === lo ? H / 2 : 0.1 + ((v - lo) / (hi - lo)) * (H - 0.2));
  const pts = ok.map(([i, v]) => `(${f3(X(i))},${f3(Y(v))})`);
  const fig: string[] = [`\\begin{tikzpicture}[x=\\linewidth,y=1cm]`, `\\path (0,0) rectangle (1,${H});`];
  if (ok.length > 1) {
    fig.push(`\\fill[${cor},fill opacity=0.12] (${f3(X(ok[0][0]))},0) -- ${pts.join(" -- ")} -- (${f3(X(ok[ok.length - 1][0]))},0) -- cycle;`);
    fig.push(`\\draw[${cor},line width=1.3pt,line join=round,line cap=round] ${pts.join(" -- ")};`);
  }
  ok.forEach(([i, v]) => fig.push(sel.has(i) ? `\\fill[${cor}] (${f3(X(i))},${f3(Y(v))}) circle (2.3pt);` : `\\filldraw[fill=white,draw=${cor},line width=0.9pt] (${f3(X(i))},${f3(Y(v))}) circle (1.6pt);`));
  fig.push("\\end{tikzpicture}");
  const pri = ok[0], ult = ok[ok.length - 1];
  const seta = ult[1] > pri[1] ? " ▲" : ult[1] < pri[1] ? " ▼" : "";
  return `\\begin{tcolorbox}[mini=${cor},equal height group=${gp}]
\\parbox[t][22pt][t]{\\linewidth}{\\fmed\\footnotesize\\color{cfg}${tx(titulo)}}\\par\\vspace{2pt}
\\noindent${fig.join("")}\\par\\vspace{3pt}
{\\fnum\\scriptsize\\color{cmuted}${tx(fv(pri[1]))} → ${tx(fv(ult[1]))}${seta} · ${tx(rotulos[pri[0]])} a ${tx(rotulos[ult[0]])}}
\\end{tcolorbox}`;
}

function evolucao(todas: ConsultaLas[], escolhidas: string[]): string {
  const cs = todas.filter((c) => c.las);
  if (cs.length < 2) return "";
  const rotulos = cs.map((c) => dataCurta(c.consulta));
  const sel = new Set(cs.map((c, i) => (escolhidas.includes(c.consulta) ? i : -1)).filter((i) => i >= 0));
  const pal = (l: L) => nm(g(l, "metadata.total_palavras_falante"));
  const porMil = (f: (l: L) => unknown) => (l: L) => { const p = pal(l), v = nm(f(l)); return p && v != null ? (v / p) * 1000 : null; };
  const P = (v: number) => `${Math.round(v * 100)}%`, N = (v: number) => fmt(Math.round(v * 10) / 10);
  const M: [string, string, (l: L) => unknown, (v: number) => string][] = [
    ["Palavras", "morfossintaxe", pal, N],
    ["Frases com subordinação", "morfossintaxe", (l) => g(l, "morfossintaxe.estrutura_sintatica.metricas_quantitativas.proporcao_sentencas_com_subordinacao"), P],
    ["Fala em primeira pessoa (eu)", "morfossintaxe", (l) => g(l, "morfossintaxe.pessoa_gramatical.metricas_quantitativas.distribuicao_proporcional.primeira_singular"), P],
    ["Emoção negativa, por mil palavras", "semantica", porMil((l) => g(l, "semantica.emocao_e_avaliacao.metricas_quantitativas.palavras_emocao_negativa")), N],
    ["Emoção positiva, por mil palavras", "semantica", porMil((l) => g(l, "semantica.emocao_e_avaliacao.metricas_quantitativas.palavras_emocao_positiva")), N],
    ["Absolutistas, por mil palavras", "semantica", porMil((l) => g(l, "semantica.emocao_e_avaliacao.metricas_quantitativas.palavras_absolutistas")), N],
    ["Pedidos e ordens", "pragmatica", (l) => g(l, "pragmatica.atos_de_fala.metricas_quantitativas.proporcoes.diretivos"), P],
    ["Tópicos da conversa", "coerencia", (l) => g(l, "coerencia.coerencia_textual.metricas_quantitativas.num_topicos"), N],
    ["Respostas mínimas", "complexidade", (l) => g(l, "complexidade.elaboracao.metricas_quantitativas.num_respostas_minimas"), N],
    ["Disfluências, por mil palavras", "fluencia", porMil((l) => g(l, "fluencia.metricas_quantitativas.disfluencias_comuns")), N],
    ["Fala no futuro", "consistencia", (l) => g(l, "consistencia.temporal.metricas_quantitativas.proporcoes.futuro"), P],
    ["Afetos que aumentam a potência", "predicao", (l) => g(l, "predicao.afetos_derivados.metricas_quantitativas.aumentam_a_potencia_de_agir"), N],
    ["Afetos que diminuem a potência", "predicao", (l) => g(l, "predicao.afetos_derivados.metricas_quantitativas.diminuem_a_potencia_de_agir"), N],
  ];
  const quadros: { t: string; vals: (number | null)[]; cor: string; fv: (v: number) => string }[] = [];
  for (const [t, dom, f, fv] of M) {
    const vals = cs.map((c) => { try { return nm(f(c.las as L)); } catch { return null; } });
    if (vals.filter((v) => v != null).length >= 2) quadros.push({ t, vals, cor: COR_DOM[dom], fv });
  }
  if (!quadros.length) return "";
  const linhas: string[] = [];
  for (let i = 0; i < quadros.length; i += 3) {
    const gp = novoGrupo();
    linhas.push(quadros.slice(i, i + 3).map((q) => mini(q.t, q.vals, rotulos, q.cor, q.fv, sel, gp)).join("\\hspace{0.017\\linewidth}"));
  }
  return `\\subsection{A fala ao longo das consultas}
{\\small\\color{cmuted}Cada quadro é uma medida da leitura da linguagem em todas as consultas que têm essa leitura; o ponto cheio é uma consulta escolhida para este documento.}\\par\\medskip
\\noindent ${linhas.join("\\par\\vspace{0.017\\linewidth}\\noindent ")}\\par`;
}

/* ---------------- seções ---------------- */

export interface ContextoLas {
  todas: ConsultaLas[];
  escolhidas: string[];
  rotulo: (c: string) => string;
  /** consultas cuja Visão geral entra no documento (lá vai o "Para onde a fala aponta") */
  naGeral: Set<string>;
}

export function rotuloLas(c: string): string {
  const m = /_(\d+)$/.exec(c);
  return `${dataLonga(c)}${m && m[1] !== "1" ? ` (${m[1]})` : ""}`;
}

export function secaoLas(ctx: ContextoLas, titulo: string): string {
  const cons = ctx.todas.filter((c) => c.las && ctx.escolhidas.includes(c.consulta));
  const partes = [`\\section{${tx(titulo)}}`];
  for (const c of cons) {
    const las = c.las as L, s = las.sintese_interpretativa || {}, meta = las.metadata || {};
    partes.push(`\\subsection{${tx(ctx.rotulo(c.consulta))}}`);
    if (meta.data_analise) partes.push(`{\\fmeta\\small\\color{cmuted}análise de ${tx(dataLonga(String(meta.data_analise)))}}\\par\\medskip`);
    if (s.perfil_linguistico_geral) partes.push(`\\begin{cartao}{c1}\n${tx(s.perfil_linguistico_geral)}\n\\end{cartao}`);
    if (!ctx.naGeral.has(c.consulta)) partes.push(cartaoDirecao(las));
    partes.push(`\\subsubsection*{Os 8 domínios}
{\\small\\color{cmuted}Da forma das frases à predição. Cada domínio traz o que foi contado e o que isso significa.}\\par\\medskip`);
    partes.push(...dominios(las));
    const achados = lista(s.achados_mais_salientes);
    if (s.analise_da_linguagem_integrada || achados.length) {
      partes.push(`\\subsubsection*{Síntese da leitura}
\\begin{cartao}{c2}
${paragrafos(s.analise_da_linguagem_integrada).map(tx).join("\n\n")}
${achados.length ? `\\par\\vspace{8pt}${sub("O que mais chama atenção")}${itensTex(achados)}` : ""}
\\end{cartao}`);
    }
  }
  partes.push(evolucao(ctx.todas, ctx.escolhidas));
  return partes.filter(Boolean).join("\n\n");
}

/* ---------------- Estudo Dimensional da Linguagem ---------------- */

const GRUPOS: [string, string, string][] = [["afetivo", "Afetivo", "c2"], ["cognitivo", "Cognitivo", "c3"], ["linguistico", "Linguístico", "c1"], ["relacional", "Relacional", "c5"]];
const NOMES_DIM: Record<string, string> = { tom_afetivo_e_ativacao: "Tom afetivo e ativação", afeto_posto_em_palavras: "Afeto posto em palavras", elaboracao: "Elaboração", perspectivas_e_certeza: "Perspectivas e certeza", explicacao_e_agencia: "Explicação e agência", tempo_e_repeticao: "Tempo e repetição", organizacao_do_discurso: "Organização do discurso", uso_comunicativo: "Uso comunicativo", lugar_de_si_e_dos_outros: "Lugar de si e dos outros", mentalizacao: "Mentalização", apego_no_discurso: "Apego no discurso" };
const nomeDim = (k: string) => NOMES_DIM[k] || rot(k).charAt(0).toUpperCase() + rot(k).slice(1);
const REFS: [string, RegExp][] = [["Big Five", /big\s*five/i], ["RDoC", /rdoc/i], ["HiTOP", /hitop/i], ["WHODAS 2.0", /whodas/i], ["PERMA", /perma/i], ["Teoria de redes", /teoria de redes|network/i], ["Neurodesenvolvimento", /neurodesenvolv/i]];
const NOMES_INT: Record<string, string> = { traco: "Traço", sofrimento: "Sofrimento", sistemas: "Sistemas", sustentacao: "O que sustenta", preservado: "O que está preservado", funcionamento: "Funcionamento", neurodesenvolvimento: "Neurodesenvolvimento" };
const NOMES_REF: Record<string, string> = { big_five: "Big Five", hitop: "HiTOP", rdoc: "RDoC", teoria_de_redes: "Teoria de redes", perma: "PERMA", whodas: "WHODAS 2.0", neurodesenvolvimento: "Neurodesenvolvimento" };

function mapaReferenciais(edl: L): string {
  const linhas: { k: string; d: L; cor: string }[] = [];
  GRUPOS.forEach(([chave, , cor]) => Object.entries((edl[chave] as L) || {}).forEach(([k, d]) => linhas.push({ k, d: d as L, cor })));
  if (!linhas.length) return "";
  const cont = REFS.map(([, re]) => linhas.filter((l) => re.test(String(l.d.referenciais || ""))).length);
  const cab = REFS.map(([n], i) => `{\\fmeta\\scriptsize\\color{cmuted}${tx(n)} · ${cont[i]}}`).join(" & ");
  const corpo = linhas.map((l) => `{\\small ${tx(nomeDim(l.k))}} & ${REFS.map(([, re]) => (re.test(String(l.d.referenciais || "")) ? `\\tikz\\fill[${l.cor}] (0,0) circle (3.3pt);` : "")).join(" & ")}\\\\[2pt]`).join("\n\\noalign{{\\color{cline}\\hrule height 0.4pt}}\n");
  return `\\begin{cartao}{c4}
{\\fmed\\normalsize\\color{cfg}Que referenciais cada dimensão aciona}\\par\\vspace{6pt}
{\\setlength{\\tabcolsep}{3pt}\\renewcommand{\\arraystretch}{1.25}
\\noindent\\begin{tabular}{@{}L{3.9cm}*{7}{>{\\centering\\arraybackslash}m{1.42cm}}@{}}
 & ${cab}\\\\[3pt]
${corpo}
\\end{tabular}}
\\end{cartao}`;
}

export function secaoEdl(ctx: ContextoLas, titulo: string): string {
  const cons = ctx.todas.filter((c) => c.edl && ctx.escolhidas.includes(c.consulta));
  const partes = [`\\section{${tx(titulo)}}`];
  for (const c of cons) {
    const edl = c.edl as L, m = edl.metadata || {};
    const total = GRUPOS.reduce((s, [k]) => s + Object.keys((edl[k] as L) || {}).length, 0);
    partes.push(`\\subsection{${tx(ctx.rotulo(c.consulta))}}`);
    partes.push(`{\\fmeta\\small\\color{cmuted}${[`${total} dimensões em ${GRUPOS.length} grupos`, m.data_analise ? `análise de ${dataLonga(String(m.data_analise))}` : ""].filter(Boolean).map(tx).join(" · ")}}\\par\\medskip`);
    partes.push(`\\begin{cartao}{c3}
${m.contexto ? `${tx(m.contexto)}\\par\\vspace{8pt}` : ""}
${composicao("", GRUPOS.map(([k, n, cor]) => ({ rotulo: n, valor: Object.keys((edl[k] as L) || {}).length, cor })))}
\\end{cartao}`);
    partes.push(mapaReferenciais(edl));
    for (const [chave, nome, cor] of GRUPOS) {
      const dims = Object.entries((edl[chave] as L) || {});
      if (!dims.length) continue;
      partes.push(`\\grupo{${cor}}{${tx(nome)}}{${dims.length} ${dims.length === 1 ? "dimensão" : "dimensões"}}`);
      for (const [k, d] of dims as [string, L][]) {
        const refs = REFS.filter(([, re]) => re.test(String(d.referenciais || ""))).map(([n]) => n);
        partes.push(`\\begin{cartao}{${cor}}
{\\fmed\\normalsize\\color{cfg}${tx(nomeDim(k))}}\\par\\vspace{5pt}
${d.o_que_apareceu ? `{\\small ${tx(d.o_que_apareceu)}}\\par` : ""}
${refs.length ? `\\vspace{6pt}${chips(refs, cor)}` : ""}
\\end{cartao}`);
      }
    }
    const li = Object.entries((edl.leitura_integrada as L) || {}).filter(([, v]) => v);
    if (li.length) {
      partes.push("\\subsubsection*{Leitura integrada}");
      li.forEach(([k, v], i) => partes.push(`\\begin{cartao}{${PALETA[i % PALETA.length]}}
{\\fmed\\normalsize\\color{cfg}${tx(NOMES_INT[k] || rot(k))}}\\par\\vspace{5pt}
{\\small ${tx(String(v))}}
\\end{cartao}`));
    }
    const corr = Object.entries((g(c.las || {}, "sintese_interpretativa.correlacao_com_referenciais") as L) || {}).filter(([, v]) => v);
    if (corr.length) {
      partes.push("\\subsubsection*{Pelos referenciais}");
      corr.forEach(([k, v]) => partes.push(`\\begin{cartao}{cref}
{\\fmed\\normalsize\\color{cfg}${tx(NOMES_REF[k] || rot(k))}}\\par\\vspace{5pt}
{\\small ${tx(String(v))}}
\\end{cartao}`));
    }
    if (edl.sintese) {
      partes.push(`\\subsubsection*{Síntese}
\\begin{cartao}{c1}
${paragrafos(edl.sintese).map(tx).join("\n\n")}
\\end{cartao}`);
    }
  }
  return partes.filter(Boolean).join("\n\n");
}

/* ---------------- ao longo das consultas (leitura longitudinal, skill longitudinal do plugin las) ---------------- */

/** As medidas de cada domínio que viram série ao longo das consultas (as mesmas da página). */
function medidas(las: L): Record<string, { comps: [string, Item[]][]; nums: Item[] }> {
  const m = (b: string) => MQ(las, b);
  const es = m("morfossintaxe.estrutura_sintatica"), pg = m("morfossintaxe.pessoa_gramatical");
  const tr = m("semantica.transitividade"), em = m("semantica.emocao_e_avaliacao"), af = m("semantica.afetos"), mt = m("semantica.metaforas_e_simbolos");
  const at = m("pragmatica.atos_de_fala"), md = m("pragmatica.modalizacao"), po = m("pragmatica.posicionamento");
  const co = m("coerencia.coesao"), ct = m("coerencia.coerencia_textual"), cm = m("coerencia.coerencia_semantica");
  const el = m("complexidade.elaboracao");
  const fl = (las.fluencia || {}).metricas_quantitativas || {};
  const tp = m("consistencia.temporal"), nr = m("consistencia.narrativa"), nc = m("consistencia.nao_contradicao"), an = m("consistencia.antecipacao");
  const ad = m("predicao.afetos_derivados"), inc = m("predicao.inconsciente");
  const tot = (o: L, k: string) => { const v = o[k]; return v && typeof v === "object" ? (typeof v.total === "number" ? v.total : nm(v)) : v; };
  const quebras = (nm(cm.num_quebras_primeira_ordem) || 0) + (nm(cm.num_quebras_segunda_ordem) || 0);
  return {
    morfossintaxe: { comps: [
      ["Tipos de frase", obj(es.tipos_sentencas)],
      ["Complexidade das frases", [{ rotulo: "simples", valor: g(es, "complexidade_distribuicao.simples") }, { rotulo: "coordenadas", valor: g(es, "complexidade_distribuicao.composta_coordenacao") }, { rotulo: "subordinadas", valor: g(es, "complexidade_distribuicao.composta_subordinacao") }]],
      ["De quem a fala fala", [{ rotulo: "eu", valor: tot(pg, "primeira_singular") }, { rotulo: "nós", valor: tot(pg, "primeira_plural") }, { rotulo: "você (quem escuta)", valor: pg.segunda_pessoa_interlocutor }, { rotulo: "você (genérico)", valor: pg.voce_indeterminado }, { rotulo: "ele, ela, eles", valor: pg.terceira_pessoa }]],
    ], nums: [{ rotulo: "palavras da pessoa", valor: nm(g(las, "metadata.total_palavras_falante")) }] },
    semantica: { comps: [
      ["Palavras de emoção", [{ rotulo: "positivas", valor: em.palavras_emocao_positiva, cor: "c8" }, { rotulo: "negativas", valor: em.palavras_emocao_negativa, cor: "c2" }]],
      ["Nas frases, quem fala…", [{ rotulo: "faz", valor: tr.falante_como_ator_de_processo_material }, { rotulo: "sofre a ação", valor: tr.falante_como_meta_de_processo_material }, { rotulo: "sente e pensa", valor: tr.falante_como_experienciador_de_processo_mental }, { rotulo: "é descrito", valor: tr.falante_como_portador_de_atributo }]],
      ["Afetos primários", obj(af.por_afeto_primario)],
    ], nums: [{ rotulo: "palavras absolutistas", valor: nm(em.palavras_absolutistas) }, { rotulo: "metáforas", valor: nm(mt.num_metaforas) }, { rotulo: "metáforas novas", valor: nm(mt.num_metaforas_novas) }, { rotulo: "símbolos que voltam", valor: nm(mt.num_simbolos_recorrentes) }] },
    pragmatica: { comps: [
      ["O que a fala faz", [{ rotulo: "afirma", valor: at.assertivos }, { rotulo: "pede ou ordena", valor: at.diretivos }, { rotulo: "se compromete", valor: at.comissivos }, { rotulo: "expressa", valor: at.expressivos }, { rotulo: "declara", valor: at.declarativos }]],
      ["Certeza e obrigação", [{ rotulo: "certeza", valor: g(md, "epistemica.asseverativa") }, { rotulo: "quase certeza", valor: g(md, "epistemica.quase_asseverativa") }, { rotulo: "delimita", valor: g(md, "epistemica.delimitadora") }, { rotulo: "obrigação", valor: md.deontica }, { rotulo: "avaliação", valor: md.avaliativa }]],
    ], nums: [{ rotulo: "pedidos de licença e desculpas", valor: nm(po.num_pedidos_de_permissao_e_desculpas) }, { rotulo: "negações sem ninguém perguntar", valor: nm(po.num_negacoes_nao_solicitadas) }, { rotulo: "falas dos outros sobre ele", valor: nm(po.num_discurso_relatado_sobre_o_falante) }, { rotulo: "pedidos indiretos", valor: nm(at.num_atos_indiretos) }] },
    coerencia: { comps: [["Como liga as ideias", obj(co.conectivos)]],
      nums: [{ rotulo: "tópicos", valor: nm(ct.num_topicos) }, { rotulo: "retornos a um tópico", valor: nm(ct.num_retornos_de_topico) }, { rotulo: "trocas de assunto sem aviso", valor: nm(ct.num_mudancas_de_topico_sem_marca) }, { rotulo: "quebras de sentido", valor: quebras }] },
    complexidade: { comps: [["Explica ou responde curto", [{ rotulo: "explica causa ou consequência", valor: el.num_trechos_com_explicacao_de_causa_ou_consequencia }, { rotulo: "respostas mínimas", valor: el.num_respostas_minimas }]]],
      nums: [{ rotulo: "grau de elaboração", valor: el.grau_de_elaboracao }] },
    fluencia: { comps: [["Disfluências", obj(fl.disfluencias)]],
      nums: [{ rotulo: "frases abandonadas", valor: nm(fl.enunciados_abandonados_sem_reparo) }, { rotulo: "bloqueios", valor: nm(fl.bloqueios) }, { rotulo: "disfluências de gagueira", valor: nm(fl.disfluencias_gagas) }] },
    consistencia: { comps: [
      ["Tempo da fala", [{ rotulo: "passado", valor: tp.referencias_ao_passado }, { rotulo: "presente", valor: tp.referencias_ao_presente }, { rotulo: "futuro", valor: tp.referencias_ao_futuro }]],
      ["Narrativas", [{ rotulo: "completas", valor: nr.num_narrativas_completas, cor: "c7" }, { rotulo: "sem resolução", valor: nr.num_narrativas_sem_resolucao, cor: "c2" }]],
      ["O que antecipa e o que relata", [{ rotulo: "se sustenta", valor: an.sustentadas_no_relato, cor: "c8" }, { rotulo: "é contradito", valor: an.contraditas_no_relato, cor: "c2" }, { rotulo: "sem relação", valor: an.sem_relacao_no_relato, cor: "c4" }]],
    ], nums: [{ rotulo: "contradições", valor: nm(nc.num_contradicoes) }, { rotulo: "mudanças de posição assumidas", valor: nm(nc.num_mudancas_de_posicao_marcadas) }] },
    predicao: { comps: [["Potência de agir", [{ rotulo: "afetos que aumentam", valor: ad.aumentam_a_potencia_de_agir, cor: "c8" }, { rotulo: "afetos que diminuem", valor: ad.diminuem_a_potencia_de_agir, cor: "c2" }]]],
      nums: [{ rotulo: "marcadores do inconsciente", valor: nm(inc.num_marcadores) }] },
  };
}

/** A mesma barra empilhada, uma linha por consulta (proporções), com a legenda uma vez embaixo. */
function composicaoSerie(titulo: string, linhas: { data: string; itens: Item[] }[]): string {
  const cores = new Map<string, string>();
  for (const l of linhas) l.itens.forEach((d) => { if (!cores.has(d.rotulo)) cores.set(d.rotulo, d.cor || PALETA[cores.size % PALETA.length]); });
  if (!cores.size) return "";
  const rows = linhas.map((l) => {
    const v = l.itens.map((d) => ({ n: nm(d.valor), cor: cores.get(d.rotulo) as string })).filter((d): d is { n: number; cor: string } => d.n != null && d.n > 0);
    const total = v.reduce((s, d) => s + d.n, 0);
    const segs: string[] = [];
    let acc = 0;
    for (const d of v) {
      const a = acc / total; acc += d.n;
      const b = acc / total, fim = b > 0.9999 ? 1 : Math.max(a + 0.003, b - 0.004);
      segs.push(`\\fill[${d.cor}] (${f3(a)},0) rectangle (${f3(fim)},6);`);
    }
    return `\\noindent\\makebox[1.15cm][l]{\\fnum\\scriptsize\\color{cmuted}${tx(l.data)}}\\begin{minipage}{\\dimexpr\\linewidth-1.15cm\\relax}\\begin{tikzpicture}[x=\\linewidth,y=1pt]\\begin{scope}\\clip[rounded corners=3pt] (0,0) rectangle (1,6);\\fill[cgrid] (0,0) rectangle (1,6);${segs.join("")}\\end{scope}\\end{tikzpicture}\\end{minipage}\\par\\vspace{2.5pt}`;
  });
  const leg = [...cores.entries()].map(([r, c]) => `\\mbox{\\qcor{${c}}\\,${tx(r)}}`).join("\\hspace{9pt plus 3pt}\\allowbreak ");
  return `${sub(titulo)}${rows.join("\n")}\\vspace{1pt}{\\fmeta\\scriptsize\\color{cmuted}\\raggedright ${leg}\\par}`;
}

/** Números em destaque com a sequência das consultas (a → b → c). */
function numerosSerie(series: { rotulo: string; vals: unknown[] }[], cor: string): string {
  const v = series.filter((s) => s.vals.some((x) => !vazio(x)));
  if (!v.length) return "";
  const linhas: string[] = [];
  const porLinha = v.length === 1 ? 1 : v.length === 2 ? 2 : 3;
  const larg = porLinha === 1 ? 0.6 : porLinha === 2 ? 0.49 : 0.32;
  for (let i = 0; i < v.length; i += porLinha) {
    const gp = novoGrupo();
    linhas.push(v.slice(i, i + porLinha).map((s) => {
      const seq = s.vals.map((x) => (vazio(x) ? "—" : typeof x === "number" ? fmt(x) : tx(String(x)))).join(" → ");
      return `\\begin{minipage}[t]{${larg}\\linewidth}\\begin{tcolorbox}[numero,equal height group=${gp}]{\\fnum\\normalsize\\color{${cor}}${seq}}\\par\\vspace{2pt}{\\fmeta\\scriptsize\\color{cmuted}${tx(s.rotulo)}}\\end{tcolorbox}\\end{minipage}`;
    }).join(`\\hspace{${porLinha === 3 ? "0.02" : "0.02"}\\linewidth}`));
  }
  return `\\noindent ${linhas.join("\\par\\vspace{0.02\\linewidth}\\noindent ")}\\par`;
}

/** Os três textos de um percurso (o que mudou, o que se manteve, leitura). */
function percursoTex(p: L | undefined, cor: string): string {
  if (!p) return "";
  return ([["O que mudou", p.o_que_mudou], ["O que se manteve", p.o_que_se_manteve], ["Leitura", p.leitura]] as [string, unknown][])
    .filter(([, t]) => !vazio(t))
    .map(([r, t]) => `{\\fmed\\small\\color{${cor}}${r}}\\par\\nobreak\\vspace{2pt}{\\small ${tx(String(t))}}\\par`)
    .join("\\vspace{6pt}\n");
}

export function secaoLasLongo(ctx: ContextoLas, longo: L, titulo: string): string {
  const cs = ctx.todas.filter((c) => c.las);
  const datas = cs.map((c) => dataCurta(c.consulta));
  const meds = cs.map((c) => medidas(c.las as L));
  const doms = (longo.dominios as L) || {};
  const partes = [`\\section{${tx(titulo)}}`];
  partes.push(`{\\fmeta\\small\\color{cmuted}${cs.length} consultas · ${tx(dataLonga(cs[0].consulta))} a ${tx(dataLonga(cs[cs.length - 1].consulta))}}\\par\\medskip`);
  if (longo.abertura) partes.push(`\\begin{cartao}{c1}\n${paragrafos(longo.abertura).map(tx).join("\n\n")}\n\\end{cartao}`);
  partes.push(`\\subsubsection*{Os 8 domínios ao longo das consultas}
{\\small\\color{cmuted}Cada barra é uma consulta, na proporção de cada parte; os números seguem a ordem das consultas.}\\par\\medskip`);
  Object.keys(NOMES_DOM).forEach((dom, i) => {
    const cor = COR_DOM[dom];
    const base = meds[0][dom];
    const comps = base.comps.map(([t], j) => meia(composicaoSerie(t, meds.map((m, k) => ({ data: datas[k], itens: m[dom].comps[j][1] })))));
    const nums = cheia(numerosSerie(base.nums.map((n, j) => ({ rotulo: n.rotulo, vals: meds.map((m) => m[dom].nums[j].valor) })), cor));
    partes.push(`\\begin{cartao}{${cor}}
\\domcab{${cor}}{${i + 1}}{${tx(NOMES_DOM[dom])}}
${arrumar([...comps, nums])}
\\vspace{9pt}
${percursoTex(doms[dom], cor)}
\\end{cartao}`);
  });
  const dir = (longo.direcao as L) || null;
  if (dir) {
    const cols = ([["O que favorece a mudança", dir.o_que_favorece_a_mudanca, "c8"], ["O que dificulta a mudança", dir.o_que_dificulta_a_mudanca, "c2"], ["O que acompanhar", dir.o_que_acompanhar, "c3"]] as [string, unknown, string][])
      .filter(([, v]) => lista(v).length)
      .map(([t, v, cor]) => `\\begin{minipage}[t]{0.31\\linewidth}{\\color{${cor}}\\rule{\\linewidth}{2.4pt}}\\par\\vspace{5pt}${sub(t)}{\\small ${itensTex(v)}}\\end{minipage}`);
    partes.push(`\\begin{cartao}{c3}
{\\fmed\\large\\color{cfg}Para onde a fala aponta ao longo das consultas}\\par\\vspace{6pt}
${dir.percurso ? `${tx(dir.percurso)}\\par` : ""}
${dir.o_que_e_constante ? `\\vspace{6pt}{\\fmed\\small\\color{c3}O que é constante}\\par\\nobreak\\vspace{2pt}{\\small ${tx(dir.o_que_e_constante)}}\\par` : ""}
${dir.o_que_e_novo ? `\\vspace{6pt}{\\fmed\\small\\color{c3}O que é novo}\\par\\nobreak\\vspace{2pt}{\\small ${tx(dir.o_que_e_novo)}}\\par` : ""}
${cols.length ? `\\vspace{8pt}\\noindent ${cols.join("\\hfill")}\\par` : ""}
\\end{cartao}`);
  }
  partes.push(evolucao(ctx.todas, cs.map((c) => c.consulta)));
  return partes.filter(Boolean).join("\n\n");
}

function quadroReferenciaisSerie(cs: ConsultaLas[]): string {
  const comEdl = cs.filter((c) => c.edl);
  if (!comEdl.length) return "";
  const dims: { grupo: string; k: string; cor: string }[] = [];
  GRUPOS.forEach(([grupo, , cor]) => {
    const ks = new Set<string>();
    comEdl.forEach((c) => Object.keys(((c.edl as L)[grupo] as L) || {}).forEach((k) => ks.add(k)));
    ks.forEach((k) => dims.push({ grupo, k, cor }));
  });
  const n = cs.length, colW = Math.min(2.4, (15.4 - 4.1) / n);
  const cel = (c: ConsultaLas, d: { grupo: string; k: string; cor: string }) => {
    const dd = c.edl ? (((c.edl as L)[d.grupo] as L) || {})[d.k] : null;
    if (!dd) return "{\\scriptsize\\color{cmuted}—}";
    const refs = String((dd as L).referenciais || "");
    return `\\tikz{${REFS.map(([, re], i) => `\\fill[${re.test(refs) ? d.cor : "cline"},rounded corners=0.8pt] (${i * 6}pt,0) rectangle +(4.4pt,4.4pt);`).join("")}}`;
  };
  return `\\begin{cartao}{c4}
{\\fmed\\normalsize\\color{cfg}Que referenciais cada dimensão acionou em cada consulta}\\par\\vspace{3pt}
{\\fmeta\\scriptsize\\color{cmuted}Cada quadrado é um referencial, nesta ordem: ${REFS.map(([r]) => tx(r)).join(", ")}. Quadrado cheio: a dimensão acionou aquele referencial na consulta.}\\par\\vspace{6pt}
{\\setlength{\\tabcolsep}{3pt}\\renewcommand{\\arraystretch}{1.3}
\\noindent\\begin{tabular}{@{}L{4.1cm}*{${n}}{>{\\centering\\arraybackslash}m{${f3(colW)}cm}}@{}}
 & ${cs.map((c) => `{\\fnum\\scriptsize\\color{cmuted}${tx(dataCurta(c.consulta))}}`).join(" & ")}\\\\[2pt]
${dims.map((d) => `{\\small ${tx(nomeDim(d.k))}} & ${cs.map((c) => cel(c, d)).join(" & ")}\\\\`).join("\n\\noalign{{\\color{cline}\\hrule height 0.4pt}}\n")}
\\end{tabular}}
\\end{cartao}`;
}

export function secaoEdlLongo(ctx: ContextoLas, longo: L, titulo: string): string {
  const cs = ctx.todas.filter((c) => c.las);
  const partes = [`\\section{${tx(titulo)}}`];
  const nEdl = cs.filter((c) => c.edl).length;
  partes.push(`{\\fmeta\\small\\color{cmuted}${nEdl} ${nEdl === 1 ? "consulta com estudo dimensional" : "consultas com estudo dimensional"} · ${tx(dataLonga(cs[0].consulta))} a ${tx(dataLonga(cs[cs.length - 1].consulta))}}\\par\\medskip`);
  partes.push(quadroReferenciaisSerie(cs));
  for (const [chave, nome, cor] of GRUPOS) {
    const dims = Object.entries((longo[chave] as L) || {});
    if (!dims.length) continue;
    partes.push(`\\grupo{${cor}}{${tx(nome)}}{${dims.length} ${dims.length === 1 ? "dimensão" : "dimensões"}}`);
    for (const [k, p] of dims as [string, L][]) {
      const refs = REFS.filter(([, re]) => cs.some((c) => c.edl && re.test(String(((((c.edl as L)[chave] as L) || {})[k] as L | undefined)?.referenciais || "")))).map(([r]) => r);
      partes.push(`\\begin{cartao}{${cor}}
{\\fmed\\normalsize\\color{cfg}${tx(nomeDim(k))}}\\par\\vspace{6pt}
${percursoTex(p, cor)}
${refs.length ? `\\vspace{6pt}${chips(refs, cor)}` : ""}
\\end{cartao}`);
    }
  }
  const li = Object.entries((longo.leitura_integrada as L) || {}).filter(([, v]) => v);
  if (li.length) {
    partes.push("\\subsubsection*{Leitura integrada ao longo das consultas}");
    li.forEach(([k, v], i) => partes.push(`\\begin{cartao}{${PALETA[i % PALETA.length]}}
{\\fmed\\normalsize\\color{cfg}${tx(NOMES_INT[k] || rot(k))}}\\par\\vspace{5pt}
{\\small ${tx(String(v))}}
\\end{cartao}`));
  }
  if (longo.sintese) partes.push(`\\subsubsection*{Síntese}
\\begin{cartao}{c1}
${paragrafos(longo.sintese).map(tx).join("\n\n")}
\\end{cartao}`);
  return partes.filter(Boolean).join("\n\n");
}
