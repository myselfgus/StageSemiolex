/**
 * ASL no formato novo (skill asl reescrita): um JSON por consulta em
 * patients/<slug>/<consulta>/wls/asl-nova.json (antes em asl/*.json). A página /asl lê daqui por GET /api/asl?p=.
 * O conteúdo dos JSON não é alterado; o worker só confere a forma e devolve em ordem de data.
 */
import { listarArquivos, listarPastas, NaoEncontrado, validarNome } from "./bucket";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type J = any;

export interface ConsultaAsl {
  consulta: string;
  data: string | null;
  chave: string | null;
  sha256: string | null;
  asl: J | null;
  /** Quando o arquivo existe mas não pôde ser lido ou não tem a forma da ASL nova. */
  erro?: string;
}
export interface AslPaciente { slug: string; consultas: ConsultaAsl[] }

/** A forma da ASL nova: consulta, coerencia_coesao e sintese. A antiga (asl-vdlp-gem) tem metadata e sintese_interpretativa. */
export function ehAslNova(o: J): boolean {
  return !!o && typeof o === "object" && typeof o.consulta === "object" && o.consulta !== null && "coerencia_coesao" in o && "sintese" in o;
}

interface Wai { getBytes(key: string, maxBytes?: number): Promise<{ bytes: ArrayBuffer; truncated: boolean }> }

const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");

/**
 * O arquivo da consulta: primeiro em <consulta>/wls/ (asl-nova.json; senão o último, em ordem de nome, dos *.json
 * cujo nome começa com "asl"), depois no caminho antigo <consulta>/asl/*.json (o último em ordem de nome).
 */
export async function arquivoAsl(env: Env, slug: string, consulta: string): Promise<string | null> {
  const base = `patients/${slug}/${consulta}/`;
  const nome = (k: string) => k.split("/").pop() ?? "";
  const wls = (await listarArquivos(env, `${base}wls/`)).filter((k) => /\.json$/i.test(k) && /^asl/i.test(nome(k))).sort();
  const exato = wls.find((k) => nome(k).toLowerCase() === "asl-nova.json");
  if (exato) return exato;
  if (wls.length) return wls[wls.length - 1];
  const antigas = (await listarArquivos(env, `${base}asl/`)).filter((k) => /\.json$/i.test(k)).sort();
  return antigas.length ? antigas[antigas.length - 1] : null;
}

async function lerUma(env: Env, slug: string, consulta: string): Promise<ConsultaAsl | null> {
  const chave = await arquivoAsl(env, slug, consulta);
  if (!chave) return null;
  const data = /^\d{4}-\d{2}-\d{2}/.exec(consulta)?.[0] ?? null;
  try {
    const r = await (env.WAI as unknown as Wai).getBytes(chave);
    if (r.truncated) return { consulta, data, chave, sha256: null, asl: null, erro: "arquivo maior que o limite de leitura do wai-bucket" };
    const asl = JSON.parse(new TextDecoder("utf-8").decode(r.bytes));
    const sha256 = hex(await crypto.subtle.digest("SHA-256", r.bytes));
    if (!ehAslNova(asl)) return { consulta, data, chave, sha256, asl: null, erro: "o arquivo não tem a forma da ASL nova (consulta, coerencia_coesao, sintese)" };
    return { consulta, data: asl.consulta?.data ?? data, chave, sha256, asl };
  } catch (e) {
    return { consulta, data, chave, sha256: null, asl: null, erro: `não é um JSON válido: ${(e as Error).message}` };
  }
}

export async function lerAsl(env: Env, slugBruto: unknown): Promise<AslPaciente> {
  const slug = validarNome("paciente", slugBruto);
  const pastas = (await listarPastas(env, `patients/${slug}/`)).filter((n) => /^\d{4}-\d{2}-\d{2}/.test(n)).sort();
  if (!pastas.length) throw new NaoEncontrado(`paciente ${slug} sem consultas em patients/${slug}/`);
  const lidas = await Promise.all(pastas.map((c) => lerUma(env, slug, c)));
  return { slug, consultas: lidas.filter((c): c is ConsultaAsl => c !== null) };
}
