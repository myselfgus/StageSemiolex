/**
 * Dados para a página do paciente (dr-clientes, "Seu caso"), pelo RPC WlsRPC:
 * - grafoParaPaciente: o roteiro do Grafo em movimento de cada consulta (sem "Ao longo das consultas", sem o passo
 *   "O que foi dito" e sem falas literais; onde havia fala, entra o resumo do momento) e, de cada consulta, só o que o
 *   desenho usa do GEM (eventos sem a fala, temas, ligações, fluxos e caminhos).
 * - linguagemParaPaciente: a fala em cada consulta, como análise e leitura: a síntese da ASL; cada domínio e subdomínio
 *   da ASL com o que significa, por que (descrição, comparação com o esperado, contexto) e os achados, mais o gráfico do
 *   subdomínio quando existe; e a VDLP como leitura — interpretação integrada, padrão dominante, comparação com o
 *   esperado, como as dimensões se relacionam e, de cada dimensão, o que mede e o que significa nesta consulta.
 * Nada aqui é escrito por modelo: tudo vem dos JSON e do roteiro. Não saem citações, cálculos nem evidências textuais.
 */
import { validarNome } from "./bucket";
import { lerConsultasCompletas, rotuloDe } from "./dados";
import { montarRoteiro, type Roteiro } from "./roteiro";
import type { TemaLigacao } from "./temas";
import { estadoLeitura } from "./agente";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type J = any;
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const txt = (v: unknown): string => (typeof v === "string" ? v.trim() : "");
const lista = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && !!x.trim()) : []);

export interface GrafoConsulta {
  consulta: string; rotulo: string; data: string;
  eventos: { id: string; cod: string; nome: string; resumo: string; valencia: number | null; intensidade: number | null; ligacoes: { para: string; inibitoria: boolean }[] }[];
  temas: { id: string; nome: string; tipo: string; eventos: string[]; arestas: { para: string; forca: number | null }[] }[];
  fluxos: { titulo: string; forca: number | null; eventos: string[]; temas: string[] }[];
  caminhos: { titulo: string; potencial: number | null; atrito: string[]; alavanca: string[]; chave: string[] }[];
}
type Bloco = Roteiro["longo"][number]["blocos"][number];
/**
 * Roteiro para o paciente, só da consulta (sem "Ao longo das consultas"): sem o passo "O que foi dito" e sem falas
 * literais. Onde o roteiro punha falas (de onde parte um fluxo, o que mostra uma saída), entra o que cada um desses
 * momentos quer dizer (o resumo do evento no GEM), para o passo continuar com o ponto de partida e o de chegada.
 */
export function semFalas(r: Roteiro): Roteiro {
  const limpar = (blocos: Bloco[]): Bloco[] => {
    const out: Bloco[] = [];
    for (const b of blocos) {
      if ("q" in b) {
        // com fala literal, o roteiro põe o resumo em "nota"; sem fala, o próprio "q" já é o resumo
        const sentido = (b.nota !== undefined ? b.nota : b.q ?? "").trim();
        if (!sentido) continue;
        const ult = out[out.length - 1];
        if (ult && "ul" in ult) ult.ul.push(sentido); else out.push({ ul: [sentido] });
        continue;
      }
      if ("h" in b && /^falas que mostram/i.test(b.h)) { out.push({ h: "Momentos que mostram essa saída" }); continue; }
      out.push(b);
    }
    return out.filter((b, i) => !("h" in b) || (i + 1 < out.length && !("h" in out[i + 1])));
  };
  const passos = (ps: Roteiro["longo"]) => ps.filter((p) => p.sec !== "aje").map((p) => ({ ...p, blocos: limpar(p.blocos) }));
  return { slug: r.slug, consultas: Object.fromEntries(Object.entries(r.consultas).map(([c, ps]) => [c, passos(ps)])), longo: [] };
}

export interface GrafoPaciente { roteiro: Roteiro; consultas: GrafoConsulta[]; ligacoes: TemaLigacao[] }

