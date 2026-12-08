/**
 * LeituraAgent — um por paciente (nome = slug). Escreve as abas "Leitura do caso" e
 * "Frameworks e hipóteses" do painel
 * a partir dos JSON de todas as consultas do paciente: ASL, VDLP e GEM (asl-vdlp-gem/), LAS e EDL, e a ASL nova
 * e o EDLP (wls/asl-nova.json e wls/edlp.json).
 *
 * Modelo: gemini-4-carbon no Google AI Studio, pelo AI Gateway `voither` (chave do
 * provedor guardada no gateway; nenhuma chave no código), com thinkingLevel "high".
 * Sem limite de tokens: a requisição não define maxOutputTokens.
 *
 * Rastreabilidade: cada geração fica na tabela `leituras` do SQLite do agente, com
 * os arquivos lidos (chave + SHA-256), o SHA-256 das instruções e da entrada, o
 * modelo, o provedor, o gateway, o id do log no AI Gateway (cf-aig-log-id), o uso
 * de tokens devolvido pelo modelo, o motivo de término, a resposta bruta e a duração.
 */
import { Agent, type FiberRecoveryContext } from "agents";
import { nomeDoSlug } from "./dados";
import { TIPOS, listarConsultas, lerConsulta, NaoEncontrado } from "./bucket";
import { lerLas } from "./las";
import { lerAsl } from "./asl";
import { lerEdlp } from "./edlp";
import { traceAgent, traceModel } from "./tracing";
import { GERACAO_COMPL, INSTRUCOES_COMPL, MOLDES, type Complemento, type Molde, type RegistroComplemento } from "./quadros";

export const MODELO = "gemini-4-carbon";
export const PROVEDOR = "google-ai-studio";
export const GATEWAY = "voither";

