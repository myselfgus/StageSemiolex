/**
 * LinguagemAgent — um por paciente (nome = slug). Não gera ASL, VDLP nem GEM: guarda na
 * memória do paciente (Cloudflare Agent Memory, namespace `wls-patients`, um perfil por
 * paciente) o que cada arquivo registrado diz, e responde a outros agentes (PatientAgent,
 * ClienteAgent, DoctorAgent) sobre essas análises.
 *
 * Memória: uma sessão por arquivo (`<consulta>-<asl|vdlp|gem>`) e uma para a Leitura do caso
 * (`leitura`). Quando o arquivo muda (SHA-256 diferente), a sessão é apagada e regravada.
 * Perguntas: o Clef (agente `wls-pergunta` do tnt) decide de onde a resposta sai; a memória
 * responde sozinha quando basta; senão o gemini-4-argon (thinking alto) responde com a memória e o material.
 */
import { Agent, getAgentByName, type FiberRecoveryContext } from "agents";
import { lerConsultasCompletas, montarPainel, nomeDoSlug, rotuloDe, type ConsultaCompleta } from "./dados";
import { TIPOS, validarNome, type Tipo } from "./bucket";
import { GATEWAY, PROVEDOR, type LeituraAgent } from "./leitura";
import { traceAgent, traceModel, traceTool } from "./tracing";

/** Modelo que responde às perguntas de outros agentes (thinking alto). */
export const MODELO_RESPOSTA = "gemini-4-argon";
import { montarLinguagem } from "./linguagem";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type J = any;
export const NAMESPACE_MEMORIA = "wls-patients";

interface PerfilMemoria {
  remember(m: { content: string; sessionId?: string }): Promise<unknown>;
  recall(q: string, o?: { thinkingLevel?: "low" | "medium" | "high"; responseLength?: "short" | "medium" | "long" }): Promise<{ answer?: string }>;
  getSummary(): Promise<unknown>;
  deleteSession(id: string): Promise<unknown>;
}
interface NamespaceMemoria { getProfile(nome: string): Promise<PerfilMemoria> }
interface Tnt { usarAgente(quem: string, agente: string, texto: string): Promise<{ status: string; texto?: string; erro?: string }> }

const NOME_TIPO: Record<Tipo, string> = { asl: "análise da fala (ASL)", vdlp: "dimensões da linguagem (VDLP)", gem: "grafo de eventos, temas, fluxos e caminhos (GEM)" };
const dataBr = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

/** Qualquer valor do JSON em texto corrido. */
function txt(v: unknown): string {
  if (v == null) return "";
  if (typeof v === "string") return v.trim();
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  if (Array.isArray(v)) return v.map(txt).filter(Boolean).join("; ");
  if (typeof v === "object") return Object.entries(v as J).map(([k, x]) => { const t = txt(x); return t ? `${k.replace(/_/g, " ")}: ${t}` : ""; }).filter(Boolean).join(". ");
  return "";
}
const linha = (rotulo: string, v: unknown) => { const t = txt(v); return t ? `${rotulo}: ${t}` : ""; };
const junta = (...p: string[]) => p.filter(Boolean).join("\n");
/** Parte um texto longo em notas de até `max` caracteres, em quebras de linha. */
function partes(texto: string, max = 6000): string[] {
  const out: string[] = []; let atual = "";
  const linhas = texto.split("\n").flatMap((l) => { const p: string[] = []; for (let i = 0; i < l.length || i === 0; i += max) p.push(l.slice(i, i + max)); return p; });
  for (const l of linhas) {
    if (atual && atual.length + l.length + 1 > max) { out.push(atual); atual = ""; }
    atual += (atual ? "\n" : "") + l;
  }
  if (atual) out.push(atual);
  return out;
}

