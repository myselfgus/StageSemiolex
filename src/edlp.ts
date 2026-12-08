/**
 * EDLP (Estudo Dimensional da Linguagem e Pensamento): um JSON por consulta em
 * patients/<slug>/<consulta>/wls/edlp.json (antes em edlp/*.json), no formato do arquivo final da skill edlp (references/schema.md).
 * A página /edlp lê daqui por GET /api/edlp?p=. O conteúdo dos JSON não é alterado; o worker só confere a forma.
 */
import { listarArquivos, listarPastas, NaoEncontrado, validarNome } from "./bucket";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type J = any;

export interface ConsultaEdlp {
  consulta: string;
  data: string | null;
  chave: string | null;
  sha256: string | null;
  edlp: J | null;
  /** Quando o arquivo existe mas não pôde ser lido ou não tem a forma do arquivo final. */
  erro?: string;
}
export interface EdlpPaciente { slug: string; consultas: ConsultaEdlp[] }

/** A forma do arquivo final: calculado, da_asl e pontuado. */
export function ehEdlp(o: J): boolean {
  return !!o && typeof o === "object" && typeof o.calculado === "object" && o.calculado !== null && typeof o.da_asl === "object" && typeof o.pontuado === "object";
}

interface Wai { getBytes(key: string, maxBytes?: number): Promise<{ bytes: ArrayBuffer; truncated: boolean }> }

const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");

/**
 * O arquivo da consulta: primeiro em <consulta>/wls/ (edlp.json; senão o último, em ordem de nome, dos *.json
 * cujo nome começa com "edlp"), depois no caminho antigo <consulta>/edlp/*.json (o último em ordem de nome).
 */
export async function arquivoEdlp(env: Env, slug: string, consulta: string): Promise<string | null> {
  const base = `patients/${slug}/${consulta}/`;
  const nome = (k: string) => k.split("/").pop() ?? "";
  const wls = (await listarArquivos(env, `${base}wls/`)).filter((k) => /\.json$/i.test(k) && /^edlp/i.test(nome(k))).sort();
  const exato = wls.find((k) => nome(k).toLowerCase() === "edlp.json");
  if (exato) return exato;
  if (wls.length) return wls[wls.length - 1];
  const antigas = (await listarArquivos(env, `${base}edlp/`)).filter((k) => /\.json$/i.test(k)).sort();
  return antigas.length ? antigas[antigas.length - 1] : null;
}

async function lerUma(env: Env, slug: string, consulta: string): Promise<ConsultaEdlp | null> {
  const chave = await arquivoEdlp(env, slug, consulta);
  if (!chave) return null;
  const data = /^\d{4}-\d{2}-\d{2}/.exec(consulta)?.[0] ?? null;
  try {
    const r = await (env.WAI as unknown as Wai).getBytes(chave);
    if (r.truncated) return { consulta, data, chave, sha256: null, edlp: null, erro: "arquivo maior que o limite de leitura do wai-bucket" };
    const edlp = JSON.parse(new TextDecoder("utf-8").decode(r.bytes));
    const sha256 = hex(await crypto.subtle.digest("SHA-256", r.bytes));
    if (!ehEdlp(edlp)) return { consulta, data, chave, sha256, edlp: null, erro: "o arquivo não tem a forma do arquivo final do EDLP (calculado, da_asl, pontuado)" };
    return { consulta, data: edlp.consulta?.data ?? data, chave, sha256, edlp };
  } catch (e) {
    return { consulta, data, chave, sha256: null, edlp: null, erro: `não é um JSON válido: ${(e as Error).message}` };
  }
}

export async function lerEdlp(env: Env, slugBruto: unknown): Promise<EdlpPaciente> {
  const slug = validarNome("paciente", slugBruto);
  const pastas = (await listarPastas(env, `patients/${slug}/`)).filter((n) => /^\d{4}-\d{2}-\d{2}/.test(n)).sort();
  if (!pastas.length) throw new NaoEncontrado(`paciente ${slug} sem consultas em patients/${slug}/`);
  const lidas = await Promise.all(pastas.map((c) => lerUma(env, slug, c)));
  return { slug, consultas: lidas.filter((c): c is ConsultaEdlp => c !== null) };
}