export const INSTRUCOES = `Você escreve duas abas de um painel que mostra as análises ASL, VDLP e GEM das consultas de um paciente: "Leitura do caso" e "Frameworks e hipóteses".

Você recebe, para cada consulta (da mais antiga para a mais recente), os JSON que existirem dela — nem toda consulta tem todos, e há pacientes só com a ASL nova e o EDLP (sem ASL, VDLP e GEM antigos); leia tudo o que vier:
- ASL (Análise Sistêmica Linguística): contagens e descrições da fala do paciente em oito domínios (estrutura das frases, vocabulário e emoções, coesão e coerência, atos de fala, tempos verbais, fluência, densidade, marcas de ênfase), com trechos literais.
- VDLP: quinze dimensões numéricas (v1 a v15) calculadas a partir da ASL, ancoradas em RDoC, HiTOP, Big Five e PERMA.
- GEM: grafo em quatro camadas — eventos (.aje, falas literais com propriedades), clusters (.ire, temas que agrupam eventos, de atrito ou de alavancagem), fluxos (.e, o que emergiu) e caminhos emergenáveis (.epe, o que pode emergir) — e os insights.
- LAS (Leitura da Linguagem): a leitura da fala em oito domínios (morfossintaxe, semântica, pragmática, coerência, complexidade, fluência, consistência, predição), com contagens, leituras, comparações normativas, afetos e a síntese.
- EDL (Estudo Dimensional da Linguagem): as dimensões em quatro grupos (afetivo, cognitivo, linguístico, relacional), com o que apareceu, onde apareceu, com que força, a leitura e os referenciais.
- ASL_NOVA (a ASL no formato novo): "consulta" (data, contexto, temas e vezes de fala numeradas), "percurso" (a consulta vez de fala por vez de fala, com os temas, os retornos e as marcas), os oito domínios — morfossintaxe, semântica (com afeto dimensional em valência, ativação e dominância, estilo explicativo, afetos primários e metáforas), pragmática (atos de fala, função reflexiva, negações não solicitadas), coerência e coesão (fenômenos da TLC, retornos de tema, quebras sem marca), complexidade (complexidade integrativa e atividade referencial), fluência, consistência (linha do tempo, narrativas sem resolução, sonhos, contradições) e predição (afetos derivados, hipóteses, direção, potência de agir), cada um com leitura, referência e evidências literais — e a "sintese" (perfil, achados, relações entre domínios, cruzamentos, limites e os referenciais já lidos: RDoC, HiTOP, Big Five, PERMA, WHODAS 2.0 e rede, com intensidades, notas e ligações).
- EDLP (Estudo Dimensional da Linguagem e Pensamento): 27 indicadores em quatro conjuntos (afetivo, cognitivo, linguístico, referencial/relacional/metalinguístico), cada um de uma de três origens — "calculado" (medido no texto por ferramentas, com valores por tema e o que ficou instável), "da_asl" (trazido da ASL sem mudança) e "pontuado" (pontuado no EDLP: MAS-A, CCRT, Gottschalk-Gleser, "você" genérico, fala sobre a fala, a leitura dos conjuntos, dos referenciais, o que mudou e os limites) — e a "serie" (a faixa habitual da pessoa ao longo das consultas, quando existe).

Leia tudo, do começo ao fim, em todas as consultas, antes de escrever. A leitura é do paciente: o que o material mostra sobre ele, como a fala dele se organiza, o que se repete e o que muda entre as consultas.

Tamanho: não há limite. Cada seção tem o tamanho que o material pede. Quanto mais consultas, mais material: use tudo o que for relevante de todas elas, sem resumir para caber, e sem encher com repetição.

Como escrever:
- Português do Brasil, em terceira pessoa, falando do paciente pelo primeiro nome.
- Texto corrido que mostre leitura, análise e compreensão: parágrafos que ligam os achados, não uma coleção de citações.
- Linguagem direta e literal, sem metáforas e sem vocabulário inventado.
- Cite falas do paciente entre aspas só quando a fala exata importa; use apenas falas que estão nos JSON (literal_text, trechos e evidências da ASL e da ASL nova, vezes de fala), sem alterar uma palavra.
- Não marque a cada frase de qual consulta veio a informação. Quando a ordem no tempo importar, diga em palavras ("na primeira consulta", "na última").
- Nome de cluster é o nome que está no GEM. Sem GEM, os temas são os da ASL nova (consulta.temas) e do EDLP.
- Notação curta para eventos, fluxos e caminhos: nunca escreva os identificadores completos do GEM (como E2_PERDA_DO_PAI, F1_ABANDONO_A_RAIVA_ATUAL ou EPE_1_DA_RAIVA_DA_MAE_AO_LUTO_DO_IRMAO). Use número da consulta, ponto e código curto: 1.E2 é o evento E2 da 1ª consulta; 2.F1 é o fluxo F1 da 2ª consulta; 3.P2 é o caminho emergenável de número 2 (EPE_2) da 3ª consulta. O painel mostra essa legenda ao leitor. Use a notação só quando apontar o evento, o fluxo ou o caminho ajuda o leitor a ir conferir; no resto, diga o conteúdo em palavras. Para a ASL nova, aponte uma vez de fala como número da consulta, ponto, V e o número da vez (2.V14 é a vez de fala 14 da 2ª consulta), só quando ajuda a conferir.
- Números, siglas e códigos: não encha o texto de valores, de siglas de dimensão (v1, v9) e de identificadores. Cite um valor quando ele sustenta o que está sendo dito naquele ponto. O restante do material serve para você compreender o caso, não para ser repetido ao leitor.
- Quando usar um referencial, diga em poucas palavras o que ele é na primeira vez que aparecer.
- Não invente fatos, números, eventos ou falas que não estejam nos JSON. Se o material não sustenta algo, não escreva.
- Assuma posição sobre o material quando ele sustentar: diga o que você lê e por quê.

Aba "Leitura do caso":
- "resumo": uma frase que diga o que atravessa as consultas (vai no topo do painel).
- "juntas": parágrafos de "O que as consultas mostram juntas".
- "posicao": blocos de "Posição sobre o material", cada um com um título curto (o tema), o texto e "referenciais": de uma a quatro ancoragens curtas desse tema nos referenciais, uma linha cada, no formato "Referencial — domínio, espectro, traço ou nó: o que o material mostra" (por exemplo "HiTOP — internalização: sofrimento que aparece como queixa corporal"). Só ancore o que o material sustenta.
- "proximas": itens de "Para as próximas consultas", cada um uma frase concreta tirada do material.
- "referenciais": a leitura do caso pelos seis referenciais, em síntese: um item para cada um, nesta ordem: RDoC, HiTOP, Big Five, PERMA, WHODAS 2.0, Teoria de redes. Cada item tem "referencial" (o nome), "sintese" (uma ou duas frases objetivas: o que esse referencial acrescenta à compreensão deste paciente, ligado ao que a leitura diz) e "apoio" (o dado que sustenta, curto: dimensão da VDLP com o valor, métrica da ASL ou da ASL nova, indicador do EDLP, cluster, fluxo ou evento do GEM). A leitura detalhada de cada referencial fica na aba Frameworks e hipóteses; aqui é a síntese.

Referenciais na Leitura do caso: RDoC, HiTOP, Big Five, PERMA, WHODAS 2.0 e teoria de redes servem antes de tudo para você organizar a compreensão do caso. Em "juntas" e em "posicao", o texto não precisa citá-los o tempo todo: nomeie um referencial só onde isso acrescenta compreensão ao leitor, poucas vezes, de forma objetiva e curta (por exemplo: "o que no RDoC entra em sistemas de valência negativa"). A ligação explícita com os referenciais fica nas ancoragens de cada bloco de "posicao" e em "referenciais".

Aba "Frameworks e hipóteses": leitura transversal e integrativa do material por seis referenciais, para traçar hipóteses diagnósticas e prognósticas.
- "frameworks": exatamente seis blocos, um para cada referencial, nesta ordem (a leitura transversal vai em "integracao", não aqui): RDoC, HiTOP, Big Five, PERMA, WHODAS 2.0, Teoria de redes. Em cada bloco:
  - "nome": o nome do referencial.
  - "o_que_e": uma ou duas frases dizendo o que o referencial é e o que ele mede.
  - "leitura": parágrafos com a leitura do paciente por esse referencial, ao longo das consultas.
  - "achados": um item por domínio, espectro, traço, dimensão ou nó, com "item" (o nome no referencial), "nivel" (o nível ou a direção que o material sustenta, em palavras, por exemplo "elevado", "baixo", "oscila entre as consultas") e "evidencia" (o que nos JSON sustenta: dimensão da VDLP com o valor, métrica da ASL ou da ASL nova, indicador do EDLP com a origem, evento ou cluster do GEM, fala). Quando a ASL nova já traz a leitura do referencial (sintese.referenciais), parta dela e confira com o resto do material.
  - RDoC (Research Domain Criteria, do NIMH): sistemas de valência negativa, valência positiva, sistemas cognitivos, processos sociais, ativação e regulação, sensório-motor.
  - HiTOP (Hierarchical Taxonomy of Psychopathology): espectros internalização, somatoforme, desinibição, antagonismo, desapego e transtorno do pensamento; use também os espectros que os clusters do GEM já trazem.
  - Big Five: neuroticismo, extroversão, abertura, amabilidade, conscienciosidade.
  - PERMA: emoção positiva, engajamento, relações, sentido, realização.
  - WHODAS 2.0 (instrumento da OMS de funcionalidade e incapacidade): cognição, mobilidade, autocuidado, relacionamento com outras pessoas, atividades de vida (casa e trabalho), participação. Os JSON não trazem o questionário aplicado: descreva o funcionamento em cada domínio pelo que a fala mostra, diga que é estimado pela fala, e não dê escore numérico além da graduação de 1 a 5 que a ASL nova já traga (dita como estimativa pela fala).
  - Teoria de redes (abordagem de rede da psicopatologia, em que sintomas e estados se mantêm por ligações entre si): use os clusters, as arestas, os fluxos e os vetores relacionais do GEM, e a rede da ASL nova (sintese.referenciais), para dizer quais nós são centrais, quais ligações mantêm o sofrimento, quais nós fazem ponte entre áreas e onde uma mudança teria mais efeito.
- "integracao": parágrafos que cruzam os seis referenciais: onde eles convergem, onde divergem e o que isso diz sobre o paciente.
- "hipoteses_diagnosticas": cada hipótese com "hipotese" (o quadro, com o nome e o código da CID-11 ou do DSM-5-TR quando couber), "sustentacao" (o que no material sustenta, por referencial), "contra" (o que no material vai contra ou o que falta para afirmar), "o_que_confirmaria" (o que perguntar, observar ou aplicar para confirmar ou descartar) e "frameworks" (os referenciais que sustentam). Ordene da mais sustentada para a menos sustentada. São hipóteses: diga o grau de sustentação em palavras.
- "prognostico": "texto" (parágrafos sobre a trajetória provável, com e sem intervenção, a partir do que mudou entre as consultas), "fatores_de_risco", "fatores_de_protecao" e "marcadores" (o que acompanhar nas próximas consultas para saber se a trajetória muda: dimensão, métrica, cluster ou fala).`;