function notasAsl(a: J, slug: string, c: ConsultaCompleta): string[] {
  const cx = a.contexto_identificado ?? {}, si = a.sintese_interpretativa ?? {};
  const dom = (titulo: string, o: J) => { const ac = o?.analise_contextual; return ac ? `${titulo}: ${junta(txt(ac.descricao_geral), linha("O que mostra", ac.significado_observado), linha("Padrões", ac.padroes_observados), linha("Em relação ao esperado", ac.comparacao_normativa))}` : ""; };
  const m = a.morfossintaxe ?? {}, s = a.semantica ?? {}, co = a.coerencia_coesao ?? {}, pr = a.pragmatica ?? {}, cd = a.complexidade_densidade ?? {};
  const medidas = montarLinguagem(slug, [c]).series.map((x) => `${x.nome}: ${x.valores[0] == null ? "—" : x.formato === "pct" ? (x.valores[0] * 100).toFixed(1) + "%" : x.valores[0]}`).join("; ");
  return [
    junta("Contexto da consulta.", txt(cx.tipo_interacao), txt(cx.dinamica_interacional), linha("Assuntos", cx.dominio_tematico)),
    junta("Síntese da fala.", txt(si.perfil_linguistico_geral), linha("O que mais chama atenção", si.achados_mais_salientes), linha("O que aparece junto", si.padroes_integrados), txt(si.consideracoes_finais)),
    junta("Frases e palavras.", dom("Frases", m.estrutura_sintatica), dom("Classes de palavras", m.classes_gramaticais), dom("Tempos, modos e vozes", m.conjugacao_verbal), dom("Pronomes", m.marcadores_morfologicos)),
    junta("Sentido das palavras.", dom("Vocabulário", s.diversidade_lexical), dom("Assuntos e campos de sentido", s.campos_semanticos), dom("Palavras de emoção", s.polaridade_emocional)),
    junta("Ligação entre as ideias e uso da fala.", dom("Coesão", co.coesao_gramatical), dom("Coerência", co.coerencia_textual), dom("Atos de fala", pr.atos_de_fala), dom("Certeza e dúvida", pr.modalizacao)),
    junta("Tempo, fluência, densidade e ênfase.", dom("Tempo", a.consistencia_temporal), linha("Linha do tempo contada", (a.consistencia_temporal?.linha_tempo_eventos ?? []).map((e: J) => `${e.timestamp_relativo ?? ""} ${e.evento ?? ""}`.trim())), dom("Fluência", a.fragmentacao_fluencia), dom("Complexidade das palavras", cd.complexidade_lexical), dom("Densidade das ideias", cd.densidade_informacional), dom("Ênfase", a.caracteristicas_prosodicas_textuais)),
    medidas ? `Medidas da fala nesta consulta. ${medidas}` : "",
  ];
}

function notasVdlp(v: J): string[] {
  const p = v.perfil_dimensional_integrativo ?? {};
  const dims = Object.entries<J>(v.dimensoes_espaco_mental ?? {}).map(([k, d]) => {
    const nome = k.replace(/^v(\d+)_/, "v$1 ").replace(/_/g, " ");
    const valor = d?.score != null ? d.score : ["passado", "presente", "futuro"].filter((t) => d?.[t] != null).map((t) => `${t} ${d[t]}`).join(", ");
    return `${nome}: ${valor}${d?.escala ? ` (escala ${String(d.escala).slice(0, 60)})` : ""}${d?.interpretacao ? ` — ${txt(d.interpretacao)}` : ""}`;
  });
  return [
    junta("Perfil das dimensões.", txt(p.resumo_executivo), linha("Padrão dominante", p.padrao_dimensional_dominante), linha("Dimensões salientes", p.dimensoes_salientes), linha("Interpretação", p.interpretacao_integrada), linha("Em relação ao esperado", p.comparacao_normativa_global), linha("Recomendações", p.recomendacoes)),
    junta("Valores das quinze dimensões.", ...dims),
    junta("Coerência entre as dimensões.", txt(v.validacao_cruzada?.consistencia_interna), linha("Alertas", v.validacao_cruzada?.alertas), linha("Limitações", p.limitacoes_gerais)),
  ];
}

