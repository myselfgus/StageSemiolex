/**
 * A Leitura da linguagem (LAS) e o Estudo Dimensional da Linguagem (EDL) de um paciente, lidos do
 * wai-bucket: patients/<slug>/<consulta>/asl-vdlp-gem/*_LAS.json e *_EDL.json.
 *
 * O par é encontrado como em ferramentas/juntar-consultas.py: a consulta é metadata.consulta da LAS e o
 * EDL é o arquivo cujo metadata.las_de_origem contém esse valor. O conteúdo dos JSON não é alterado.
 */
import { lerJson, listarArquivos, listarPastas, validarNome } from "./bucket";

export interface ConsultaLas {
  consulta: string;
  arquivo_las: string;
  arquivo_edl: string;
  las: unknown;
  edl?: unknown;
}

export interface LasPaciente {
  paciente: string;
  consultas: ConsultaLas[];
  /** a leitura longitudinal mais recente (skill longitudinal do plugin las), na pasta da última consulta que ela leu */
  longitudinal?: { consulta: string; arquivo: string; dados: unknown };
}

const NOME_LAS = /(^|[_-])las\.json$/i;
const NOME_EDL = /(^|[_-])edl\.json$/i;
const NOME_LONGO = /(^|[_-])longitudinal\.json$/i;

type Json = Record<string, unknown>;

/** A LAS passou a chamar leitura_clinica de analise_da_linguagem (28/11/2026). Os arquivos antigos são lidos com o nome novo. */
const NOVOS: Record<string, string> = { leitura_clinica: "analise_da_linguagem", leitura_clinica_integrada: "analise_da_linguagem_integrada" };
function nomesNovos(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(nomesNovos);
  if (!v || typeof v !== "object") return v;
  const out: Json = {};
  for (const [k, x] of Object.entries(v as Json)) { const n = NOVOS[k] ?? k; if (!(n in out)) out[n] = nomesNovos(x); }
  return out;
}
const meta = (d: unknown): Json => ((d as Json)?.metadata as Json) ?? {};

/** Lê todas as LAS e EDL do paciente, pareando cada EDL com a sua LAS. */
export async function lerLas(env: Env, slugBruto: unknown): Promise<LasPaciente> {
  const slug = validarNome("paciente", slugBruto);
  const pastas = await listarPastas(env, `patients/${slug}/`);

  const las = new Map<string, { nome: string; dados: unknown }>();
  const edl: { nome: string; dados: unknown }[] = [];
  const longos: { consulta: string; nome: string; chave: string }[] = [];
  for (const consulta of pastas) {
    const arquivos = await listarArquivos(env, `patients/${slug}/${consulta}/asl-vdlp-gem/`);
    for (const chave of arquivos) {
      const nome = chave.split("/").pop() ?? "";
      if (NOME_LAS.test(nome)) {
        const dados = nomesNovos(await lerJson(env, chave));
        las.set(String(meta(dados).consulta ?? consulta), { nome, dados });
      } else if (NOME_EDL.test(nome)) {
        edl.push({ nome, dados: await lerJson(env, chave) });
      } else if (NOME_LONGO.test(nome)) {
        longos.push({ consulta, nome, chave });
      }
    }
  }

  const consultas: ConsultaLas[] = [...las.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([consulta, l]) => {
      const par = edl.find((e) => String(meta(e.dados).las_de_origem ?? "").includes(consulta));
      return { consulta, arquivo_las: l.nome, arquivo_edl: par ? par.nome : "", las: l.dados, ...(par ? { edl: par.dados } : {}) };
    });

  const primeiro = consultas[0]?.las;
  longos.sort((a, b) => a.consulta.localeCompare(b.consulta) || a.nome.localeCompare(b.nome));
  const ul = longos[longos.length - 1];
  const longitudinal = ul ? { consulta: ul.consulta, arquivo: ul.nome, dados: await lerJson(env, ul.chave) } : undefined;
  return { paciente: String(meta(primeiro).falante_id ?? ""), consultas, ...(longitudinal ? { longitudinal } : {}) };
}