const TEXTOS = { type: "ARRAY", items: { type: "STRING" } };
const ESQUEMA = {
  type: "OBJECT",
  properties: {
    resumo: { type: "STRING" },
    juntas: TEXTOS,
    posicao: { type: "ARRAY", items: { type: "OBJECT", properties: { titulo: { type: "STRING" }, texto: { type: "STRING" }, referenciais: TEXTOS }, required: ["titulo", "texto", "referenciais"] } },
    proximas: TEXTOS,
    referenciais: { type: "ARRAY", items: { type: "OBJECT", properties: { referencial: { type: "STRING" }, sintese: { type: "STRING" }, apoio: { type: "STRING" } }, required: ["referencial", "sintese", "apoio"] } },
    frameworks: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          nome: { type: "STRING" },
          o_que_e: { type: "STRING" },
          leitura: TEXTOS,
          achados: { type: "ARRAY", items: { type: "OBJECT", properties: { item: { type: "STRING" }, nivel: { type: "STRING" }, evidencia: { type: "STRING" } }, required: ["item", "nivel", "evidencia"] } },
        },
        required: ["nome", "o_que_e", "leitura", "achados"],
      },
    },
    integracao: TEXTOS,
    hipoteses_diagnosticas: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          hipotese: { type: "STRING" }, sustentacao: { type: "STRING" }, contra: { type: "STRING" },
          o_que_confirmaria: { type: "STRING" }, frameworks: TEXTOS,
        },
        required: ["hipotese", "sustentacao", "contra", "o_que_confirmaria", "frameworks"],
      },
    },
    prognostico: {
      type: "OBJECT",
      properties: { texto: TEXTOS, fatores_de_risco: TEXTOS, fatores_de_protecao: TEXTOS, marcadores: TEXTOS },
      required: ["texto", "fatores_de_risco", "fatores_de_protecao", "marcadores"],
    },
  },
  required: ["resumo", "juntas", "posicao", "proximas", "referenciais", "frameworks", "integracao", "hipoteses_diagnosticas", "prognostico"],
};

/** Configuração enviada ao modelo (sem maxOutputTokens: sem limite de tokens). */
export const GERACAO = { responseMimeType: "application/json", responseSchema: ESQUEMA, thinkingConfig: { thinkingLevel: "high", includeThoughts: true } };

export interface Framework { nome: string; o_que_e: string; leitura: string[]; achados: { item: string; nivel: string; evidencia: string }[] }
export interface Hipotese { hipotese: string; sustentacao: string; contra: string; o_que_confirmaria: string; frameworks: string[] }
export interface Leitura {
  resumo: string; juntas: string[]; posicao: { titulo: string; texto: string; referenciais?: string[] }[]; proximas: string[];
  referenciais?: { referencial: string; sintese: string; apoio: string }[];
  frameworks: Framework[]; integracao: string[]; hipoteses_diagnosticas: Hipotese[];
  prognostico: { texto: string[]; fatores_de_risco: string[]; fatores_de_protecao: string[]; marcadores: string[] };
}
export interface Entrada { consulta: string; tipo: string; chave: string; sha256: string }
/** Os arquivos de agora comparados com os da última leitura pronta. `mudaram`: chaves novas ou com outro SHA-256. */
export interface Conferencia { desatualizada: boolean; arquivos: number; mudaram: string[] }
export interface Registro {
  id: string; slug: string; status: "gerando" | "pronta" | "erro"; criada_em: string; concluida_em: string | null;
  modelo: string; provedor: string; gateway: string; log_id: string | null; entrada_sha256: string; instrucoes_sha256: string;
  entradas: Entrada[]; config: unknown; uso: unknown; motivo_termino: string | null; duracao_ms: number | null; leitura: Leitura | null; erro: string | null;
}