function notasGem(g: J): string[] {
  const G = g.gem ?? {}, ev: J[] = G.aje ?? [], cl: J[] = G.ire ?? [], fl: J[] = G.e ?? [], ep: J[] = G.epe ?? [];
  const byE = new Map(ev.map((e) => [e.event_id, e]));
  const nomeC = new Map(cl.map((k) => [k.cluster_id, rotuloDe(k.nome, k.cluster_id)]));
  const papel = (t: unknown) => (/alavanc/i.test(String(t)) ? "recurso" : /atrit/i.test(String(t)) ? "fonte de sofrimento" : "");
  const cod = (id: string, n: number) => (/^E0*(\d+)/i.exec(String(id)) ? `E${RegExp.$1}` : `E${n + 1}`);
  const eventos = ev.map((e, n) => `${cod(e.event_id, n)} · ${rotuloDe(e.nome, e.event_id)}: “${txt(e.literal_text)}” — ${txt(e.semantic_summary)}${e.paralinguistic_context?.dominant_emotion ? ` (emoção: ${e.paralinguistic_context.dominant_emotion})` : ""}`).join("\n");
  return [
    junta("O que a consulta mostra (conclusões do grafo).", ...(g.key_insights ?? []).map(txt)),
    junta("Temas da consulta.", ...cl.map((k) => `${nomeC.get(k.cluster_id)}${papel((k.classificacao_epe ?? k.classificacao_emergenabilidade)) ? ` (${papel((k.classificacao_epe ?? k.classificacao_emergenabilidade))})` : ""}: ${(k.events ?? []).map((id: string) => txt(byE.get(id)?.semantic_summary)).filter(Boolean).join(" ")}`)),
    junta("O que emergiu (fluxos).", ...fl.map((f) => `${rotuloDe(f.nome, f.flow_id)}: ${txt(f.description)} ${txt(f.mapped_dimensions?.narrative)} Chega a: ${(f.target_clusters ?? []).map((id: string) => nomeC.get(id) ?? id).join("; ")}.`)),
    junta("O que pode emergir (caminhos de mudança).", ...ep.map((p) => `${rotuloDe(p.nome, p.pathway_id)}: ${txt(p.description)} De: ${(p.source_friction_clusters ?? []).map((id: string) => nomeC.get(id) ?? id).join("; ")}. Para: ${(p.leverage_clusters ?? []).map((id: string) => nomeC.get(id) ?? id).join("; ")}. O que precisa acontecer: ${txt(p.required_conditions)}`)),
    ...partes(eventos).map((t, i) => `Falas da consulta (eventos), parte ${i + 1}.\n${t}`),
  ];
}

function notasLeitura(l: J, compl: J | null): string[] {
  const h = (l.hipoteses_diagnosticas ?? []).map((x: J) => `${x.hipotese}. Sustenta: ${x.sustentacao} Contra: ${x.contra} Confirmaria: ${x.o_que_confirmaria}`);
  const pg = l.prognostico ?? {};
  return [
    junta("Leitura do caso (todas as consultas): resumo.", txt(l.resumo), ...(l.juntas ?? []).map(txt)),
    ...partes(junta("Leitura do caso: posição sobre o material.", ...(l.posicao ?? []).map((b: J) => `${b.titulo}. ${b.texto}`))),
    junta("Leitura do caso pelos referenciais (RDoC, HiTOP, Big Five, PERMA, WHODAS 2.0, teoria de redes).", ...(l.referenciais ?? []).map((r: J) => `${r.referencial}: ${r.sintese}`), ...(l.integracao ?? []).map(txt)),
    ...partes(junta("Hipóteses diagnósticas da leitura do caso.", ...h)),
    junta("Prognóstico da leitura do caso.", ...(pg.texto ?? []).map(txt), linha("Fatores de risco", pg.fatores_de_risco), linha("Fatores de proteção", pg.fatores_de_protecao), linha("O que acompanhar", pg.marcadores), linha("Para as próximas consultas", l.proximas)),
    compl ? junta("O que mudou na fala e nos assuntos ao longo das consultas.", ...(compl.fala?.texto ?? []), ...(compl.fala?.mudancas ?? []).map((m: J) => `${m.aspecto}: antes ${m.antes}; depois ${m.depois}. ${m.na_pratica}`), ...(compl.temas?.texto ?? []), ...(compl.temas?.mudancas ?? []).map((m: J) => `${m.tema}: ${m.percurso} ${m.na_pratica}`)) : "",
    compl ? junta("Onde o caso se situa em cada referencial.", ...(compl.quadros ?? []).map((q: J) => `${q.referencial}: ${q.sintese} ${(q.linhas ?? []).map((x: J) => `${x.item}: ${x.leitura}`).join(" ")}`)) : "",
  ];
}

type Linha = Record<string, string | number | null>;
export interface EstadoMemoria { slug: string; namespace: string; em_andamento: boolean; arquivos: { consulta: string; tipo: string; chave: string; sha256: string; notas: number; gravado_em: string }[]; ultimo_erro: string | null }
export interface RespostaPergunta { resposta: string; fonte: "memoria" | "arquivos" | "leitura"; analise: string; decidido_pelo_clef: boolean; modelo: string; memoria: string }

const INSTRUCOES_RESPOSTA = `Você responde a outro agente (do médico, do paciente ou do sistema) sobre as análises de linguagem de um paciente guardadas no wls: a análise da fala (ASL), as dimensões (VDLP), o grafo de eventos, temas, fluxos e caminhos (GEM) e a Leitura do caso.
Você recebe a pergunta, o que a memória do paciente devolveu e o material necessário. Responda em português do Brasil, de forma direta, só com o que está no material. Quando a ordem no tempo importar, diga a consulta e a data. Se o material não traz a resposta, diga que não traz. Não invente fatos, números nem falas.`;