const cod = (id: unknown, n: number) => { const m = /^E0*(\d+)/i.exec(String(id)); return m ? "E" + m[1] : "E" + (n + 1); };

export async function grafoParaPaciente(env: Env, slug: unknown): Promise<GrafoPaciente> {
  const s = validarNome("paciente", slug);
  const [todas, estado] = await Promise.all([lerConsultasCompletas(env, s), estadoLeitura(env, s).catch(() => null)]);
  const compl = estado?.complemento?.status === "pronta" ? estado.complemento.conteudo : null;
  const roteiro = semFalas(montarRoteiro(s, todas, null, compl));
  const consultas: GrafoConsulta[] = todas.map((c, k) => {
    const G: J = c.gem?.gem ?? {};
    const ev: J[] = G.aje ?? [], cl: J[] = G.ire ?? [], fl: J[] = G.e ?? [], ep: J[] = G.epe ?? [];
    return {
      consulta: c.consulta, rotulo: `${k + 1}ª consulta`, data: `${c.data.slice(8, 10)}/${c.data.slice(5, 7)}/${c.data.slice(0, 4)}`,
      eventos: ev.map((e, n) => ({
        id: String(e.event_id), cod: cod(e.event_id, n), nome: rotuloDe(e.nome, e.event_id), resumo: txt(e.semantic_summary),
        valencia: num(e.dimensional_properties?.affective_valence), intensidade: num(e.dimensional_properties?.emotional_intensity),
        ligacoes: (e.relational_vectors ?? []).map((r: J) => ({ para: String(r.target_event_id), inibitoria: r.directionality === "inhibitory" })),
      })),
      temas: cl.map((t) => ({
        id: String(t.cluster_id), nome: rotuloDe(t.nome, t.cluster_id), tipo: txt((t.classificacao_epe ?? t.classificacao_emergenabilidade)), eventos: lista(t.events),
        arestas: (t.inter_cluster_edges ?? []).map((x: J) => ({ para: String(x.target_cluster), forca: num(x.causal_strength) })),
      })),
      fluxos: fl.map((f) => ({ titulo: rotuloDe(f.nome, f.flow_id), forca: num(f.causal_strength), eventos: lista(f.source_events), temas: lista(f.target_clusters) })),
      caminhos: ep.map((p) => ({ titulo: rotuloDe(p.nome, p.pathway_id), potencial: num(p.emergenable_potential_score), atrito: lista(p.source_friction_clusters), alavanca: lista(p.leverage_clusters), chave: lista(p.key_leverage_events) })),
    };
  });
  return { roteiro, consultas, ligacoes: [] };
}

/** Um gráfico de um subdomínio da ASL: "partes" (proporções de um todo) ou "barras" (valores lado a lado). */
export interface GraficoLing { tipo: "partes" | "barras"; titulo: string; itens: { rotulo: string; valor: number; texto: string }[] }
/** Análise de um subdomínio da ASL, a partir da analise_contextual: o que significa, por quê, achados. */
export interface AnaliseLing { significado: string; porque: string[]; achados: string[] }
export interface SubdominioLing { chave: string; titulo: string; o_que_olha: string; graficos: GraficoLing[]; analise: AnaliseLing }
export interface DominioLing { chave: string; titulo: string; subdominios: SubdominioLing[] }
export interface DimensaoVdlp { codigo: string; nome: string; o_que_mede: string; significado: string; escala: "-1 a +1" | "0 a 1" | "tempo" | null; valor: number | null; tempo: { passado: number; presente: number; futuro: number } | null }
export interface VdlpPaciente { leitura: string; resumo: string; padrao: string; esperado: string; relacoes: string[]; a_considerar: string[]; dimensoes: DimensaoVdlp[] }
export interface LinguagemPaciente {
  consultas: { consulta: string; rotulo: string; data: string;
    contexto: string; como_falou: string; chama_atencao: string[]; aparece_junto: string[]; consideracoes: string;
    dominios: DominioLing[]; vdlp: VdlpPaciente | null }[];
}