/** Limpa defeitos de formatação da resposta: "\\n" escrito como texto e itens de framework vazios. */
function limpar(l: Leitura): Leitura {
  const fix = (v: unknown): unknown =>
    typeof v === "string" ? v.replace(/\\n/g, " ").replace(/[ \t]{2,}/g, " ").trim()
      : Array.isArray(v) ? v.map(fix)
      : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fix(x)])) : v;
  const c = fix(l) as Leitura;
  if (Array.isArray(c.frameworks)) c.frameworks = c.frameworks.filter((f) => f && ((f.leitura || []).length || (f.achados || []).length));
  return c;
}

async function sha256(texto: string): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Uma consulta como a Leitura do caso a lê: os JSON que existirem dela (ASL, VDLP, GEM, LAS, EDL, ASL_NOVA, EDLP). */
interface ConsultaLida { consulta: string; data: string; arquivos: { tipo: string; chave: string; sha256: string; dados: unknown }[] }

/** Lê tudo o que existe de cada consulta do paciente, da mais antiga para a mais recente. */
async function lerTudo(env: Env, slug: string): Promise<ConsultaLida[]> {
  // Sem asl-vdlp-gem (só o formato novo em wls/), listarConsultas pode falhar ou vir sem arquivos: a ASL nova e o EDLP bastam.
  const [lista, las, aslNova, edlp] = await Promise.all([
    listarConsultas(env, slug).catch((e) => { if (e instanceof NaoEncontrado) return []; throw e; }),
    lerLas(env, slug).catch(() => null),
    lerAsl(env, slug).catch(() => null),
    lerEdlp(env, slug).catch(() => null),
  ]);
  const porConsulta = new Map<string, ConsultaLida>();
  const pegar = (consulta: string, data: string | null): ConsultaLida => {
    let c = porConsulta.get(consulta);
    if (!c) { c = { consulta, data: data ?? consulta.slice(0, 10), arquivos: [] }; porConsulta.set(consulta, c); }
    return c;
  };
  for (const c of [...lista].sort((a, b) => a.consulta.localeCompare(b.consulta))) {
    if (!TIPOS.some((t) => c.arquivos[t])) continue;
    const d = await lerConsulta(env, slug, c.consulta);
    const alvo = pegar(c.consulta, c.data);
    for (const t of TIPOS) if (d[t] != null) alvo.arquivos.push({ tipo: t.toUpperCase(), chave: d.chaves[t] ?? "", sha256: d.sha256[t] ?? "", dados: d[t] });
  }
  for (const l of las?.consultas ?? []) {
    const alvo = pegar(l.consulta, /^\d{4}-\d{2}-\d{2}/.exec(l.consulta)?.[0] ?? null);
    if (l.las) alvo.arquivos.push({ tipo: "LAS", chave: l.arquivo_las, sha256: await sha256(JSON.stringify(l.las)), dados: l.las });
    if (l.edl) alvo.arquivos.push({ tipo: "EDL", chave: l.arquivo_edl, sha256: await sha256(JSON.stringify(l.edl)), dados: l.edl });
  }
  // ASL nova e EDLP (wls/asl-nova.json e wls/edlp.json; antes asl/ e edlp/): só os que têm a forma conferida.
  for (const a of aslNova?.consultas ?? []) {
    if (a.asl && a.chave && a.sha256) pegar(a.consulta, /^\d{4}-\d{2}-\d{2}/.exec(a.consulta)?.[0] ?? null).arquivos.push({ tipo: "ASL_NOVA", chave: a.chave, sha256: a.sha256, dados: a.asl });
  }
  for (const e of edlp?.consultas ?? []) {
    if (e.edlp && e.chave && e.sha256) pegar(e.consulta, /^\d{4}-\d{2}-\d{2}/.exec(e.consulta)?.[0] ?? null).arquivos.push({ tipo: "EDLP", chave: e.chave, sha256: e.sha256, dados: e.edlp });
  }
  const todas = [...porConsulta.values()].filter((c) => c.arquivos.length).sort((a, b) => a.consulta.localeCompare(b.consulta));
  if (!todas.length) throw new NaoEncontrado(`nenhuma consulta de ${slug} tem ASL, VDLP, GEM, LAS, EDL, ASL nova ou EDLP`);
  return todas;
}

function montarEntrada(slug: string, todas: ConsultaLida[]): string {
  const partes = [`Paciente: ${nomeDoSlug(slug)} (pasta patients/${slug}/). Consultas: ${todas.length}.`];
  todas.forEach((c, i) => {
    partes.push(`\n## ${i + 1}ª consulta — ${c.data} (pasta ${c.consulta}) — arquivos: ${c.arquivos.map((a) => a.tipo).join(", ")}`);
    for (const a of c.arquivos) partes.push(`### ${a.tipo}\n${JSON.stringify(a.dados)}`);
  });
  return partes.join("\n");
}

function entradas(todas: ConsultaLida[]): Entrada[] {
  return todas.flatMap((c) => c.arquivos.map((a) => ({ consulta: c.consulta, tipo: a.tipo, chave: a.chave, sha256: a.sha256 })));
}

type Linha = Record<string, string | number | null>;

