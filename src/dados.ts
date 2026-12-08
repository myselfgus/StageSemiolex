/**
 * Monta, para um paciente, as mesmas linhas que o Dashboard "ASL · VDLP · GEM" usa
 * (consultas, eventos, clusters, arestas, fluxos, caminhos, dimensoes), a partir dos
 * JSON reais de cada consulta em patients/<slug>/<consulta>/asl-vdlp-gem/.
 * Só entram as consultas que têm os três arquivos (ASL, VDLP e GEM).
 */
import { lerConsulta, listarConsultas, NaoEncontrado, validarNome, type Tipo } from "./bucket";

type J = any; // eslint-disable-line @typescript-eslint/no-explicit-any
type Linha = Record<string, unknown>;

export interface PainelPaciente {
  slug: string;
  nome: string;
  consultas: Linha[];
  eventos: Linha[];
  clusters: Linha[];
  arestas: Linha[];
  fluxos: Linha[];
  caminhos: Linha[];
  dimensoes: Linha[];
  chaves: Record<string, Partial<Record<Tipo, string>>>;
}

/** Nome para mostrar: o do GEM; se o GEM não tem, o identificador sem o prefixo (C1_, F2_, EPE_3_) e sem sublinhados. */
export function rotuloDe(nome: unknown, id: unknown): string {
  if (typeof nome === "string" && nome.trim()) return nome.trim();
  const t = String(id ?? "").replace(/^(?:C|F|E|P|EPE)_?\d+_/i, "").replace(/_/g, " ").trim().toLowerCase()
    .split(" ").map(acentuar).join(" ");
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : String(id ?? "");
}

/** Os identificadores do GEM vêm sem acento: repõe os acentos das terminações e palavras mais comuns. */
const PALAVRAS: Record<string, string> = {
  mae: "mãe", maes: "mães", nao: "não", sao: "são", tao: "tão", pais: "pais", proprio: "próprio", propria: "própria",
  ambigua: "ambígua", ambiguo: "ambíguo", analise: "análise", autoanalise: "autoanálise", terapeutica: "terapêutica",
  terapeutico: "terapêutico", pratica: "prática", pratico: "prático", critica: "crítica", autocritica: "autocrítica",
  vinculo: "vínculo", vinculos: "vínculos", alivio: "alívio", ultimo: "último", ultima: "última", unico: "único",
  unica: "única", fisica: "física", fisico: "físico", panico: "pânico", obsessao: "obsessão", genero: "gênero",
  energia: "energia", corpo: "corpo", ja: "já", so: "só", tambem: "também", ate: "até", voce: "você", e: "e",
  medico: "médico", medica: "médica", remedio: "remédio", remedios: "remédios", saude: "saúde", juizo: "juízo",
  rapido: "rápido", rapida: "rápida", dificil: "difícil", facil: "fácil", sabado: "sábado", proximo: "próximo",
  proxima: "próxima", publico: "público", publica: "pública", politica: "política", politico: "político",
  religiao: "religião", familia: "família", seguranca: "segurança", lideranca: "liderança", heranca: "herança",
  crianca: "criança", infancia: "infância", conquista: "conquista", raiva: "raiva", luto: "luto", ciume: "ciúme",
  cronica: "crônica", cronico: "crônico", hipotese: "hipótese", hipoteses: "hipóteses", logica: "lógica", logico: "lógico",
  psicologica: "psicológica", psicologico: "psicológico", emocional: "emocional", branca: "branca", sintoma: "sintoma",
  ciumes: "ciúmes", sonolencia: "sonolência", libido: "libido", duvida: "dúvida", duvidas: "dúvidas",
};
function acentuar(p: string): string {
  if (PALAVRAS[p]) return PALAVRAS[p];
  return p
    .replace(/coes$/, "ções").replace(/cao$/, "ção").replace(/soes$/, "sões").replace(/oes$/, "ões")
    .replace(/^(.{2,})ao$/, "$1ão").replace(/encia$/, "ência").replace(/encias$/, "ências").replace(/ancia$/, "ância")
    .replace(/anca$/, "ança").replace(/ancas$/, "anças").replace(/oria$/, "ória").replace(/orio$/, "ório").replace(/avel$/, "ável").replace(/ivel$/, "ível");
}

const MINUSCULAS = new Set(["da", "das", "de", "do", "dos", "e"]);
export function nomeDoSlug(slug: string): string {
  return slug.split("-").filter(Boolean)
    .map((p, i) => (i > 0 && MINUSCULAS.has(p) ? p : p.charAt(0).toUpperCase() + p.slice(1)))
    .join(" ");
}

