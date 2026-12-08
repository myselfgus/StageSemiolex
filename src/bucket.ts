/**
 * Acesso ao wai-bucket pelo RPC WaiRPC (service binding WAI). Lê os JSON; a única gravação é o PDF exportado pela /wls
 * (patients/<slug>/wls/), por guardarArquivo.
 * Estrutura real: patients/<slug>/<AAAA-MM-DD>_<n>/asl-vdlp-gem/ com <SIGLA>_<AAAA-MM-DD>_{ASL,VDLP,GEM}.json ou {asl,vdlp,gem}.json
 */

export type Tipo = "asl" | "vdlp" | "gem";
export const TIPOS: Tipo[] = ["asl", "vdlp", "gem"];
/** Os dois nomes em uso no bucket: <SIGLA>_<data>_ASL.json e asl.json (idem VDLP e GEM), sem diferenciar maiúsculas. */
const NOME_ARQ: Record<Tipo, RegExp> = { asl: /(^|[_-])asl\.json$/i, vdlp: /(^|[_-])vdlp\.json$/i, gem: /(^|[_-])gem\.json$/i };
const NOME_LAS = /(^|[_-])las\.json$/i;
const NOME_EDL = /(^|[_-])edl\.json$/i;
/** O nome do arquivo diz o tipo; *_LAS.json não é ASL. */
const ehDoTipo = (chave: string, t: Tipo) => {
  const nome = chave.split("/").pop() ?? "";
  if (t === "asl" && NOME_LAS.test(nome) && !/asl\.json$/i.test(nome)) return false;
  return NOME_ARQ[t].test(nome);
};

export interface Consulta {
  consulta: string;
  data: string | null;
  arquivos: Partial<Record<Tipo, string>>;
}

export interface DadosConsulta {
  slug: string;
  consulta: string;
  asl: unknown | null;
  vdlp: unknown | null;
  gem: unknown | null;
  chaves: Partial<Record<Tipo, string>>;
  /** SHA-256 (hex) dos bytes lidos de cada arquivo. */
  sha256: Partial<Record<Tipo, string>>;
}

/** Espelho dos métodos de WaiRPC usados aqui (script publicado do wai-bucket). */
interface Entrada { key: string; name?: string; kind?: string; size?: number }
interface Listagem { prefix: string; folders: Entrada[]; files: Entrada[]; cursor?: string | null; truncated?: boolean }
export interface WaiApi {
  health(): Promise<unknown>;
  list(prefix?: string, opcoes?: { cursor?: string; limit?: number; view?: string }): Promise<Listagem>;
  getBytes(key: string, maxBytes?: number): Promise<{ key: string; bytes: ArrayBuffer; contentType: string; truncated: boolean }>;
  put(key: string, body: ArrayBuffer, contentType?: string, custom?: Record<string, string>): Promise<unknown>;
}

export class EntradaInvalida extends Error {}
export class NaoEncontrado extends Error {}

const NOME = /^[a-z0-9][a-z0-9._-]*$/;
export function validarNome(campo: string, valor: unknown): string {
  if (typeof valor !== "string" || valor.length > 200 || !NOME.test(valor) || valor.includes("..")) {
    throw new EntradaInvalida(`${campo} inválido`);
  }
  return valor;
}

function wai(env: Env): WaiApi {
  return env.WAI as unknown as WaiApi;
}

/** Grava um arquivo no wai-bucket (usado só para o PDF exportado pela /wls). */
export async function guardarArquivo(env: Env, key: string, bytes: ArrayBuffer, contentType: string, custom: Record<string, string> = {}): Promise<void> {
  await wai(env).put(key, bytes, contentType, custom);
}

function nomeDaPasta(f: Entrada): string {
  return f.key.replace(/\/$/, "").split("/").pop() ?? "";
}

/** Percorre todas as páginas de list(prefix). */
async function listarTudo(env: Env, prefix: string): Promise<{ folders: Entrada[]; files: Entrada[] }> {
  const folders: Entrada[] = [];
  const files: Entrada[] = [];
  let cursor: string | undefined;
  for (;;) {
    const r = await wai(env).list(prefix, { limit: 500, ...(cursor ? { cursor } : {}) });
    folders.push(...(r.folders ?? []));
    files.push(...(r.files ?? []));
    if (!r.truncated || !r.cursor) break;
    cursor = r.cursor;
  }
  return { folders, files };
}

export async function listarPacientes(env: Env): Promise<{ slug: string }[]> {
  const { folders } = await listarTudo(env, "patients/");
  const slugs = new Set(folders.map(nomeDaPasta).filter((s) => s && !s.startsWith(".")));
  return [...slugs].sort((a, b) => a.localeCompare(b, "pt-BR")).map((slug) => ({ slug }));
}

