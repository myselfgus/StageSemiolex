/**
 * Temas ao longo das consultas: os clusters do GEM de cada consulta, lado a lado, e as
 * ligações entre clusters de consultas seguidas que tratam do mesmo tema com outro nome.
 *
 * A semelhança entre dois clusters é o cosseno entre os embeddings do texto de cada um
 * (nome do cluster + resumo semântico dos eventos dele), calculados pelo gemini-embedding-2 (Google AI Studio, pelo AI Gateway voither).
 * Nada é escrito por modelo de linguagem: os nomes são os do GEM.
 */
import { painelDoPaciente } from "./dados";
import { cosseno, embeddings, MODELO_EMBEDDING } from "./embedding";

export { MODELO_EMBEDDING };

/**
 * Dois clusters de consultas seguidas são ligados quando a semelhança passa do limiar e
 * um é o mais parecido do outro (em pelo menos uma das direções). Com o gemini-embedding-2,
 * os cossenos entre clusters do mesmo paciente ficam entre 0,62 e 0,85 (mediana perto de
 * 0,75 nos pacientes reais), por isso o limiar é 0,785; AMPLITUDE é a faixa acima do limiar
 * usada para a espessura das linhas.
 */
export const LIMIAR = 0.785;
export const AMPLITUDE = 0.07;

export interface TemaCluster { id: string; consulta: string; cluster_id: string; numero: number; nome: string; tipo: string; n_eventos: number; hitop: string }
export interface TemaLigacao { de: string; para: string; semelhanca: number }
export interface Temas {
  modelo: string; limiar: number; amplitude: number;
  consultas: { consulta: string; rotulo: string; data: string }[];
  clusters: TemaCluster[]; ligacoes: TemaLigacao[];
}

export async function temasDoPaciente(env: Env, slug: unknown, limiar = LIMIAR): Promise<Temas> {
  const p = await painelDoPaciente(env, slug);
  const consultas = p.consultas.map((c) => ({ consulta: String(c.consulta), rotulo: String(c.rotulo), data: String(c.data) }));
  const resumo: Record<string, string[]> = {};
  for (const e of p.eventos) {
    const k = `${e.consulta}|${e.cluster}`;
    (resumo[k] ||= []).push(String(e.semantic_summary || e.literal_text || ""));
  }
  const clusters: TemaCluster[] = p.clusters.map((c) => ({
    id: `${c.consulta}|${c.cluster_id}`, consulta: String(c.consulta), cluster_id: String(c.cluster_id), numero: Number(c.numero),
    nome: String(c.nome || ""), tipo: String(c.tipo || ""), n_eventos: Number(c.n_eventos || 0), hitop: String(c.hitop || ""),
  }));
  const ligacoes: TemaLigacao[] = [];
  if (consultas.length > 1 && clusters.length) {
    const textos = clusters.map((c) => `${c.nome}. ${(resumo[c.id] || []).join(" ")}`.slice(0, 2000));
    const vet = await embeddings(env, textos);
    const idx = new Map(clusters.map((c, i) => [c.id, i]));
    for (let k = 0; k + 1 < consultas.length; k++) {
      const A = clusters.filter((c) => c.consulta === consultas[k].consulta);
      const B = clusters.filter((c) => c.consulta === consultas[k + 1].consulta);
      const S = A.map((a) => B.map((b) => cosseno(vet[idx.get(a.id)!], vet[idx.get(b.id)!])));
      A.forEach((a, i) => B.forEach((b, j) => {
        const s = S[i][j];
        const melhorDeA = S[i].every((x) => x <= s);
        const melhorDeB = S.every((linha) => linha[j] <= s);
        if (s >= limiar && (limiar < 0 || melhorDeA || melhorDeB)) ligacoes.push({ de: a.id, para: b.id, semelhanca: Math.round(s * 1000) / 1000 });
      }));
    }
  }
  return { modelo: MODELO_EMBEDDING, limiar, amplitude: AMPLITUDE, consultas, clusters, ligacoes };
}
