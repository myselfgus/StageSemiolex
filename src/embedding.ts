/**
 * Embeddings de texto pelo Gemini (gemini-embedding-2), no Google AI Studio pelo AI Gateway
 * `voither` — a mesma chave e o mesmo caminho da Leitura do caso. Um pedido por texto dentro
 * de batchEmbedContents: o gemini-embedding-2 devolve um vetor só quando recebe vários textos
 * no mesmo conteúdo.
 */
import { GATEWAY, PROVEDOR } from "./leitura";

export const MODELO_EMBEDDING = "gemini-embedding-2";
const DIMENSOES = 768;

export function cosseno(a: number[], b: number[]): number {
  let p = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) { p += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
  return na && nb ? p / Math.sqrt(na * nb) : 0;
}

export async function embeddings(env: Env, textos: string[]): Promise<number[][]> {
  const out: number[][] = [];
  for (let i = 0; i < textos.length; i += 40) {
    const lote = textos.slice(i, i + 40);
    const resp = await env.AI.gateway(GATEWAY).run({
      provider: PROVEDOR,
      endpoint: `v1beta/models/${MODELO_EMBEDDING}:batchEmbedContents`,
      headers: { "content-type": "application/json" },
      query: { requests: lote.map((t) => ({ model: `models/${MODELO_EMBEDDING}`, content: { parts: [{ text: t || " " }] }, outputDimensionality: DIMENSOES })) },
    });
    if (!resp.ok) throw new Error(`embedding ${MODELO_EMBEDDING} ${resp.status}: ${(await resp.text()).slice(0, 500)}`);
    const j = (await resp.json()) as { embeddings?: { values: number[] }[] };
    if (!Array.isArray(j.embeddings) || j.embeddings.length !== lote.length) throw new Error(`embedding ${MODELO_EMBEDDING}: resposta sem os vetores esperados`);
    out.push(...j.embeddings.map((e) => e.values));
  }
  return out;
}