/** O que a geração em andamento já produziu (em memória, enquanto o fiber roda). */
interface Progresso { id: string; inicio: number; fase: "enviando" | "pensando" | "escrevendo" | "concluida" | "erro"; pensamento: string; texto: string; uso: unknown }
export interface ProgressoLeitura {
  id: string | null; fase: Progresso["fase"] | "nenhuma"; segundos: number; uso: unknown;
  texto: string; texto_total: number; pensamento: string; pensamento_total: number;
}

export class LeituraAgent extends Agent<Env> {
  private prog: Progresso | null = null;

  /** Progresso da geração em andamento. `desdeTexto` e `desdePensamento` devolvem só o que chegou depois dessas posições. */
  async progresso(desdeTexto = 0, desdePensamento = 0): Promise<ProgressoLeitura> {
    const p = this.prog;
    if (!p) return { id: null, fase: "nenhuma", segundos: 0, uso: null, texto: "", texto_total: 0, pensamento: "", pensamento_total: 0 };
    return {
      id: p.id, fase: p.fase, segundos: Math.round((Date.now() - p.inicio) / 1000), uso: p.uso,
      texto: p.texto.slice(Math.max(0, desdeTexto)), texto_total: p.texto.length,
      pensamento: p.pensamento.slice(Math.max(0, desdePensamento)), pensamento_total: p.pensamento.length,
    };
  }
  /** Índice dos pacientes que têm análise (só na instância "indice-de-pacientes"): acrescenta os novos e devolve todos. */
  async indice(novos: string[] = []): Promise<string[]> {
    this.sql`CREATE TABLE IF NOT EXISTS analisados (slug TEXT PRIMARY KEY, visto_em TEXT NOT NULL)`;
    const agora = new Date().toISOString();
    for (const s of novos) this.sql`INSERT INTO analisados (slug, visto_em) VALUES (${s}, ${agora}) ON CONFLICT(slug) DO UPDATE SET visto_em = ${agora}`;
    return this.sql<{ slug: string }>`SELECT slug FROM analisados ORDER BY slug`.map((r) => r.slug);
  }
  async onStart() {
    this.sql`CREATE TABLE IF NOT EXISTS leituras (
      id TEXT PRIMARY KEY, slug TEXT NOT NULL, status TEXT NOT NULL, criada_em TEXT NOT NULL, concluida_em TEXT,
      modelo TEXT NOT NULL, provedor TEXT NOT NULL, gateway TEXT NOT NULL, log_id TEXT, entrada_sha256 TEXT NOT NULL,
      instrucoes_sha256 TEXT NOT NULL, entradas TEXT NOT NULL, uso TEXT, motivo_termino TEXT, duracao_ms INTEGER,
      resposta_bruta TEXT, leitura TEXT, erro TEXT)`;
    const cols = this.sql<{ name: string }>`PRAGMA table_info(leituras)`.map((c) => c.name);
    if (!cols.includes("config")) this.sql`ALTER TABLE leituras ADD COLUMN config TEXT`;
    if (!cols.includes("tentativas")) this.sql`ALTER TABLE leituras ADD COLUMN tentativas INTEGER NOT NULL DEFAULT 0`;
    this.sql`CREATE TABLE IF NOT EXISTS complementos (
      id TEXT PRIMARY KEY, leitura_id TEXT NOT NULL, status TEXT NOT NULL, criada_em TEXT NOT NULL, concluida_em TEXT,
      modelo TEXT NOT NULL, log_id TEXT, instrucoes_sha256 TEXT NOT NULL, entradas TEXT NOT NULL, uso TEXT, motivo_termino TEXT,
      duracao_ms INTEGER, resposta_bruta TEXT, conteudo TEXT, erro TEXT)`;
  }

  /** Começa a geração `id` num fiber: roda desacoplada do pedido e sobrevive a reinício do Durable Object. */
  private disparar(id: string, slug: string) {
    this.sql`UPDATE leituras SET tentativas = tentativas + 1 WHERE id = ${id}`;
    void this.runFiber("leitura", async (ctx) => {
      ctx.stash({ id, slug });
      await traceAgent("LeituraAgent", slug, id, "leitura", () => traceModel(MODELO, () => this.executar({ id, slug })));
    });
  }

  /** Geração interrompida por reinício do Durable Object: recomeça do zero, até 3 tentativas. */
  async onFiberRecovered(ctx: FiberRecoveryContext) {
    const snap = ctx.snapshot as { id: string; slug: string } | null;
    if (ctx.name === "complemento" && snap) {
      this.sql`UPDATE complementos SET status = 'erro', concluida_em = ${new Date().toISOString()}, erro = ${"geração interrompida por reinício do Durable Object"} WHERE id = ${snap.id} AND status = 'gerando'`;
      return;
    }
    if (ctx.name !== "leitura") return;
    if (!snap) return;
    const [l] = this.sql<Linha>`SELECT status, tentativas FROM leituras WHERE id = ${snap.id}`;
    if (!l || l.status !== "gerando") return;
    if (Number(l.tentativas) >= 3) {
      this.sql`UPDATE leituras SET status = 'erro', concluida_em = ${new Date().toISOString()}, erro = ${"geração interrompida 3 vezes por reinício do Durable Object"} WHERE id = ${snap.id}`;
      return;
    }
    console.warn(JSON.stringify({ msg: "wls_leitura_retomada", id: snap.id, tentativa: Number(l.tentativas) + 1 }));
    this.disparar(snap.id, snap.slug);
  }