const NM: Record<string, string> = {
  v1: "Valência emocional", v2: "Ativação", v3: "Coerência narrativa", v4: "Complexidade sintática",
  v6: "Autorreferência", v7: "Orientação social", v8: "Flexibilidade cognitiva", v9: "Senso de agência",
  v10: "Fragmentação do discurso", v11: "Densidade de ideias", v12: "Certeza / incerteza", v13: "Conectividade",
  v14: "Comunicação pragmática", v15: "Prosódia emocional",
};

const r2 = (x: number) => Math.round(x * 100) / 100;
const dataBr = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
const pega = (o: J, caminho: string[]) => caminho.reduce((a, k) => (a == null ? a : a[k]), o);

export interface ConsultaCompleta { consulta: string; data: string; asl: J; vdlp: J; gem: J; chaves: Partial<Record<Tipo, string>>; sha256: Partial<Record<Tipo, string>> }

/** Lê os três JSON de todas as consultas completas do paciente, da mais antiga para a mais recente. */
export async function lerConsultasCompletas(env: Env, slugBruto: unknown): Promise<ConsultaCompleta[]> {
  const slug = validarNome("paciente", slugBruto);
  const lista = (await listarConsultas(env, slug)).filter((c) => c.arquivos.asl && c.arquivos.vdlp && c.arquivos.gem);
  if (!lista.length) throw new NaoEncontrado(`nenhuma consulta de ${slug} tem ASL, VDLP e GEM`);
  lista.sort((a, b) => a.consulta.localeCompare(b.consulta));
  return Promise.all(lista.map(async (c) => {
    const d = await lerConsulta(env, slug, c.consulta);
    return { consulta: c.consulta, data: c.data ?? c.consulta.slice(0, 10), asl: d.asl, vdlp: d.vdlp, gem: d.gem, chaves: d.chaves, sha256: d.sha256 };
  }));
}

