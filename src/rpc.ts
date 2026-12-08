/**
 * WlsRPC — superfície worker-to-worker.
 * Consumidor: { "binding": "WLS", "service": "wls", "entrypoint": "WlsRPC" }
 */
import { WorkerEntrypoint } from "cloudflare:workers";
import { lerConsulta, listarConsultas, listarPacientes, validarNome, type WaiApi } from "./bucket";
import { painelDoPaciente } from "./dados";
import { estadoLeitura, historicoLeitura, iniciarLeitura, progressoLeitura } from "./agente";
import { ORIGEM, painelHtml } from "./painel";
import { exportar } from "./exportar";
import { estadoMemoria, perguntarAoPaciente, recordarMemoria, resumoMemoria, sincronizarMemoria } from "./memoria";
import { grafoParaPaciente, linguagemParaPaciente } from "./paciente";
import { lerLas } from "./las";

export function linkPainel(slug: unknown, consulta?: unknown): string {
  const u = new URL(ORIGEM + "/");
  u.searchParams.set("p", validarNome("paciente", slug));
  if (consulta !== undefined && consulta !== null && consulta !== "") u.searchParams.set("c", validarNome("consulta", consulta));
  return u.toString();
}

export async function saude(env: Env) {
  const wai = await (env.WAI as unknown as WaiApi).health();
  return { ok: true, worker: "wls", wai };
}

export class WlsRPC extends WorkerEntrypoint<Env> {
  listarPacientes() {
    return listarPacientes(this.env);
  }
  listarConsultas(slug: string) {
    return listarConsultas(this.env, slug);
  }
  /** Os três JSON de uma consulta. */
  lerConsulta(slug: string, consulta: string) {
    return lerConsulta(this.env, slug, consulta);
  }
  /** As linhas do painel (consultas, eventos, clusters, arestas, fluxos, caminhos, dimensoes) de todas as consultas completas. */
  painelPaciente(slug: string) {
    return painelDoPaciente(this.env, slug);
  }
  /** Estado da Leitura do caso: a geração mais recente e a última pronta, com a rastreabilidade. */
  leitura(slug: string) {
    return estadoLeitura(this.env, slug);
  }
  /** Começa a geração da Leitura do caso (sem `forcar`, só se os arquivos mudaram). */
  gerarLeitura(slug: string, forcar = false) {
    return iniciarLeitura(this.env, slug, forcar);
  }
  /** O que a geração em andamento já escreveu (texto e resumo do raciocínio). */
  progressoLeitura(slug: string, desdeTexto = 0, desdePensamento = 0) {
    return progressoLeitura(this.env, slug, desdeTexto, desdePensamento);
  }
  historicoLeitura(slug: string) {
    return historicoLeitura(this.env, slug);
  }
  /** Pergunta ao agente de linguagem do paciente (para PatientAgent, ClienteAgent, DoctorAgent). `quem` identifica quem pergunta. */
  perguntar(slug: string, pergunta: string, quem?: string) {
    return perguntarAoPaciente(this.env, slug, pergunta, quem);
  }
  /** O que a memória do paciente (Agent Memory, namespace wls-patients, perfil = slug) devolve para um assunto. */
  recordar(slug: string, assunto: string) {
    return recordarMemoria(this.env, slug, assunto);
  }
  /** Arquivos já gravados na memória do paciente. */
  memoria(slug: string) {
    return estadoMemoria(this.env, slug);
  }
  resumoMemoria(slug: string) {
    return resumoMemoria(this.env, slug);
  }
  /** Confere os arquivos ASL, VDLP e GEM do paciente e grava na memória os novos ou alterados. Chamar depois de registrar uma análise. */
  sincronizarMemoria(slug: string) {
    return sincronizarMemoria(this.env, slug);
  }
  /** Leitura da linguagem (LAS) e Estudo Dimensional da Linguagem (EDL) de cada consulta do paciente. */
  las(slug: string) {
    return lerLas(this.env, slug);
  }
  /** Página do paciente (dr-clientes): roteiro do Grafo em movimento e, de cada consulta, só o que o desenho usa do GEM. */
  grafoParaPaciente(slug: string) {
    return grafoParaPaciente(this.env, slug);
  }
  /** Página do paciente (dr-clientes): a fala em cada consulta — síntese da ASL e, de cada domínio, gráficos e leitura do domínio. */
  linguagemParaPaciente(slug: string) {
    return linguagemParaPaciente(this.env, slug);
  }
  linkPainel(slug: string, consulta?: string) {
    return linkPainel(slug, consulta);
  }
  /** HTML do painel. Com `slug`, vem com os dados do paciente e a leitura pronta embutidos. */
  async painelHtml(slug?: string, consulta?: string) {
    if (slug === undefined) return painelHtml();
    const [painel, leitura, las] = await Promise.all([painelDoPaciente(this.env, slug), estadoLeitura(this.env, slug), lerLas(this.env, slug).catch(() => null)]);
    return painelHtml({ painel, leitura, las, consulta });
  }
  /** Documento do painel. `abas`: geral, eventos, clusters, fluxos, evolucao, leitura, frameworks. Devolve { nome, tipo, corpo }. */
  exportar(slug: string, abas: string[], consultas: string[], formato: "pdf" | "tex" = "pdf") {
    return exportar(this.env, { p: slug, abas, consultas, formato });
  }
  health() {
    return saude(this.env);
  }
}