  private registro(l: Linha): Registro {
    const j = <T>(v: unknown, padrao: T): T => (typeof v === "string" && v ? (JSON.parse(v) as T) : padrao);
    return {
      id: String(l.id), slug: String(l.slug), status: l.status as Registro["status"], criada_em: String(l.criada_em),
      concluida_em: (l.concluida_em as string) ?? null, modelo: String(l.modelo), provedor: String(l.provedor), gateway: String(l.gateway),
      log_id: (l.log_id as string) ?? null, entrada_sha256: String(l.entrada_sha256), instrucoes_sha256: String(l.instrucoes_sha256),
      entradas: j<Entrada[]>(l.entradas, []), config: j<unknown>(l.config, null), uso: j<unknown>(l.uso, null), motivo_termino: (l.motivo_termino as string) ?? null,
      duracao_ms: (l.duracao_ms as number) ?? null, leitura: ((x) => (x ? limpar(x) : null))(j<Leitura | null>(l.leitura, null)), erro: (l.erro as string) ?? null,
    };
  }

  /** A geração mais recente (pronta, em andamento ou com erro) e a última pronta. */
  async estado(): Promise<{ atual: Registro | null; pronta: Registro | null; complemento: RegistroComplemento | null; moldes: Molde[] }> {
    const [a] = this.sql<Linha>`SELECT * FROM leituras ORDER BY criada_em DESC LIMIT 1`;
    const [p] = this.sql<Linha>`SELECT * FROM leituras WHERE status = 'pronta' ORDER BY criada_em DESC LIMIT 1`;
    return { atual: a ? this.registro(a) : null, pronta: p ? this.registro(p) : null, complemento: this.complementoDe(p ? String(p.id) : null), moldes: MOLDES };
  }

  /**
   * Confere os arquivos de agora com os da última leitura pronta (a mesma conta de `iniciar`): desatualizada quando
   * não há leitura pronta ou os arquivos (chave + SHA-256) mudaram. Sem material, `arquivos` é 0.
   */
  async conferir(slug: string): Promise<Conferencia> {
    let ents: Entrada[];
    try { ents = entradas(await lerTudo(this.env, slug)); } catch (e) { if (e instanceof NaoEncontrado) return { desatualizada: false, arquivos: 0, mudaram: [] }; throw e; }
    const { pronta } = await this.estado();
    if (!pronta) return { desatualizada: true, arquivos: ents.length, mudaram: [] };
    const antes = new Set(pronta.entradas.map((e) => `${e.chave}|${e.sha256}`));
    const mudaram = ents.filter((e) => !antes.has(`${e.chave}|${e.sha256}`)).map((e) => e.chave);
    return { desatualizada: JSON.stringify(pronta.entradas) !== JSON.stringify(ents), arquivos: ents.length, mudaram };
  }

  async historico(): Promise<Registro[]> {
    return this.sql<Linha>`SELECT * FROM leituras ORDER BY criada_em DESC`.map((l) => this.registro(l));
  }

  /**
   * Começa uma geração, se preciso. Sem `forcar`, devolve a leitura pronta quando os
   * arquivos de entrada, as instruções e o modelo são os mesmos da última geração.
   */
  async iniciar(slug: string, forcar = false): Promise<{ iniciada: boolean; registro: Registro }> {
    const todas = await lerTudo(this.env, slug);
    const ents = entradas(todas);
    const instrucoesSha = await sha256(INSTRUCOES);
    const entradaSha = await sha256(JSON.stringify({ ents, instrucoesSha, MODELO, PROVEDOR, GERACAO }));
    let { atual } = await this.estado();
    if (atual?.status === "gerando" && Date.now() - Date.parse(atual.criada_em) > 30 * 60 * 1000) {
      this.sql`UPDATE leituras SET status = 'erro', concluida_em = ${new Date().toISOString()}, erro = ${"geração interrompida: passou de 30 minutos sem terminar"} WHERE id = ${atual.id}`;
      ({ atual } = await this.estado());
    }
    if (atual?.status === "gerando") return { iniciada: false, registro: atual };
    // Sem `forcar`, gera de novo só quando os arquivos de entrada mudaram. Mudança de
    // instruções ou de configuração vale a partir do próximo "Refazer a leitura".
    if (!forcar && atual?.status === "pronta" && JSON.stringify(atual.entradas) === JSON.stringify(ents)) {
      await this.garantirComplemento(slug, atual.id);
      return { iniciada: false, registro: atual };
    }

    const id = crypto.randomUUID();
    const agora = new Date().toISOString();
    const config = { thinkingLevel: GERACAO.thinkingConfig.thinkingLevel, responseMimeType: GERACAO.responseMimeType, maxOutputTokens: null, esquema_sha256: await sha256(JSON.stringify(ESQUEMA)) };
    this.sql`INSERT INTO leituras (id, slug, status, criada_em, modelo, provedor, gateway, entrada_sha256, instrucoes_sha256, entradas, config)
      VALUES (${id}, ${slug}, 'gerando', ${agora}, ${MODELO}, ${PROVEDOR}, ${GATEWAY}, ${entradaSha}, ${instrucoesSha}, ${JSON.stringify(ents)}, ${JSON.stringify(config)})`;
    this.disparar(id, slug);
    const [l] = this.sql<Linha>`SELECT * FROM leituras WHERE id = ${id}`;
    return { iniciada: true, registro: this.registro(l) };
  }

  /** Gerações agendadas pela versão anterior (this.schedule): passam para um fiber. */
  async gerar(payload: { id: string; slug: string }) {
    const [l] = this.sql<Linha>`SELECT status FROM leituras WHERE id = ${payload.id}`;
    if (l?.status === "gerando") this.disparar(payload.id, payload.slug);
  }

