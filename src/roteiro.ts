/**
 * Roteiro do "Grafo em movimento": o texto de cada passo, para a página animada e para o PDF.
 * O texto diz o que cada parte do grafo quer dizer, com o conteúdo que já está nos JSON
 * (resumos e falas dos eventos, descrições dos fluxos e caminhos, insights do GEM, síntese
 * da ASL) e, quando existe, o que o modelo escreveu sobre a mudança nos assuntos.
 * Sem identificadores, notações nem valores.
 */
import { lerConsultasCompletas, montarPainel, rotuloDe } from "./dados";
import { validarNome } from "./bucket";
import { temasDoPaciente, type Temas } from "./temas";
import { estadoLeitura } from "./agente";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type J = any;
export type Bloco =
  | { p: string; nota?: boolean }
  | { h: string }
  | { q: string; nota?: string; cod?: string }
  | { itens: { b: string; rotulo?: string; t: string }[] }
  | { dl: [string, string][] }
  | { ul: string[] };
export type Cena = { tipo: "gem"; modo: "all" | "aje" | "ire" | "e" | "epe"; i?: number } | { tipo: "long"; k: number } | { tipo: "barras"; modo: "e" | "epe" };
export interface Passo { sec: "gem" | "aje" | "ire" | "e" | "epe" | "long"; titulo: string; blocos: Bloco[]; cena: Cena }
export interface Roteiro { slug: string; consultas: Record<string, Passo[]>; longo: Passo[] }

const limpa = (s: unknown): string => {
  const t = String(s ?? "")
    .replace(/^\s*(DIAGN[ÓO]STICO|PROGN[ÓO]STICO)\s*:\s*/i, "")
    .replace(/\s*\((?:\s*(?:EPE|[EFCP])_?\d+\w*\s*[,;e/-]?)+\)/g, "")
    .replace(/\b(?:EPE|[EFC])_?\d+_[A-Z0-9_]+\b/g, "")
    .replace(/\s{2,}/g, " ").replace(/\s+([.,;:])/g, "$1").trim();
  return t ? t[0].toUpperCase() + t.slice(1) : t;
};
const papel = (tipo: unknown) => (/alavanc/i.test(String(tipo)) ? "recurso" : /atrit/i.test(String(tipo)) ? "fonte de sofrimento" : "");
const frase = (s: string) => (s && !/[.!?…]$/.test(s) ? s + "." : s);