export async function listarConsultas(env: Env, slugBruto: unknown): Promise<Consulta[]> {
  const slug = validarNome("paciente", slugBruto);
  const base = `patients/${slug}/`;
  const { folders } = await listarTudo(env, base);
  if (!folders.length) throw new NaoEncontrado(`paciente ${slug} sem pastas em ${base}`);
  const nomes = folders.map(nomeDaPasta).filter((n) => n && !n.startsWith(".")).sort().reverse();
  return Promise.all(
    nomes.map(async (consulta) => {
      const { files } = await listarTudo(env, `${base}${consulta}/asl-vdlp-gem/`);
      const arquivos: Partial<Record<Tipo, string>> = {};
      for (const t of TIPOS) {
        const f = files.find((x) => ehDoTipo(x.key, t));
        if (f) arquivos[t] = f.key;
      }
      const data = /^\d{4}-\d{2}-\d{2}/.exec(consulta)?.[0] ?? null;
      return { consulta, data, arquivos };
    }),
  );
}

export async function lerConsulta(env: Env, slugBruto: unknown, consultaBruta: unknown): Promise<DadosConsulta> {
  const slug = validarNome("paciente", slugBruto);
  const consulta = validarNome("consulta", consultaBruta);
  const { files } = await listarTudo(env, `patients/${slug}/${consulta}/asl-vdlp-gem/`);
  if (!files.length) throw new NaoEncontrado(`nenhum JSON em patients/${slug}/${consulta}/asl-vdlp-gem/`);
  const out: DadosConsulta = { slug, consulta, asl: null, vdlp: null, gem: null, chaves: {}, sha256: {} };
  await Promise.all(
    TIPOS.map(async (t) => {
      const f = files.find((x) => ehDoTipo(x.key, t));
      if (!f) return;
      const r = await wai(env).getBytes(f.key);
      if (r.truncated) throw new Error(`${f.key} maior que o limite de leitura do wai-bucket`);
      const texto = new TextDecoder("utf-8").decode(r.bytes);
      try {
        out[t] = JSON.parse(texto);
      } catch (e) {
        throw new Error(`${f.key} não é um JSON válido: ${(e as Error).message}`);
      }
      out.chaves[t] = f.key;
      out.sha256[t] = [...new Uint8Array(await crypto.subtle.digest("SHA-256", r.bytes))].map((b) => b.toString(16).padStart(2, "0")).join("");
    }),
  );
  return out;
}

/** As pastas de um prefixo (ex.: patients/<slug>/). */
export async function listarPastas(env: Env, prefix: string): Promise<string[]> {
  const { folders } = await listarTudo(env, prefix);
  return folders.map(nomeDaPasta).filter((n) => n && !n.startsWith("."));
}

/** Os arquivos de um prefixo (ex.: patients/<slug>/<consulta>/asl-vdlp-gem/). */
export async function listarArquivos(env: Env, prefix: string): Promise<string[]> {
  const { files } = await listarTudo(env, prefix);
  return files.map((f) => f.key);
}

/** O JSON de um arquivo do bucket. */
export async function lerJson(env: Env, key: string): Promise<unknown> {
  const r = await wai(env).getBytes(key);
  if (r.truncated) throw new Error(`${key} maior que o limite de leitura do wai-bucket`);
  return JSON.parse(new TextDecoder("utf-8").decode(r.bytes));
}

/** É um arquivo da LAS ou do EDL? */
export const ehLasOuEdl = (chave: string): boolean => {
  const nome = chave.split("/").pop() ?? "";
  return NOME_LAS.test(nome) || NOME_EDL.test(nome);
};

/**
 * Pacientes com pelo menos uma consulta com ASL, VDLP e GEM (ou LAS e EDL, ou ASL nova / EDLP em wls/), vistos entre os arquivos mais
 * recentes do bucket (uma chamada: list com view "recent"). O índice guardado no worker
 * (agente.ts, pacientesAnalisados) junta estes aos já vistos antes.
 */
export async function analisadosRecentes(env: Env): Promise<string[]> {
  const r = await wai(env).list("patients/", { view: "recent", limit: 500 });
  const tipos = new Map<string, Set<string>>();
  const slugs = new Set<string>();
  for (const f of r.files ?? []) {
    // Formato novo: patients/<slug>/<consulta>/wls/asl-nova.json ou edlp.json (ou outro *.json que comece com asl/edlp).
    const w = /^patients\/([^/]+)\/\d{4}-\d{2}-\d{2}[^/]*\/wls\/(asl|edlp)[^/]*\.json$/i.exec(f.key);
    if (w) { slugs.add(w[1]); continue; }
    const m = /^patients\/([^/]+)\/([^/]+)\/asl-vdlp-gem\/[^/]+$/.exec(f.key);
    if (!m) continue;
    const nome = f.key.split("/").pop() ?? "";
    const t = TIPOS.find((x) => ehDoTipo(f.key, x)) ?? (NOME_LAS.test(nome) ? "las" : NOME_EDL.test(nome) ? "edl" : null);
    if (!t) continue;
    const k = `${m[1]}|${m[2]}`;
    if (!tipos.has(k)) tipos.set(k, new Set());
    tipos.get(k)!.add(t);
  }
  for (const [k, s] of tipos) {
    if (TIPOS.every((t) => s.has(t)) || (s.has("las") && s.has("edl"))) slugs.add(k.split("|")[0]);
  }
  return [...slugs];
}
