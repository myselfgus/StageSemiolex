/**
 * A página de entrada /wls (hub por paciente) lê daqui por GET /api/wls?p=: as consultas do paciente (as subpastas
 * AAAA-MM-DD_* de patients/<slug>/) e o que cada uma tem — ASL nova, EDLP e ASL·VDLP·GEM antigo. Só lista os
 * arquivos; não lê o conteúdo.
 */
import { listarArquivos, listarPastas, NaoEncontrado, TIPOS, validarNome, type Tipo } from "./bucket";
import { arquivoAsl } from "./asl";
import { arquivoEdlp } from "./edlp";
import { nomeDoSlug } from "./dados";

export interface ConsultaWls {
  consulta: string;
  data: string | null;
  /** Chave do JSON da ASL nova (wls/asl-nova.json ou asl/*.json), se houver. */
  asl: string | null;
  /** Chave do JSON do EDLP (wls/edlp.json ou edlp/*.json), se houver. */
  edlp: string | null;
  /** Os tipos do formato antigo presentes em asl-vdlp-gem/. */
  antigo: Tipo[];
  /** A consulta tem ASL, VDLP e GEM antigos (o painel / e o grafo só usam essas). */
  painel: boolean;
}
export interface WlsPaciente { slug: string; nome: string; consultas: ConsultaWls[] }

const NOME_ARQ: Record<Tipo, RegExp> = { asl: /(^|[_-])asl\.json$/i, vdlp: /(^|[_-])vdlp\.json$/i, gem: /(^|[_-])gem\.json$/i };

export async function resumoWls(env: Env, slugBruto: unknown): Promise<WlsPaciente> {
  const slug = validarNome("paciente", slugBruto);
  const pastas = (await listarPastas(env, `patients/${slug}/`)).filter((n) => /^\d{4}-\d{2}-\d{2}/.test(n)).sort();
  if (!pastas.length) throw new NaoEncontrado(`paciente ${slug} sem consultas em patients/${slug}/`);
  const consultas = await Promise.all(pastas.map(async (consulta): Promise<ConsultaWls> => {
    const [asl, edlp, velhos] = await Promise.all([
      arquivoAsl(env, slug, consulta),
      arquivoEdlp(env, slug, consulta),
      listarArquivos(env, `patients/${slug}/${consulta}/asl-vdlp-gem/`),
    ]);
    const nomes = velhos.map((k) => k.split("/").pop() ?? "");
    const antigo = TIPOS.filter((t) => nomes.some((n) => NOME_ARQ[t].test(n)));
    return { consulta, data: /^\d{4}-\d{2}-\d{2}/.exec(consulta)?.[0] ?? null, asl, edlp, antigo, painel: antigo.length === TIPOS.length };
  }));
  return { slug, nome: nomeDoSlug(slug), consultas };
}