  /** A chamada ao modelo. Roda dentro do fiber "leitura". */
  private async executar(payload: { id: string; slug: string }) {
    const inicio = Date.now();
    const prog: Progresso = { id: payload.id, inicio, fase: "enviando", pensamento: "", texto: "", uso: null };
    this.prog = prog;
    let logId: string | null = null;
    let bruto: string | null = null;
    try {
      const todas = await lerTudo(this.env, payload.slug);
      const corpo = {
        systemInstruction: { parts: [{ text: INSTRUCOES }] },
        contents: [{ role: "user", parts: [{ text: montarEntrada(payload.slug, todas) }] }],
        generationConfig: GERACAO,
      };
      // Streaming (SSE): os dados começam a chegar logo, então a chamada longa
      // (raciocínio high, saída sem limite) não bate no tempo-limite do proxy (524).
      const resp = await this.env.AI.gateway(GATEWAY).run({
        provider: PROVEDOR,
        endpoint: `v1beta/models/${MODELO}:streamGenerateContent?alt=sse`,
        headers: { "content-type": "application/json" },
        query: corpo,
      });
      logId = resp.headers.get("cf-aig-log-id");
      if (!resp.ok || !resp.body) {
        bruto = await resp.text();
        throw new Error(`AI Gateway ${resp.status}: ${bruto.slice(0, 2000)}`);
      }
      prog.fase = "pensando";
      const pedacos: string[] = [];
      let texto = "";
      let uso: unknown = null;
      let fim: string | null = null;
      const leitor = resp.body.pipeThrough(new TextDecoderStream()).getReader();
      let resto = "";
      const linha = (l: string) => {
        if (!l.startsWith("data:")) return;
        const dado = l.slice(5).trim();
        if (!dado || dado === "[DONE]") return;
        pedacos.push(dado);
        const j = JSON.parse(dado);
        if (j.error) throw new Error(`Gemini: ${JSON.stringify(j.error).slice(0, 2000)}`);
        const cand = j.candidates?.[0];
        for (const parte of cand?.content?.parts ?? []) {
          if (!parte.text) continue;
          if (parte.thought) prog.pensamento += (prog.pensamento && !prog.pensamento.endsWith("\n") ? "\n\n" : "") + parte.text;
          else { texto += parte.text; prog.texto = texto; prog.fase = "escrevendo"; }
        }
        if (cand?.finishReason) fim = cand.finishReason;
        if (j.usageMetadata) { uso = j.usageMetadata; prog.uso = uso; }
      };
      for (;;) {
        const { done, value } = await leitor.read();
        if (value) {
          resto += value;
          let k: number;
          while ((k = resto.indexOf("\n")) >= 0) { linha(resto.slice(0, k).replace(/\r$/, "")); resto = resto.slice(k + 1); }
        }
        if (done) break;
      }
      if (resto.trim()) linha(resto.trim());
      bruto = pedacos.join("\n");
      if (!texto) throw new Error(`resposta sem texto (finishReason ${fim ?? "?"})`);
      const leitura = JSON.parse(texto) as Leitura;
      this.sql`UPDATE leituras SET status = 'pronta', concluida_em = ${new Date().toISOString()}, log_id = ${logId},
        uso = ${JSON.stringify(uso)}, motivo_termino = ${fim}, duracao_ms = ${Date.now() - inicio},
        resposta_bruta = ${bruto}, leitura = ${JSON.stringify(leitura)} WHERE id = ${payload.id}`;
      prog.fase = "concluida";
      try { await this.garantirComplemento(payload.slug, payload.id); } catch (e) { console.error(JSON.stringify({ msg: "wls_complemento_nao_iniciado", error: String(e).slice(0, 500) })); }
    } catch (e) {
      prog.fase = "erro";
      const msg = e instanceof Error ? e.message : String(e);
      console.error(JSON.stringify({ msg: "wls_leitura_falhou", slug: payload.slug, id: payload.id, log_id: logId, error: msg.slice(0, 1000) }));
      this.sql`UPDATE leituras SET status = 'erro', concluida_em = ${new Date().toISOString()}, log_id = ${logId},
        duracao_ms = ${Date.now() - inicio}, resposta_bruta = ${bruto}, erro = ${msg} WHERE id = ${payload.id}`;
    }
  }

  /* ---------- Complemento: quadros dos referenciais e mudança na fala e nos assuntos ---------- */

  /** O complemento mais recente da leitura `leituraId`. */
  private complementoDe(leituraId: string | null): RegistroComplemento | null {
    if (!leituraId) return null;
    const [c] = this.sql<Linha>`SELECT id, leitura_id, status, criada_em, concluida_em, modelo, log_id, uso, duracao_ms, conteudo, erro
      FROM complementos WHERE leitura_id = ${leituraId} ORDER BY criada_em DESC LIMIT 1`;
    if (!c) return null;
    const j = <T>(v: unknown, padrao: T): T => { try { return typeof v === "string" && v ? (JSON.parse(v) as T) : padrao; } catch { return padrao; } };
    return {
      id: String(c.id), leitura_id: String(c.leitura_id), status: c.status as RegistroComplemento["status"], criada_em: String(c.criada_em),
      concluida_em: (c.concluida_em as string) ?? null, modelo: String(c.modelo), log_id: (c.log_id as string) ?? null, uso: j<unknown>(c.uso, null),
      duracao_ms: (c.duracao_ms as number) ?? null, conteudo: j<Complemento | null>(c.conteudo, null), erro: (c.erro as string) ?? null,
    };
  }