export function montarRoteiro(slug: string, todas: { consulta: string; data: string; asl: J; gem: J }[], temas: Temas | null, compl: J | null): Roteiro {
  const painel = montarPainel(slug, todas as never);
  const nomeC = new Map<string, string>(), tipoC = new Map<string, string>(), nomeF = new Map<string, string>(), nomeP = new Map<string, string>();
  painel.clusters.forEach((c) => { nomeC.set(`${c.consulta}|${c.cluster_id}`, String(c.nome)); tipoC.set(`${c.consulta}|${c.cluster_id}`, String(c.tipo)); });
  painel.fluxos.forEach((f) => nomeF.set(`${f.consulta}|${f.flow_id}`, String(f.titulo)));
  painel.caminhos.forEach((p) => nomeP.set(`${p.consulta}|${p.pathway_id}`, String(p.titulo)));
  const rot = new Map(painel.consultas.map((c) => [String(c.consulta), c]));
  const consultas: Record<string, Passo[]> = {};
  const resumoDe = new Map<string, string>(); // consulta|cluster_id → o que o tema reúne

  for (const c of todas) {
    const C = c.consulta, G = c.gem?.gem ?? {}, a = c.asl ?? {};
    const ev: J[] = G.aje ?? [], cl: J[] = G.ire ?? [], fl: J[] = G.e ?? [], ep: J[] = G.epe ?? [];
    const byE = new Map(ev.map((e) => [e.event_id, e]));
    const cn = (id: string) => nomeC.get(`${C}|${id}`) ?? id;
    const fala = (id: string): Bloco | null => { const e = byE.get(id); return e ? { q: String(e.literal_text || e.semantic_summary || ""), nota: e.literal_text ? limpa(e.semantic_summary) : undefined } : null; };
    const reune = (k: J, n = 99) => (k.events ?? []).map((id: string) => byE.get(id)?.semantic_summary).filter(Boolean).slice(0, n).map((s: string) => frase(limpa(s))).join(" ");
    cl.forEach((k) => resumoDe.set(`${C}|${k.cluster_id}`, reune(k, 2)));
    const R = String(rot.get(C)?.rotulo ?? C);
    const cx = a.contexto_identificado ?? {}, si = a.sintese_interpretativa ?? {};
    const passos: Passo[] = [];

    passos.push({ sec: "gem", titulo: `${R}: do que se tratou`, cena: { tipo: "gem", modo: "all" }, blocos: [
      ...[cx.dinamica_interacional, si.perfil_linguistico_geral].filter(Boolean).map((t: string) => ({ p: limpa(t) })),
      { p: "No desenho: os círculos pequenos são momentos da fala; os grupos são os temas que os reúnem; as setas mostram o que levou a quê e por onde pode haver saída.", nota: true },
    ] });

    passos.push({ sec: "aje", titulo: "O que foi dito", cena: { tipo: "gem", modo: "aje" }, blocos: [
      { p: "Os momentos da fala na ordem em que apareceram, com o código que cada um tem no desenho. Passe o cursor ou toque num círculo para ver o nome, o resumo e a fala. No desenho, quanto mais alto, mais positivo o momento; quanto maior o círculo, mais intenso.", nota: true },
      ...ev.map((e, n) => ({ q: String(e.literal_text || ""), nota: limpa(e.semantic_summary), cod: `${(/^E0*(\d+)/i.exec(String(e.event_id)) ? "E" + RegExp.$1 : "E" + (n + 1))} · ${rotuloDe(e.nome, e.event_id)}` })),
    ] });

    passos.push({ sec: "ire", titulo: "Os temas da consulta", cena: { tipo: "gem", modo: "ire" }, blocos: [
      { p: "Os momentos se juntam por assunto. Alguns temas são fonte de sofrimento; outros são recursos, pontos de apoio para a mudança.", nota: true },
      { itens: cl.map((k) => ({ b: cn(k.cluster_id), rotulo: papel((k.classificacao_epe ?? k.classificacao_emergenabilidade)), t: reune(k) })) },
    ] });

    fl.forEach((f, i) => {
      const destino = (f.target_clusters ?? []).map((id: string) => cn(id));
      passos.push({ sec: "e", titulo: nomeF.get(`${C}|${f.flow_id}`) ?? String(f.flow_id), cena: { tipo: "gem", modo: "e", i }, blocos: [
        { p: limpa(f.description) },
        ...(f.mapped_dimensions?.narrative ? [{ p: frase(limpa(f.mapped_dimensions.narrative)) }] : []),
        { h: "De onde parte" },
        ...((f.source_events ?? []).map(fala).filter(Boolean) as Bloco[]),
        ...(destino.length ? [{ h: "Aonde chega" } as Bloco, { itens: (f.target_clusters ?? []).map((id: string) => ({ b: cn(id), rotulo: papel(tipoC.get(`${C}|${id}`)), t: resumoDe.get(`${C}|${id}`) ?? "" })) } as Bloco] : []),
      ] });
    });

    ep.map((p, i) => ({ p, i })).sort((x, y) => (y.p.emergenable_potential_score || 0) - (x.p.emergenable_potential_score || 0)).forEach(({ p, i }) => {
      const nomes = (ids: string[]) => (ids ?? []).map((id) => cn(id)).join("; ");
      passos.push({ sec: "epe", titulo: nomeP.get(`${C}|${p.pathway_id}`) ?? String(p.pathway_id), cena: { tipo: "gem", modo: "epe", i }, blocos: [
        { p: limpa(p.description) },
        { dl: ([["De onde parte", nomes(p.source_friction_clusters)], ["Para onde leva", nomes(p.leverage_clusters)], ["O que precisa acontecer", limpa(p.required_conditions)]] as [string, string][]).filter(([, v]) => v) },
        ...((p.key_leverage_events ?? []).length ? [{ h: "Falas que mostram essa saída" } as Bloco] : []),
        ...((p.key_leverage_events ?? []).map(fala).filter(Boolean) as Bloco[]),
      ] });
    });

    const ins: string[] = (c.gem?.key_insights ?? []).map(limpa).filter(Boolean);
    if (ins.length || si.consideracoes_finais) passos.push({ sec: "gem", titulo: "O que a consulta mostra", cena: { tipo: "gem", modo: "all" }, blocos: [
      ...ins.map((t) => ({ p: t })),
      ...(si.consideracoes_finais ? [{ p: limpa(si.consideracoes_finais) }] : []),
    ] });
    consultas[C] = passos;
  }

  /* ao longo das consultas: a mesma regra de continuidade da animação (grafo.html, prepLong) */
  const longo: Passo[] = [];
  if (todas.length > 1) {
    const lig = temas?.ligacoes ?? [];
    let prevKey = new Map<string, string>(); let nk = 0;
    todas.forEach((c, k) => {
      const C = c.consulta, cl: J[] = (c.gem?.gem?.ire ?? []).map((x: J) => ({ ...x, id: `${C}|${x.cluster_id}` }));
      const key = new Map<string, string>(), de = new Map<string, string>(), usados = new Set<string>();
      if (k > 0) {
        const cand: { a: string; b: string; s: number }[] = [];
        cl.forEach((b) => lig.filter((l) => l.para === b.id && prevKey.has(l.de)).forEach((l) => cand.push({ b: b.id, a: l.de, s: l.semelhanca })));
        cand.sort((x, y) => y.s - x.s).forEach(({ a, b }) => { const ka = prevKey.get(a) as string; if (key.has(b) || usados.has(ka)) return; key.set(b, ka); usados.add(ka); de.set(b, a); });
      }
      cl.forEach((b) => { if (!key.has(b.id)) key.set(b.id, `t${nk++}`); });
      const vivos = new Set(key.values());
      const fim = k > 0 ? [...prevKey.keys()].filter((a) => !vivos.has(prevKey.get(a) as string)) : [];
      const item = (b: J, antes?: string) => ({ b: nomeC.get(b.id) ?? b.cluster_id, rotulo: papel((b.classificacao_epe ?? b.classificacao_emergenabilidade)), t: `${antes ? `Na consulta anterior aparecia como “${antes}”. ` : ""}${resumoDe.get(b.id) ?? ""}` });
      const si = c.asl?.sintese_interpretativa ?? {};
      const blocos: Bloco[] = [];
      if (si.perfil_linguistico_geral) blocos.push({ p: limpa(si.perfil_linguistico_geral) });
      if (k === 0) {
        blocos.push({ p: "Cada círculo é um tema desta consulta. Nas seguintes, o tema que continua fica no mesmo lugar, o que entra ocupa um espaço livre e o que não volta sai.", nota: true });
        blocos.push({ itens: cl.map((b) => item(b)) });
      } else {
        const cont = cl.filter((b) => de.has(b.id)), novos = cl.filter((b) => !de.has(b.id));
        if (cont.length) blocos.push({ h: "Continuam" }, { itens: cont.map((b) => item(b, nomeC.get(de.get(b.id) as string))) });
        if (novos.length) blocos.push({ h: "Entram" }, { itens: novos.map((b) => item(b)) });
        if (fim.length) blocos.push({ h: "Não voltam nesta consulta" }, { ul: fim.map((a) => nomeC.get(a) ?? a) });
      }
      const r = rot.get(C);
      longo.push({ sec: "long", titulo: `${r?.rotulo ?? C} · ${r?.data ?? ""}`, cena: { tipo: "long", k }, blocos });
      prevKey = key;
    });
    const maior = (arr: J[], campo: string) => arr.slice().sort((x, y) => (y[campo] || 0) - (x[campo] || 0))[0];
    const tt: string[] = (compl?.temas?.texto ?? []).filter(Boolean);
    longo.push({ sec: "long", titulo: "O que emergiu em cada consulta", cena: { tipo: "barras", modo: "e" }, blocos: [
      ...tt.map((t) => ({ p: t })),
      { itens: todas.map((c) => { const f = maior(c.gem?.gem?.e ?? [], "causal_strength"); return f ? { b: String(rot.get(c.consulta)?.rotulo ?? c.consulta), t: `${nomeF.get(`${c.consulta}|${f.flow_id}`) ?? ""}. ${limpa(f.description)}` } : null; }).filter(Boolean) as { b: string; t: string }[] },
    ] });
    longo.push({ sec: "long", titulo: "Por onde pode haver saída, em cada consulta", cena: { tipo: "barras", modo: "epe" }, blocos: [
      { itens: todas.map((c) => { const p = maior(c.gem?.gem?.epe ?? [], "emergenable_potential_score"); return p ? { b: String(rot.get(c.consulta)?.rotulo ?? c.consulta), t: `${nomeP.get(`${c.consulta}|${p.pathway_id}`) ?? ""}. ${limpa(p.description)}` } : null; }).filter(Boolean) as { b: string; t: string }[] },
    ] });
  }
  return { slug, consultas, longo };
}

export async function roteiroDoPaciente(env: Env, slug: unknown): Promise<Roteiro> {
  const s = validarNome("paciente", slug);
  const [todas, temas, estado] = await Promise.all([lerConsultasCompletas(env, s), temasDoPaciente(env, s).catch(() => null), estadoLeitura(env, s).catch(() => null)]);
  const compl = estado?.complemento?.status === "pronta" ? estado.complemento.conteudo : null;
  return montarRoteiro(s, todas, todas.length > 1 ? temas : null, compl);
}