export class LinguagemAgent extends Agent<Env> {
  private ocupado = false;
  private erro: string | null = null;

  async onStart() {
    this.sql`CREATE TABLE IF NOT EXISTS arquivos (consulta TEXT NOT NULL, tipo TEXT NOT NULL, chave TEXT NOT NULL, sha256 TEXT NOT NULL, notas INTEGER NOT NULL, gravado_em TEXT NOT NULL, PRIMARY KEY (consulta, tipo))`;
    this.sql`CREATE TABLE IF NOT EXISTS perguntas (id TEXT PRIMARY KEY, quando TEXT NOT NULL, quem TEXT, pergunta TEXT NOT NULL, fonte TEXT, analise TEXT, modelo TEXT, resposta TEXT)`;
  }

  private perfil(slug: string): Promise<PerfilMemoria> { return (this.env.MEMORIA as unknown as NamespaceMemoria).getProfile(slug); }

  async estado(slug: string): Promise<EstadoMemoria> {
    const arquivos = this.sql<Linha>`SELECT * FROM arquivos ORDER BY consulta, tipo`.map((r) => ({ consulta: String(r.consulta), tipo: String(r.tipo), chave: String(r.chave), sha256: String(r.sha256), notas: Number(r.notas), gravado_em: String(r.gravado_em) }));
    return { slug, namespace: NAMESPACE_MEMORIA, em_andamento: this.ocupado, arquivos, ultimo_erro: this.erro };
  }

  /** Confere os arquivos do paciente e grava na memória os novos ou alterados. Roda num fiber; devolve logo. */
  async sincronizar(slug: string): Promise<{ iniciada: boolean }> {
    if (this.ocupado) return { iniciada: false };
    this.ocupado = true;
    void this.runFiber("memoria", async (ctx) => {
      ctx.stash({ slug });
      try { await traceAgent("LinguagemAgent", slug, null, "sincronizar", () => this.gravar(slug)); this.erro = null; }
      catch (e) { this.erro = e instanceof Error ? e.message : String(e); console.error(JSON.stringify({ msg: "wls_memoria_falhou", slug, error: this.erro.slice(0, 800) })); }
      finally { this.ocupado = false; }
    });
    return { iniciada: true };
  }

  async onFiberRecovered(ctx: FiberRecoveryContext) {
    const snap = ctx.snapshot as { slug: string } | null;
    if (ctx.name === "memoria" && snap?.slug) { this.ocupado = false; await this.sincronizar(snap.slug); }
  }

  private async gravarSessao(perfil: PerfilMemoria, sessao: string, cabecalho: string, notas: string[], existia: boolean): Promise<number> {
    if (existia) await perfil.deleteSession(sessao);
    let n = 0;
    for (const nota of notas.flatMap((t) => partes(t.trim(), 7000)).filter((t) => t.length > 40)) {
      for (let t = 0; ; t++) {
        try { await perfil.remember({ content: `${cabecalho}\n${nota}`.slice(0, 30000), sessionId: sessao }); break; }
        catch (e) { if (t >= 3) throw e; await new Promise((r) => setTimeout(r, 4000 * (t + 1))); }
      }
      n++;
    }
    return n;
  }