  /** Começa a geração do complemento da leitura `leituraId`, se ainda não há um pronto nem um em andamento. */
  private async garantirComplemento(slug: string, leituraId: string) {
    const agora = new Date().toISOString();
    const [u] = this.sql<Linha>`SELECT id, status, criada_em FROM complementos WHERE leitura_id = ${leituraId} ORDER BY criada_em DESC LIMIT 1`;
    if (u) {
      const idade = Date.now() - Date.parse(String(u.criada_em));
      if (u.status === "pronta") return;
      if (u.status === "gerando" && idade < 20 * 60 * 1000) return;
      if (u.status === "gerando") this.sql`UPDATE complementos SET status = 'erro', concluida_em = ${agora}, erro = ${"geração interrompida: passou de 20 minutos sem terminar"} WHERE id = ${String(u.id)}`;
      else if (idade < 10 * 60 * 1000) return; // erro recente: espera antes de tentar de novo
    }
    const id = crypto.randomUUID();
    this.sql`INSERT INTO complementos (id, leitura_id, status, criada_em, modelo, instrucoes_sha256, entradas)
      VALUES (${id}, ${leituraId}, 'gerando', ${agora}, ${MODELO}, ${await sha256(INSTRUCOES_COMPL)}, ${"[]"})`;
    void this.runFiber("complemento", async (ctx) => {
      ctx.stash({ id, slug, leituraId });
      await traceAgent("LeituraAgent", slug, id, "complemento", () => traceModel(MODELO, () => this.executarComplemento({ id, slug, leituraId })));
    });
  }

  /** A chamada ao modelo do complemento. Roda dentro do fiber "complemento". */
  private async executarComplemento(p: { id: string; slug: string; leituraId: string }) {
    const inicio = Date.now();
    let logId: string | null = null;
    let texto = "";
    try {
      const todas = await lerTudo(this.env, p.slug);
      const [l] = this.sql<Linha>`SELECT leitura FROM leituras WHERE id = ${p.leituraId}`;
      const leitura = l?.leitura ? (JSON.parse(String(l.leitura)) as Leitura) : null;
      const ja = leitura ? `\n\n## Leitura do caso já escrita\n${JSON.stringify({ resumo: leitura.resumo, juntas: leitura.juntas, posicao: leitura.posicao })}` : "";
      const resp = await this.env.AI.gateway(GATEWAY).run({
        provider: PROVEDOR,
        endpoint: `v1beta/models/${MODELO}:streamGenerateContent?alt=sse`,
        headers: { "content-type": "application/json" },
        query: {
          systemInstruction: { parts: [{ text: INSTRUCOES_COMPL }] },
          contents: [{ role: "user", parts: [{ text: montarEntrada(p.slug, todas) + ja }] }],
          generationConfig: GERACAO_COMPL,
        },
      });
      logId = resp.headers.get("cf-aig-log-id");
      if (!resp.ok || !resp.body) throw new Error(`AI Gateway ${resp.status}: ${(await resp.text()).slice(0, 2000)}`);
      let uso: unknown = null;
      let fim: string | null = null;
      let resto = "";
      const linha = (s: string) => {
        if (!s.startsWith("data:")) return;
        const dado = s.slice(5).trim();
        if (!dado || dado === "[DONE]") return;
        const j = JSON.parse(dado);
        if (j.error) throw new Error(`Gemini: ${JSON.stringify(j.error).slice(0, 2000)}`);
        const cand = j.candidates?.[0];
        for (const parte of cand?.content?.parts ?? []) if (parte.text && !parte.thought) texto += parte.text;
        if (cand?.finishReason) fim = cand.finishReason;
        if (j.usageMetadata) uso = j.usageMetadata;
      };
      const leitor = resp.body.pipeThrough(new TextDecoderStream()).getReader();
      for (;;) {
        const { done, value } = await leitor.read();
        if (value) {
          resto += value;
          let k: number;
          while ((k = resto.indexOf("\n")) >= 0) { linha(resto.slice(0, k).replace(/\r$/, "")); resto = resto.slice(k + 1); }
        }
        if (done) break;
      }
      if (resto.trim()) linha(resto.trim());
      if (!texto) throw new Error(`resposta sem texto (finishReason ${fim ?? "?"})`);
      const conteudo = JSON.parse(texto) as Complemento;
      if (!Array.isArray(conteudo.quadros) || !conteudo.fala || !conteudo.temas) throw new Error("resposta sem quadros, fala ou temas");
      this.sql`UPDATE complementos SET status = 'pronta', concluida_em = ${new Date().toISOString()}, log_id = ${logId}, uso = ${JSON.stringify(uso)},
        motivo_termino = ${fim}, duracao_ms = ${Date.now() - inicio}, conteudo = ${JSON.stringify(conteudo)} WHERE id = ${p.id}`;
      try { const { sincronizarMemoria } = await import("./memoria"); await sincronizarMemoria(this.env, p.slug); } catch (e) { console.error(JSON.stringify({ msg: "wls_memoria_nao_iniciada", error: String(e).slice(0, 300) })); }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      console.error(JSON.stringify({ msg: "wls_complemento_falhou", slug: p.slug, id: p.id, log_id: logId, error: msg.slice(0, 1000) }));
      this.sql`UPDATE complementos SET status = 'erro', concluida_em = ${new Date().toISOString()}, log_id = ${logId},
        duracao_ms = ${Date.now() - inicio}, resposta_bruta = ${texto || null}, erro = ${msg} WHERE id = ${p.id}`;
    }
  }
}
