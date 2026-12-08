/**
 * Linguagem (ASL) do paciente: a ASL de cada consulta (sem a transcrição) e as medidas
 * da fala ao longo das consultas. Nada aqui é escrito por modelo: tudo vem dos JSON.
 */
import { lerConsultasCompletas, type ConsultaCompleta } from "./dados";
import { validarNome } from "./bucket";
import { cosseno, embeddings, MODELO_EMBEDDING } from "./embedding";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type J = any;
const pega = (o: J, c: string): J => c.split(".").reduce((a: J, k) => (a == null ? a : a[k]), o);
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

export interface SerieLing {
  chave: string; nome: string; dominio: string; formato: "pct" | "num" | "saldo";
  /** Escala fixa da medida, quando existe. */
  faixa: [number, number] | null;
  /** O que a medida quer dizer na prática. */
  pratica: string;
  valores: (number | null)[];
}
export interface ConsultaLing { consulta: string; data: string; rotulo: string; palavras: number | null; turnos: number | null; temas: string[]; topicos: string[];
  /** Os assuntos mostrados na coluna da consulta e, para cada um, o assunto mais parecido de uma consulta anterior (por embedding). */
  assuntos: string[]; antes: ({ assunto: string; rotulo: string; semelhanca: number } | null)[] }
export interface Linguagem { slug: string; consultas: ConsultaLing[]; series: SerieLing[]; asl: Record<string, J>; modelo_assuntos?: string; limiar_assuntos?: number }

/** A partir desta semelhança, um assunto é marcado como retomada de um assunto de consulta anterior. */
export const LIMIAR_ASSUNTOS = 0.8;

const MQ = "metricas_quantitativas";
const tempo = (a: J, k: "passado" | "presente" | "futuro") =>
  num(pega(a, `morfossintaxe.conjugacao_verbal.${MQ}.tempos_proporcionais.${k === "presente" ? k : k + "_total"}`)) ??
  num(pega(a, `consistencia_temporal.${MQ}.proporcoes.${k}`));

const MEDIDAS: (Omit<SerieLing, "valores"> & { de: (a: J) => number | null })[] = [
  { chave: "fala_de_si", nome: "Fala de si", dominio: "Morfossintaxe", formato: "pct", faixa: null,
    pratica: "Parte das palavras que são eu, me, meu, minha. Mais alto: a fala está mais voltada para si mesmo.",
    de: (a) => num(pega(a, `morfossintaxe.marcadores_morfologicos.${MQ}.densidade_primeira_pessoa`)) },
  { chave: "presente", nome: "Fala no presente", dominio: "Tempo", formato: "pct", faixa: [0, 1],
    pratica: "Parte dos verbos no presente: o que está acontecendo agora.", de: (a) => tempo(a, "presente") },
  { chave: "passado", nome: "Fala no passado", dominio: "Tempo", formato: "pct", faixa: [0, 1],
    pratica: "Parte dos verbos no passado: relato do que já aconteceu.", de: (a) => tempo(a, "passado") },
  { chave: "futuro", nome: "Fala no futuro", dominio: "Tempo", formato: "pct", faixa: [0, 1],
    pratica: "Parte dos verbos no futuro. Mais alto: mais planos e previsões na fala.", de: (a) => tempo(a, "futuro") },
  { chave: "saldo_emocional", nome: "Saldo das palavras de emoção", dominio: "Semântica", formato: "saldo", faixa: null,
    pratica: "Saldo entre palavras positivas e negativas. Abaixo de zero: pesam mais as negativas.",
    de: (a) => num(pega(a, `semantica.polaridade_emocional.${MQ}.score_valencia_agregado`)) },
  { chave: "emocao_nomeada", nome: "Emoções ditas com nome", dominio: "Semântica", formato: "pct", faixa: null,
    pratica: "Parte das palavras que nomeiam emoções (medo, raiva, alívio).",
    de: (a) => num(pega(a, `semantica.campos_semanticos.${MQ}.densidade_por_campo.emocoes`)) },
  { chave: "certeza", nome: "Certeza e dúvida", dominio: "Pragmática", formato: "saldo", faixa: null,
    pratica: "Acima de zero: mais marcas de certeza (sei, com certeza) do que de dúvida (talvez, acho, não sei).",
    de: (a) => num(pega(a, `pragmatica.modalizacao.${MQ}.balanco_certeza_incerteza`)) },
  { chave: "pedidos", nome: "Pedidos e perguntas ao outro", dominio: "Pragmática", formato: "pct", faixa: null,
    pratica: "Parte das frases que pedem ou perguntam algo a quem escuta.",
    de: (a) => num(pega(a, `pragmatica.atos_de_fala.${MQ}.proporcoes.diretivos`)) },
  { chave: "expressivos", nome: "Sentimento dito diretamente", dominio: "Pragmática", formato: "pct", faixa: null,
    pratica: "Parte das frases que expressam um sentimento (agradecer, lamentar, desabafar).",
    de: (a) => num(pega(a, `pragmatica.atos_de_fala.${MQ}.proporcoes.expressivos`)) },
  { chave: "conectivos", nome: "Ligação entre as ideias", dominio: "Coerência e coesão", formato: "pct", faixa: null,
    pratica: "Parte das palavras que ligam uma ideia à outra (porque, mas, então). Mais alto: raciocínio mais encadeado.",
    de: (a) => num(pega(a, `coerencia_coesao.coesao_gramatical.${MQ}.densidade_conectivos`)) },
  { chave: "coerencia", nome: "Coerência do relato", dominio: "Coerência e coesão", formato: "num", faixa: [0, 1],
    pratica: "De 0 a 1. Mais alto: o relato segue um fio, com menos saltos de assunto.",
    de: (a) => num(pega(a, `coerencia_coesao.coerencia_textual.${MQ}.score_coerencia_global`)) },
  { chave: "fluencia", nome: "Fluência", dominio: "Fluência", formato: "num", faixa: [0, 1],
    pratica: "De 0 a 1. Mais alto: menos recomeços, repetições e pausas preenchidas (é, né, tipo).",
    de: (a) => num(pega(a, `fragmentacao_fluencia.${MQ}.score_fluencia_geral`)) },
  { chave: "frases_elaboradas", nome: "Frases elaboradas", dominio: "Morfossintaxe", formato: "pct", faixa: [0, 1],
    pratica: "Parte das frases com mais de uma oração, uma dependendo da outra (que, porque, quando).",
    de: (a) => {
      const d = pega(a, `morfossintaxe.estrutura_sintatica.${MQ}.complexidade_distribuicao`) ?? {};
      const tot = ["simples", "composta_coordenacao", "composta_subordinacao", "complexa"].reduce((s, k) => s + (num(d[k]) ?? 0), 0);
      return tot ? ((num(d.composta_subordinacao) ?? 0) + (num(d.complexa) ?? 0)) / tot : null;
    } },
  { chave: "palavras_turno", nome: "Palavras por vez de fala", dominio: "Volume", formato: "num", faixa: null,
    pratica: "Quanto a pessoa fala a cada vez que toma a palavra.", de: (a) => num(pega(a, "metadata.palavras_por_turno_medio")) },
  { chave: "ideias_frase", nome: "Ideias por frase", dominio: "Densidade", formato: "num", faixa: null,
    pratica: "Quantas informações cabem em cada frase.",
    de: (a) => num(pega(a, `complexidade_densidade.densidade_informacional.${MQ}.proposicoes_por_sentenca`)) },
];