export function montarPainel(slug: string, todas: ConsultaCompleta[]): PainelPaciente {
  const out: PainelPaciente = { slug, nome: nomeDoSlug(slug), consultas: [], eventos: [], clusters: [], arestas: [], fluxos: [], caminhos: [], dimensoes: [], chaves: {} };
  todas.forEach((c, n) => {
    const id = c.consulta, a = c.asl, v = c.vdlp, g = c.gem;
    out.chaves[id] = c.chaves;
    const m = a?.metadata ?? {};
    out.consultas.push({
      consulta: id, data: dataBr(c.data), rotulo: `${n + 1}ª consulta`,
      turnos: m.num_turnos_falante, palavras: m.total_palavras_falante, palavras_por_turno: m.palavras_por_turno_medio,
      eventos: g.gem.aje.length, clusters: g.gem.ire.length, fluxos: g.gem.e.length, caminhos: g.gem.epe.length,
    });

    const nome: Record<string, string> = {};
    g.gem.ire.forEach((cl: J) => { nome[cl.cluster_id] = rotuloDe(cl.nome, cl.cluster_id); });

    const mapa = g.cross_references?.aje_to_ire_mappings ?? {};
    g.gem.aje.forEach((e: J, i: number) => {
      const cl: string[] = [].concat(mapa[e.event_id] || []);
      const dp = e.dimensional_properties ?? {};
      const pc = e.paralinguistic_context ?? {};
      const o: Linha = {
        consulta: id, event_id: e.event_id, nome: rotuloDe(e.nome, e.event_id), ordem: i + 1, categoria: e.categoria,
        cluster: cl[0] || "", cluster_nome: nome[cl[0]] || "", clusters: cl.map((x) => nome[x]).join(" · "),
        dominant_emotion: pc.dominant_emotion,
        emocoes: Object.entries(pc.emotion_distribution ?? {}).map(([k, val]) => `${k} ${Math.round(Number(val) * 100)}%`).join(" · "),
        vetores: (e.relational_vectors ?? []).map((r: J) => `${String(r.target_event_id).split("_")[0]} ${r.directionality} ${r.causal_strength}`).join(" · "),
        literal_text: e.literal_text, semantic_summary: e.semantic_summary,
      };
      for (const k of Object.keys(dp)) o[k] = r2(Number(dp[k]));
      out.eventos.push(o);
    });

    g.gem.ire.forEach((cl: J, i: number) => {
      out.clusters.push({
        consulta: id, cluster_id: cl.cluster_id, numero: i + 1, nome: nome[cl.cluster_id], tipo: (cl.classificacao_epe ?? cl.classificacao_emergenabilidade),
        n_eventos: cl.events.length, eventos: cl.events.join(" · "), semantic_centrality: cl.semantic_centrality,
        relational_density: cl.relational_density, novelty_score: cl.novelty_score,
        coherence: cl.emergent_properties?.coherence, hitop: cl.emergent_properties?.hiTOP_spectrum,
      });
      (cl.inter_cluster_edges ?? []).forEach((x: J) => out.arestas.push({
        consulta: id, aresta: `${cl.cluster_id}>${x.target_cluster}`, origem: x.source_cluster, destino: x.target_cluster,
        peso: x.causal_strength, similaridade: x.semantic_similarity,
      }));
    });

    g.gem.e.forEach((f: J) => out.fluxos.push({
      consulta: id, flow_id: f.flow_id, titulo: rotuloDe(f.nome, f.flow_id), descricao: f.description, eventos: f.source_events.join(" · "),
      clusters: f.target_clusters.map((x: string) => nome[x]).join(" · "), causal_strength: f.causal_strength, direcao: f.directionality,
      v1_valencia: f.mapped_dimensions?.v1_valencia, v9_agencia: f.mapped_dimensions?.v9_agencia,
      v7_social: f.mapped_dimensions?.v7_social, narrative: f.mapped_dimensions?.narrative,
    }));

    g.gem.epe.forEach((p: J) => out.caminhos.push({
      consulta: id, pathway_id: p.pathway_id, titulo: rotuloDe(p.nome, p.pathway_id), descricao: p.description,
      clusters_atrito: p.source_friction_clusters.map((x: string) => nome[x]).join(" · "),
      clusters_alavanca: p.leverage_clusters.map((x: string) => nome[x]).join(" · "),
      eventos_chave: p.key_leverage_events.join(" · "), condicoes: p.required_conditions, potencial: p.emergenable_potential_score,
    }));
    (g.key_insights ?? []).forEach((t: string, i: number) => out.caminhos.push({
      consulta: id, pathway_id: `INSIGHT_${i + 1}`, titulo: "", descricao: t, clusters_atrito: "", clusters_alavanca: "",
      eventos_chave: "", condicoes: "", potencial: null,
    }));

    for (const [k, d] of Object.entries<J>(v.dimensoes_espaco_mental ?? {})) {
      const cod = k.split("_")[0];
      if (cod === "v5") {
        ["passado", "presente", "futuro"].forEach((t) => out.dimensoes.push({ consulta: id, chave: `v5_${t}`, dimensao: `Orientação temporal: ${t}`, grupo: "VDLP", valor: d[t], escala: "0 a 1" }));
      } else {
        out.dimensoes.push({ consulta: id, chave: cod, dimensao: NM[cod] ?? k, grupo: "VDLP", valor: d.score, escala: cod === "v1" || cod === "v12" ? "-1 a +1" : "0 a 1" });
      }
    }
    const add = (chave: string, dimensao: string, valor: unknown, escala: string) => out.dimensoes.push({ consulta: id, chave, dimensao, grupo: "ASL", valor: valor ?? null, escala });
    add("palavras_turno", "Palavras por turno", m.palavras_por_turno_medio, "palavras");
    add("mattr", "Diversidade lexical (MATTR-100)", pega(a, ["semantica", "diversidade_lexical", "metricas_quantitativas", "mattr_janela_100"]), "0 a 1");
    add("primeira_pessoa", "Densidade de 1ª pessoa", pega(a, ["morfossintaxe", "marcadores_morfologicos", "metricas_quantitativas", "densidade_primeira_pessoa"]), "proporção");
    add("emocao_nomeada", "Léxico de emoção nomeada", pega(a, ["semantica", "campos_semanticos", "metricas_quantitativas", "densidade_por_campo", "emocoes"]), "proporção");
    add("risos", "Marcações de riso", pega(a, ["caracteristicas_prosodicas_textuais", "metricas_quantitativas", "marcacoes_de_riso"]), "contagem");
    add("exclamacoes", "Exclamações", pega(a, ["caracteristicas_prosodicas_textuais", "metricas_quantitativas", "marcadores_enfase", "exclamacoes"]), "contagem");
  });
  return out;
}

export async function painelDoPaciente(env: Env, slug: unknown): Promise<PainelPaciente> {
  const s = validarNome("paciente", slug);
  return montarPainel(s, await lerConsultasCompletas(env, s));
}
