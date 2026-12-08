/** Acesso ao LeituraAgent do paciente (um Durable Object por slug). */
import { getAgentByName } from "agents";
import { analisadosRecentes, validarNome } from "./bucket";
import { nomeDoSlug } from "./dados";
import type { Conferencia, LeituraAgent, ProgressoLeitura, Registro } from "./leitura";

import type { Molde, RegistroComplemento } from "./quadros";

export interface EstadoLeitura { atual: Registro | null; pronta: Registro | null; complemento?: RegistroComplemento | null; moldes?: Molde[]; conferencia?: Conferencia }

async function agente(env: Env, slug: unknown) {
  const s = validarNome("paciente", slug);
  return { s, a: await getAgentByName<Env, LeituraAgent>(env.LEITURA as never, s) };
}

/** O estado da leitura; com `conferir`, também se os arquivos de agora são os da última leitura pronta (lê todos os JSON). */
export async function estadoLeitura(env: Env, slug: unknown, conferir = false): Promise<EstadoLeitura> {
  const { s, a } = await agente(env, slug);
  if (!conferir) return a.estado();
  const [estado, conferencia] = await Promise.all([a.estado(), a.conferir(s)]);
  return { ...(estado as EstadoLeitura), conferencia: conferencia as Conferencia };
}

/** Começa a geração se preciso (sem `forcar`, só quando os arquivos mudaram) e devolve o estado. */
export async function iniciarLeitura(env: Env, slug: unknown, forcar = false): Promise<EstadoLeitura> {
  const { s, a } = await agente(env, slug);
  await a.iniciar(s, forcar);
  return a.estado();
}

export async function historicoLeitura(env: Env, slug: unknown): Promise<Registro[]> {
  const { a } = await agente(env, slug);
  return a.historico();
}

/** O que a geração em andamento já escreveu (texto e resumo do raciocínio), a partir das posições pedidas. */
export async function progressoLeitura(env: Env, slug: unknown, desdeTexto = 0, desdePensamento = 0): Promise<ProgressoLeitura> {
  const { a } = await agente(env, slug);
  return a.progresso(desdeTexto, desdePensamento);
}

/** Pacientes com ASL, VDLP e GEM (ou ASL nova / EDLP em wls/): os vistos agora entre os arquivos recentes do bucket mais os já registrados antes. */
export async function pacientesAnalisados(env: Env, tambem: string[] = []): Promise<{ slug: string; nome: string }[]> {
  const a = await getAgentByName<Env, LeituraAgent>(env.LEITURA as never, "indice-de-pacientes");
  const recentes = await analisadosRecentes(env).catch((e) => { console.error(JSON.stringify({ msg: "wls_recentes_falhou", error: String(e).slice(0, 300) })); return [] as string[]; });
  const todos = await a.indice([...new Set([...recentes, ...tambem])]);
  return todos.map((slug) => ({ slug, nome: nomeDoSlug(slug) })).sort((x, y) => x.nome.localeCompare(y.nome, "pt-BR"));
}