const textos = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

export function montarLinguagem(slug: string, todas: ConsultaCompleta[]): Linguagem {
  const asl: Record<string, J> = {};
  const consultas = todas.map((c, i) => {
    const a = c.asl ?? {};
    const semFala = Object.fromEntries(Object.entries(a).filter(([k]) => k !== "transcricao_filtrada"));
    asl[c.consulta] = semFala;
    return {
      consulta: c.consulta, data: `${c.data.slice(8, 10)}/${c.data.slice(5, 7)}/${c.data.slice(0, 4)}`, rotulo: `${i + 1}ª consulta`,
      palavras: num(pega(a, "metadata.total_palavras_falante")), turnos: num(pega(a, "metadata.num_turnos_falante")),
      temas: textos(pega(a, "contexto_identificado.dominio_tematico")), topicos: textos(pega(a, `semantica.campos_semanticos.${MQ}.topicos_principais`)),
      assuntos: [] as string[], antes: [] as ConsultaLing["antes"],
    };
  });
  const series = MEDIDAS.map(({ de, ...m }) => ({ ...m, valores: todas.map((c) => de(c.asl ?? {})) })).filter((s) => s.valores.some((v) => v != null));
  return { slug, consultas, series, asl };
}

export async function linguagemDoPaciente(env: Env, slug: unknown): Promise<Linguagem> {
  const s = validarNome("paciente", slug);
  const l = montarLinguagem(s, await lerConsultasCompletas(env, s));
  l.consultas.forEach((c) => { c.assuntos = c.temas.length ? c.temas : c.topicos; c.antes = c.assuntos.map(() => null); });
  try {
    const todos = l.consultas.flatMap((c, k) => c.assuntos.map((a, j) => ({ k, j, a })));
    if (l.consultas.length > 1 && todos.length) {
      const vet = await embeddings(env, todos.map((x) => x.a));
      todos.forEach((x, i) => {
        let melhor: { assunto: string; rotulo: string; semelhanca: number } | null = null;
        todos.forEach((y, n) => {
          if (y.k >= x.k) return;
          const sm = cosseno(vet[i], vet[n]);
          if (!melhor || sm > melhor.semelhanca) melhor = { assunto: y.a, rotulo: l.consultas[y.k].rotulo, semelhanca: Math.round(sm * 1000) / 1000 };
        });
        l.consultas[x.k].antes[x.j] = melhor;
      });
      l.modelo_assuntos = MODELO_EMBEDDING; l.limiar_assuntos = LIMIAR_ASSUNTOS;
    }
  } catch (e) {
    console.error(JSON.stringify({ msg: "wls_assuntos_embedding_falhou", error: String(e).slice(0, 500) }));
  }
  return l;
}