  private async gravar(slug: string) {
    const todas = await lerConsultasCompletas(this.env, slug);
    const perfil = await this.perfil(slug);
    const nome = nomeDoSlug(slug);
    const ja = new Map(this.sql<Linha>`SELECT consulta, tipo, sha256 FROM arquivos`.map((r) => [`${r.consulta}|${r.tipo}`, String(r.sha256)]));
    for (let i = 0; i < todas.length; i++) {
      const c = todas[i];
      for (const t of TIPOS) {
        const sha = c.sha256[t] ?? ""; const k = `${c.consulta}|${t}`;
        if (!sha || ja.get(k) === sha) continue;
        const json = c[t] as J;
        const notas = t === "asl" ? notasAsl(json, slug, c) : t === "vdlp" ? notasVdlp(json) : notasGem(json);
        const cab = `Paciente ${nome}. ${i + 1}ª consulta com análise, em ${dataBr(c.data)} (pasta ${c.consulta}). Fonte: ${NOME_TIPO[t]}.`;
        const n = await this.gravarSessao(perfil, `${c.consulta}-${t}`.slice(0, 64), cab, notas, ja.has(k));
        this.sql`INSERT INTO arquivos (consulta, tipo, chave, sha256, notas, gravado_em) VALUES (${c.consulta}, ${t}, ${c.chaves[t] ?? ""}, ${sha}, ${n}, ${new Date().toISOString()})
          ON CONFLICT(consulta, tipo) DO UPDATE SET chave = excluded.chave, sha256 = excluded.sha256, notas = excluded.notas, gravado_em = excluded.gravado_em`;
      }
    }
    // a Leitura do caso (e o complemento), quando existe e mudou
    const la = await getAgentByName<Env, LeituraAgent>(this.env.LEITURA as never, slug);
    const est = (await la.estado()) as J;
    if (est.pronta?.leitura) {
      const compl = est.complemento?.status === "pronta" ? est.complemento.conteudo : null;
      const marca = `${est.pronta.id}|${compl ? est.complemento?.id : ""}`;
      if (ja.get("leitura|leitura") !== marca) {
        const cab = `Paciente ${nome}. Leitura do caso de todas as consultas com análise (${todas.length}), escrita em ${dataBr((est.pronta.concluida_em ?? est.pronta.criada_em).slice(0, 10))}.`;
        const n = await this.gravarSessao(perfil, "leitura", cab, notasLeitura(est.pronta.leitura, compl), ja.has("leitura|leitura"));
        this.sql`INSERT INTO arquivos (consulta, tipo, chave, sha256, notas, gravado_em) VALUES ('leitura', 'leitura', ${est.pronta.id}, ${marca}, ${n}, ${new Date().toISOString()})
          ON CONFLICT(consulta, tipo) DO UPDATE SET chave = excluded.chave, sha256 = excluded.sha256, notas = excluded.notas, gravado_em = excluded.gravado_em`;
      }
    }
  }

  /** O que a memória do paciente devolve para um assunto (sem modelo de texto do wls). */
  async recordar(slug: string, assunto: string): Promise<{ resposta: string }> {
    const r = await (await this.perfil(slug)).recall(assunto.slice(0, 900), { thinkingLevel: "medium", responseLength: "long" });
    return { resposta: r.answer ?? "" };
  }

  async resumo(slug: string): Promise<unknown> { return (await this.perfil(slug)).getSummary(); }

  /** Responde a outro agente. */
  async perguntar(slug: string, pergunta: string, quem = ""): Promise<RespostaPergunta> {
    return traceAgent("LinguagemAgent", slug, null, "perguntar", async () => {
    let fonte: RespostaPergunta["fonte"] = "arquivos", analise = "todas", clef = false;
    try {
      const r = await traceTool("tnt.wls-pergunta", () => (this.env.TNT as unknown as Tnt).usarAgente("wls", "wls-pergunta", pergunta.slice(0, 4000)));
      if (r.status === "ok" && r.texto) {
        const d = JSON.parse(r.texto);
        const f = d.decisoes?.fonte, a = d.decisoes?.analise, baixo: string[] = d.abaixo_do_limiar ?? [];
        if (f && !baixo.includes("fonte") && ["memoria", "arquivos", "leitura"].includes(f.decisao)) { fonte = f.decisao; clef = true; }
        if (a && !baixo.includes("analise") && ["fala", "dimensoes", "grafo", "todas"].includes(a.decisao)) analise = a.decisao;
      }
    } catch (e) { console.warn(JSON.stringify({ msg: "wls_clef_indisponivel", error: String(e).slice(0, 300) })); }

    const memoria = (await traceTool("memoria.recall", () => this.recordar(slug, pergunta))).resposta;
    let resposta = memoria, modelo = "agent-memory";
    if (fonte !== "memoria" || !memoria) {
      const todas = await lerConsultasCompletas(this.env, slug);
      const material: string[] = [];
      if (fonte === "leitura" || !todas.length) {
        const est = (await (await getAgentByName<Env, LeituraAgent>(this.env.LEITURA as never, slug)).estado()) as J;
        material.push(est.pronta?.leitura ? `## Leitura do caso\n${JSON.stringify({ leitura: est.pronta.leitura, complemento: est.complemento?.conteudo ?? null })}` : "## Leitura do caso\nAinda não foi escrita.");
      }
      if (fonte !== "leitura" || material.join("").includes("Ainda não")) {
        const semFala = (a: J) => Object.fromEntries(Object.entries(a ?? {}).filter(([k]) => k !== "transcricao_filtrada"));
        if (analise === "todas") material.push(`## Linhas do painel (todas as consultas)\n${JSON.stringify(montarPainel(slug, todas))}`);
        else todas.forEach((c, i) => material.push(`## ${i + 1}ª consulta — ${dataBr(c.data)} (pasta ${c.consulta})\n${JSON.stringify(analise === "fala" ? semFala(c.asl) : analise === "dimensoes" ? c.vdlp : c.gem)}`));
      }
      const texto = await traceModel(MODELO_RESPOSTA, () => gerarTexto(this.env, INSTRUCOES_RESPOSTA, `Paciente: ${nomeDoSlug(slug)}.\nQuem pergunta: ${quem || "outro agente"}.\n\n## Pergunta\n${pergunta}\n\n## O que a memória do paciente devolveu\n${memoria || "(nada)"}\n\n${material.join("\n\n")}`));
      if (texto) { resposta = texto; modelo = MODELO_RESPOSTA; }
    }
    this.sql`INSERT INTO perguntas (id, quando, quem, pergunta, fonte, analise, modelo, resposta) VALUES (${crypto.randomUUID()}, ${new Date().toISOString()}, ${quem}, ${pergunta.slice(0, 4000)}, ${fonte}, ${analise}, ${modelo}, ${resposta.slice(0, 20000)})`;
    return { resposta, fonte, analise, decidido_pelo_clef: clef, modelo, memoria };
    });
  }
}