const ROT: Record<string, string> = {
  declarativa: "afirmativas", interrogativa: "perguntas", imperativa: "ordens e pedidos", exclamativa: "exclamações", simples: "simples",
  composta_coordenacao: "coordenadas", composta_subordinacao: "subordinadas", complexa: "complexas", indicativo: "indicativo", subjuntivo: "subjuntivo",
  imperativo: "imperativo", ativa: "ativa", passiva: "passiva", reflexiva: "reflexiva", primeira_pessoa: "1ª pessoa", segunda_pessoa: "2ª pessoa",
  terceira_pessoa: "3ª pessoa", assertivos: "afirma", diretivos: "pede ou pergunta", comissivos: "se compromete", expressivos: "expressa sentimento",
  emocoes: "emoções", cognicao: "pensamento", saude: "saúde e corpo", social: "pessoas e relações", tempo: "tempo", espacial: "lugares",
  aditivos: "soma (e, também)", adversativos: "oposição (mas)", causais: "causa (porque)", temporais: "tempo (quando)", conclusivos: "conclusão (então)",
  adverbios: "advérbios", preposicoes: "preposições", conjuncoes: "conjunções", interjeicoes: "interjeições",
};
const rot = (k: string) => ROT[k] ?? String(k).replace(/_/g, " ");
const gp = (o: J, c: string): J => c.split(".").reduce((a: J, k) => (a == null ? a : a[k]), o);
const pctTxt = (v: number) => (v * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + "%";
const intTxt = (v: number) => Math.round(v).toLocaleString("pt-BR");

function partes(obj: J, titulo: string): GraficoLing | null {
  const ent = Object.entries<J>(obj ?? {}).filter(([, v]) => typeof v === "number" && v > 0) as [string, number][];
  const tot = ent.reduce((s, [, v]) => s + v, 0);
  if (!tot) return null;
  return { tipo: "partes", titulo, itens: ent.map(([k, v]) => ({ rotulo: rot(k), valor: v / tot, texto: `${Math.round((v / tot) * 100)}%` })) };
}
function barras(pares: [string, unknown][], titulo: string, fmt: (v: number) => string = intTxt): GraficoLing | null {
  const ok = pares.filter(([, v]) => typeof v === "number" && Number.isFinite(v)) as [string, number][];
  if (!ok.length) return null;
  return { tipo: "barras", titulo, itens: ok.map(([k, v]) => ({ rotulo: rot(k), valor: v, texto: fmt(v) })) };
}
/** analise_contextual → o que significa, por quê (descrição, esperado, contexto) e achados. */
function analise(ac: J): AnaliseLing | null {
  if (!ac || typeof ac !== "object") return null;
  const porque = [
    txt(ac.descricao_geral),
    ac.comparacao_normativa ? `Em relação ao esperado: ${txt(ac.comparacao_normativa)}` : "",
    ac.adequacao_ao_contexto ? `No contexto da consulta: ${txt(ac.adequacao_ao_contexto)}` : "",
    ac.coerencia_cronologica ? `Ordem dos fatos: ${txt(ac.coerencia_cronologica)}` : "",
    ac.consideracoes_contextuais ? `A considerar: ${txt(ac.consideracoes_contextuais)}` : "",
  ].filter(Boolean);
  const r = { significado: txt(ac.significado_observado), porque, achados: lista(ac.padroes_observados) };
  return r.significado || r.porque.length || r.achados.length ? r : null;
}

/** Os domínios da ASL, na ordem da análise, com os subdomínios que ela traz; o que cada um olha está escrito para quem lê. */
const ASL: { chave: string; titulo: string; subs: { chave: string; titulo: string; o_que_olha: string }[] }[] = [
  { chave: "morfossintaxe", titulo: "Frases e palavras", subs: [
    { chave: "estrutura_sintatica", titulo: "Frases", o_que_olha: "Como as frases são montadas: tamanho, tipo e como uma oração se liga à outra." },
    { chave: "classes_gramaticais", titulo: "Classes de palavras", o_que_olha: "Que tipos de palavra a pessoa usa mais: substantivos, verbos, adjetivos e outras." },
    { chave: "conjugacao_verbal", titulo: "Tempos, modos e vozes", o_que_olha: "Em que tempo e modo os verbos aparecem: o que já foi, o que é, o que será, o que se deseja." },
    { chave: "marcadores_morfologicos", titulo: "Pronomes", o_que_olha: "De quem a pessoa fala: de si, de quem está com ela ou de outras pessoas." },
  ] },
  { chave: "semantica", titulo: "Sentido", subs: [
    { chave: "diversidade_lexical", titulo: "Vocabulário", o_que_olha: "A variedade das palavras usadas." },
    { chave: "campos_semanticos", titulo: "Assuntos e campos de sentido", o_que_olha: "Em que áreas de sentido as palavras se concentram: emoção, pensamento, corpo, pessoas, tempo, lugares." },
    { chave: "polaridade_emocional", titulo: "Palavras de emoção", o_que_olha: "As palavras positivas e negativas e o modo como aparecem na fala." },
    { chave: "densidade_conteudo", titulo: "Conteúdo da fala", o_que_olha: "Quanto da fala é feito de palavras que carregam conteúdo." },
  ] },
  { chave: "coerencia_coesao", titulo: "Coerência e coesão", subs: [
    { chave: "coesao_gramatical", titulo: "Ligação entre as ideias", o_que_olha: "As palavras que ligam uma ideia à outra (e, mas, porque, então)." },
    { chave: "coerencia_textual", titulo: "O fio do relato", o_que_olha: "Se o relato segue um fio ou salta de um assunto para outro." },
  ] },
  { chave: "pragmatica", titulo: "Uso da fala", subs: [
    { chave: "atos_de_fala", titulo: "O que a fala faz", o_que_olha: "Se a fala afirma, pede, se compromete ou expressa sentimento." },
    { chave: "modalizacao", titulo: "Certeza e dúvida", o_que_olha: "As marcas de certeza, de dúvida e de atenuação." },
  ] },
  { chave: "consistencia_temporal", titulo: "Tempo", subs: [
    { chave: "", titulo: "Tempo da fala", o_que_olha: "Para onde a fala aponta no tempo e a ordem dos fatos contados." },
  ] },
  { chave: "fragmentacao_fluencia", titulo: "Fluência", subs: [
    { chave: "", titulo: "Fluência", o_que_olha: "Recomeços, repetições, pausas e frases interrompidas." },
  ] },
  { chave: "complexidade_densidade", titulo: "Complexidade e densidade", subs: [
    { chave: "complexidade_lexical", titulo: "Palavras", o_que_olha: "O tamanho e a raridade das palavras usadas." },
    { chave: "densidade_informacional", titulo: "Quanto cabe em cada frase", o_que_olha: "Quantas ideias cabem em cada frase." },
  ] },
  { chave: "caracteristicas_prosodicas_textuais", titulo: "Ênfase no texto", subs: [
    { chave: "", titulo: "Ênfase", o_que_olha: "As marcas de ênfase que a transcrição registra: exclamações, perguntas, pausas, risos." },
  ] },
];

/** Os gráficos de cada subdomínio (os mesmos do painel), como apoio visual da análise. */
function graficosDe(a: J, dom: string, sub: string): GraficoLing[] {
  const M = "metricas_quantitativas", q = (o: J, c: string) => gp(o, `${M}.${c}`), no = gp(a, sub ? `${dom}.${sub}` : dom) ?? {};
  const pal = (arr: J, n: number): [string, number][] => (Array.isArray(arr) ? arr : []).filter((x: J) => x && typeof x.freq === "number").sort((x: J, y: J) => y.freq - x.freq).slice(0, n).map((x: J) => [String(x.palavra), x.freq]);
  const g: (GraficoLing | null)[] = [];
  switch (`${dom}.${sub}`) {
    case "morfossintaxe.estrutura_sintatica": g.push(partes(q(no, "tipos_sentencas"), "Tipos de frase"), partes(q(no, "complexidade_distribuicao"), "Construção das frases")); break;
    case "morfossintaxe.classes_gramaticais": g.push(barras(Object.entries(q(no, "contagens_absolutas") ?? {}), "Quantas palavras de cada classe")); break;
    case "morfossintaxe.conjugacao_verbal": { const tp = q(no, "tempos_proporcionais") ?? {}; g.push(partes({ passado: tp.passado_total, presente: tp.presente, futuro: tp.futuro_total }, "Tempo dos verbos"), partes(q(no, "modos"), "Modo"), partes(q(no, "vozes"), "Voz")); break; }
    case "morfossintaxe.marcadores_morfologicos": g.push(partes(q(no, "distribuicao_proporcional"), "De quem fala"), barras(Object.entries<J>(gp(q(no, "pronomes_pessoais") ?? {}, "primeira_pessoa.formas") ?? {}).filter(([, v]) => v > 0).sort((x, y) => y[1] - x[1]).slice(0, 6), "Formas da 1ª pessoa")); break;
    case "semantica.campos_semanticos": g.push(barras(Object.entries<J>(q(no, "densidade_por_campo") ?? {}).filter(([k]) => k !== "outros").sort((x, y) => y[1] - x[1]), "Parte das palavras em cada campo", pctTxt)); break;
    case "semantica.polaridade_emocional": g.push(barras(pal(q(no, "palavras_positivas"), 6), "Positivas mais usadas"), barras(pal(q(no, "palavras_negativas"), 6), "Negativas mais usadas")); break;
    case "coerencia_coesao.coesao_gramatical": g.push(barras(Object.entries<J>(q(no, "conectivos") ?? {}).map(([k, v]) => [k, v && v.count] as [string, unknown]), "Palavras que ligam ideias")); break;
    case "pragmatica.atos_de_fala": g.push(partes({ assertivos: q(no, "assertivos"), diretivos: q(no, "diretivos"), comissivos: q(no, "comissivos"), expressivos: q(no, "expressivos") }, "Atos de fala")); break;
    case "pragmatica.modalizacao": g.push(barras([["marcas de certeza", q(no, "marcadores_certeza.count")], ["marcas de dúvida", q(no, "marcadores_incerteza.count")], ["atenuadores (meio, tipo)", q(no, "hedge_words.count")]], "Marcas na fala")); break;
    case "consistencia_temporal.": g.push(partes(q(no, "proporcoes") ?? q(no, "distribuicao_temporal_referencias"), "Para onde a fala aponta")); break;
    case "fragmentacao_fluencia.": { const d = q(no, "disfluencias") ?? {}; g.push(barras([["recomeços", d.false_starts], ["repetições", d.repeticoes_hesitantes], ["pausas preenchidas", d.count_pausas_preenchidas], ["autocorreções", d.autocorrecoes]], "Interrupções na fala")); break; }
    case "caracteristicas_prosodicas_textuais.": { const e = q(no, "marcadores_enfase") ?? {}; g.push(barras([["exclamações", e.exclamacoes], ["perguntas", e.interrogacoes], ["pausas marcadas", q(no, "pausas_marcadas")], ["risos marcados", q(no, "marcacoes_de_riso")]], "Marcas de ênfase")); break; }
  }
  return g.filter((x): x is GraficoLing => !!x);
}

/** Os domínios e subdomínios da ASL de uma consulta, com a análise de cada um e o gráfico quando existe. */
export function dominiosDa(a: J): DominioLing[] {
  return ASL.map((d) => ({
    chave: d.chave, titulo: d.titulo,
    subdominios: d.subs.flatMap((s) => {
      const an = analise(gp(a, s.chave ? `${d.chave}.${s.chave}.analise_contextual` : `${d.chave}.analise_contextual`));
      return an ? [{ chave: s.chave || d.chave, titulo: s.titulo, o_que_olha: s.o_que_olha, graficos: graficosDe(a, d.chave, s.chave), analise: an }] : [];
    }),
  })).filter((d) => d.subdominios.length);
}

const NOME_VDLP: Record<string, string> = {
  v1: "Valência emocional", v2: "Ativação", v3: "Coerência narrativa", v4: "Complexidade sintática", v5: "Orientação temporal",
  v6: "Autorreferência", v7: "Orientação social", v8: "Flexibilidade cognitiva", v9: "Senso de agência", v10: "Fragmentação do discurso",
  v11: "Densidade de ideias", v12: "Certeza e incerteza", v13: "Conectividade", v14: "Comunicação pragmática", v15: "Prosódia emocional",
};

/** A VDLP de uma consulta como leitura: o perfil integrativo e, de cada dimensão, o que mede e o que significa. Sem cálculo nem evidências. */
export function vdlpDa(v: J): VdlpPaciente | null {
  const dm = v?.dimensoes_espaco_mental;
  if (!dm || typeof dm !== "object") return null;
  const pi = v.perfil_dimensional_integrativo ?? {}, vc = v.validacao_cruzada ?? {}, ci = vc.consistencia_interna ?? {};
  const relacoes = [...Object.entries<J>(ci).filter(([k, x]) => k !== "outras_verificacoes" && typeof x === "string").map(([, x]) => txt(x)), ...lista(ci.outras_verificacoes)].filter(Boolean);
  const dimensoes = Object.entries<J>(dm).map(([k, d]) => {
    const cod = k.split("_")[0];
    const aplicavel = d?.aplicavel !== false;
    const tempo = cod === "v5" && num(d.passado) != null ? { passado: num(d.passado) ?? 0, presente: num(d.presente) ?? 0, futuro: num(d.futuro) ?? 0 } : null;
    const valor = aplicavel && !tempo ? num(d.score) : null;
    return {
      codigo: cod, nome: NOME_VDLP[cod] ?? k.replace(/^v\d+_/, "").replace(/_/g, " "),
      o_que_mede: txt(d.mapeamento_framework?.constructo_teorico), significado: txt(d.observacoes_qualitativas),
      escala: (tempo ? "tempo" : valor == null ? null : cod === "v1" || cod === "v12" ? "-1 a +1" : "0 a 1") as DimensaoVdlp["escala"],
      valor, tempo,
    };
  }).filter((d) => d.significado || d.o_que_mede).sort((a, b) => Number(a.codigo.slice(1)) - Number(b.codigo.slice(1)));
  return {
    leitura: txt(pi.interpretacao_integrada), resumo: txt(pi.resumo_executivo), padrao: txt(pi.padrao_dimensional_dominante),
    esperado: txt(pi.comparacao_normativa_global), relacoes, a_considerar: lista(vc.alertas), dimensoes,
  };
}

export async function linguagemParaPaciente(env: Env, slug: unknown): Promise<LinguagemPaciente> {
  const todas = await lerConsultasCompletas(env, validarNome("paciente", slug));
  return {
    consultas: todas.map((c, k) => {
      const a: J = c.asl ?? {}, cx = a.contexto_identificado ?? {}, si = a.sintese_interpretativa ?? {};
      return {
        consulta: c.consulta, rotulo: `${k + 1}ª consulta`, data: `${c.data.slice(8, 10)}/${c.data.slice(5, 7)}/${c.data.slice(0, 4)}`,
        contexto: txt(cx.dinamica_interacional), como_falou: txt(si.perfil_linguistico_geral),
        chama_atencao: lista(si.achados_mais_salientes), aparece_junto: lista(si.padroes_integrados), consideracoes: txt(si.consideracoes_finais),
        dominios: dominiosDa(a), vdlp: vdlpDa(c.vdlp),
      };
    }),
  };
}
