/**
 * Servidor MCP do wls em https://wls.exemplo.dev/mcp (Streamable HTTP, sem estado, sem auth).
 * Ferramentas de dados, Leitura do caso e MCP App do painel (ui://wls/painel.html).
 */
import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { lerConsulta, listarConsultas, listarPacientes } from "./bucket";
import { painelDoPaciente } from "./dados";
import { estadoLeitura, iniciarLeitura } from "./agente";
import { painelMcpHtml } from "./painel";
import { linkPainel } from "./rpc";
import { estadoMemoria, perguntarAoPaciente, recordarMemoria, sincronizarMemoria } from "./memoria";

const RO = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false } as const;
const UI = "ui://wls/painel.html";
const MIME_APP = "text/html;profile=mcp-app";
const NOME = z.string().min(1).max(200).regex(/^[a-z0-9][a-z0-9._-]*$/);

function out(value: unknown) {
  const structured = value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : { value };
  return { content: [{ type: "text" as const, text: JSON.stringify(value, null, 2) }], structuredContent: structured };
}

export function buildMcpServer(env: Env): McpServer {
  const server = new McpServer(
    { name: "wls", version: "0.1.0", title: "WLS — WorkerLinguisticSurface" },
    {
      instructions:
        "Painel ASL · VDLP · GEM sobre os JSON reais do wai-bucket (patients/<paciente>/<consulta>/asl-vdlp-gem/). " +
        "wls_pacientes e wls_consultas acham o paciente e as consultas; wls_consulta devolve os três JSON de uma consulta; " +
        "wls_paciente devolve as linhas do painel de todas as consultas; wls_leitura devolve a Leitura do caso (gemini-4-carbon) com a rastreabilidade; " +
        "wls_painel abre o painel na conversa.",
    },
  );

  server.registerTool("wls_pacientes",
    { title: "Pacientes", description: "Pastas de paciente em patients/ no wai-bucket. `filtro` filtra pelo slug.", inputSchema: z.object({ filtro: z.string().max(100).optional() }), annotations: RO },
    async ({ filtro }) => {
      const todos = await listarPacientes(env);
      const f = filtro?.trim().toLowerCase();
      const pacientes = f ? todos.filter((p) => p.slug.includes(f)) : todos;
      return out({ total: pacientes.length, pacientes: pacientes.map((p) => p.slug) });
    });

  server.registerTool("wls_perguntar",
    { title: "Perguntar sobre as análises do paciente", description: "Pergunta ao agente de linguagem do paciente. Responde com a memória do paciente e, quando preciso, com os arquivos ASL, VDLP, GEM e a Leitura do caso.", inputSchema: z.object({ slug: NOME, pergunta: z.string().min(3).max(4000), quem: z.string().max(80).optional() }), annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: false, openWorldHint: false } },
    async ({ slug, pergunta, quem }) => out(await perguntarAoPaciente(env, slug, pergunta, quem)));

  server.registerTool("wls_memoria",
    { title: "Memória do paciente", description: "Sem `assunto`: os arquivos já gravados na memória do paciente. Com `assunto`: o que a memória devolve sobre ele. `sincronizar: true` confere os arquivos e grava os novos.", inputSchema: z.object({ slug: NOME, assunto: z.string().max(900).optional(), sincronizar: z.boolean().optional() }), annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false } },
    async ({ slug, assunto, sincronizar }) => out(sincronizar ? await sincronizarMemoria(env, slug) : assunto ? await recordarMemoria(env, slug, assunto) : await estadoMemoria(env, slug)));

  server.registerTool("wls_consultas",
    { title: "Consultas do paciente", description: "Consultas de um paciente e quais arquivos ASL/VDLP/GEM cada uma tem.", inputSchema: z.object({ slug: NOME }), annotations: RO },
    async ({ slug }) => out({ slug, consultas: await listarConsultas(env, slug) }));

  server.registerTool("wls_consulta",
    { title: "JSON ASL, VDLP e GEM da consulta", description: "Os três JSON de uma consulta, lidos do wai-bucket, com o SHA-256 de cada arquivo.", inputSchema: z.object({ slug: NOME, consulta: NOME }), annotations: RO },
    async ({ slug, consulta }) => out(await lerConsulta(env, slug, consulta)));

  server.registerTool("wls_paciente",
    { title: "Linhas do painel do paciente", description: "Consultas, eventos, clusters, arestas, fluxos, caminhos e dimensões de todas as consultas completas do paciente.", inputSchema: z.object({ slug: NOME }), annotations: RO },
    async ({ slug }) => out(await painelDoPaciente(env, slug)));

  server.registerTool("wls_leitura",
    {
      title: "Leitura do caso",
      description: "Leitura do caso e Frameworks e hipóteses (RDoC, HiTOP, Big Five, PERMA, WHODAS 2.0, teoria de redes, hipóteses diagnósticas e prognóstico), escritos pelo gemini-4-carbon (Google AI Studio pelo AI Gateway, raciocínio high, sem limite de tokens) a partir dos JSON de todas as consultas, com a rastreabilidade da geração. `gerar: true` começa uma geração nova; sem isso, gera só quando ainda não existe ou os arquivos mudaram.",
      inputSchema: z.object({ slug: NOME, gerar: z.boolean().optional() }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    },
    async ({ slug, gerar }) => out(await iniciarLeitura(env, slug, gerar === true)));

  server.registerTool("wls_painel",
    {
      title: "Painel ASL · VDLP · GEM",
      description: "Abre o painel do paciente na conversa (MCP App). `consulta` escolhe a consulta mostrada; sem ela, a mais recente. Sem suporte a MCP App, devolve o link do painel.",
      inputSchema: z.object({ slug: NOME, consulta: NOME.optional() }),
      annotations: RO,
      _meta: { ui: { resourceUri: UI } },
    },
    async ({ slug, consulta }) => {
      const [painel, leitura] = await Promise.all([painelDoPaciente(env, slug), estadoLeitura(env, slug)]);
      const linhas = [
        `Painel: ${linkPainel(slug, consulta)}`,
        `Paciente: ${painel.nome} · ${painel.consultas.length} consulta(s) com ASL, VDLP e GEM: ${painel.consultas.map((c) => `${c.rotulo} (${c.data})`).join(", ")}`,
        `Leitura do caso: ${leitura.pronta ? `pronta (${leitura.pronta.modelo}, ${leitura.pronta.concluida_em})` : leitura.atual?.status === "gerando" ? "gerando" : "ainda não gerada"}`,
      ];
      return { content: [{ type: "text" as const, text: linhas.join("\n") }], structuredContent: { painel, leitura, consulta } as unknown as Record<string, unknown> };
    });

  server.registerResource("wls_painel", UI,
    { title: "Painel ASL · VDLP · GEM", description: "Painel do wls como MCP App.", mimeType: MIME_APP },
    async () => ({
      contents: [{
        uri: UI,
        mimeType: MIME_APP,
        text: painelMcpHtml(),
        _meta: { ui: { csp: { resourceDomains: ["https://fonts.googleapis.com", "https://fonts.gstatic.com"] }, prefersBorder: false } },
      }],
    }));

  return server;
}