/** Texto do gemini-4-argon pelo AI Gateway, em streaming (os resumos do raciocínio mantêm a conexão aberta). */
async function gerarTexto(env: Env, instrucoes: string, entrada: string): Promise<string> {
  const resp = await env.AI.gateway(GATEWAY).run({
    provider: PROVEDOR, endpoint: `v1beta/models/${MODELO_RESPOSTA}:streamGenerateContent?alt=sse`, headers: { "content-type": "application/json" },
    query: { systemInstruction: { parts: [{ text: instrucoes }] }, contents: [{ role: "user", parts: [{ text: entrada }] }], generationConfig: { thinkingConfig: { thinkingLevel: "high", includeThoughts: true } } },
  });
  if (!resp.ok || !resp.body) throw new Error(`AI Gateway ${resp.status}: ${(await resp.text()).slice(0, 1000)}`);
  let texto = "", resto = "";
  const linhaSse = (s: string) => {
    if (!s.startsWith("data:")) return;
    const dado = s.slice(5).trim(); if (!dado || dado === "[DONE]") return;
    const j = JSON.parse(dado); if (j.error) throw new Error(`Gemini: ${JSON.stringify(j.error).slice(0, 1000)}`);
    for (const p of j.candidates?.[0]?.content?.parts ?? []) if (p.text && !p.thought) texto += p.text;
  };
  const leitor = resp.body.pipeThrough(new TextDecoderStream()).getReader();
  for (;;) {
    const { done, value } = await leitor.read();
    if (value) { resto += value; let k: number; while ((k = resto.indexOf("\n")) >= 0) { linhaSse(resto.slice(0, k).replace(/\r$/, "")); resto = resto.slice(k + 1); } }
    if (done) break;
  }
  if (resto.trim()) linhaSse(resto.trim());
  return texto.trim();
}

/* ---------- acesso de fora do agente ---------- */
async function agente(env: Env, slug: unknown) {
  const s = validarNome("paciente", slug);
  return { s, a: await getAgentByName<Env, LinguagemAgent>(env.LINGUAGEM as never, s) };
}
export async function sincronizarMemoria(env: Env, slug: unknown) { const { s, a } = await agente(env, slug); return a.sincronizar(s); }
export async function estadoMemoria(env: Env, slug: unknown) { const { s, a } = await agente(env, slug); return a.estado(s); }
export async function resumoMemoria(env: Env, slug: unknown) { const { s, a } = await agente(env, slug); return a.resumo(s); }
export async function recordarMemoria(env: Env, slug: unknown, assunto: unknown) {
  const { s, a } = await agente(env, slug);
  if (typeof assunto !== "string" || !assunto.trim()) throw new Error("assunto vazio");
  return a.recordar(s, assunto);
}
export async function perguntarAoPaciente(env: Env, slug: unknown, pergunta: unknown, quem?: unknown) {
  const { s, a } = await agente(env, slug);
  if (typeof pergunta !== "string" || !pergunta.trim()) throw new Error("pergunta vazia");
  return a.perguntar(s, pergunta, typeof quem === "string" ? quem.slice(0, 80) : "");
}
