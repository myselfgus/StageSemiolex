/**
 * wls — WorkerLinguisticSurface.
 * Superfícies: painel (/), entrada por paciente (/wls), HTTP (/api/*, /health), RPC (WlsRPC), MCP (/mcp).
 * Dados: wai-bucket por WaiRPC (binding WAI), somente leitura.
 * Leitura do caso: LeituraAgent (um por paciente), gemini-4-carbon no Google AI Studio pelo AI Gateway voither.
 * Entrada: só o founder (sessão do UAE, conta Cloudflare), ver src/acesso.ts.
 */
import { createMcpHandler } from "agents/mcp/server";
import { EntradaInvalida, lerConsulta, listarConsultas, listarPacientes, NaoEncontrado } from "./bucket";
import { painelDoPaciente } from "./dados";
import { estadoLeitura, historicoLeitura, iniciarLeitura, pacientesAnalisados, progressoLeitura } from "./agente";
import { buildMcpServer } from "./mcp";
import { saude } from "./rpc";
import { exportar, exportarWls, type PedidoExportacaoWls } from "./exportar";
import { temasDoPaciente } from "./temas";
import { linguagemDoPaciente } from "./linguagem";
import { lerLas } from "./las";
import { lerAsl } from "./asl";
import { lerEdlp } from "./edlp";
import { resumoWls } from "./wls";
import { roteiroDoPaciente } from "./roteiro";
import { estadoMemoria, perguntarAoPaciente, recordarMemoria, resumoMemoria, sincronizarMemoria } from "./memoria";
import { saudeLatex } from "./latexContainer";
import { settlerCss, settlerExtraCss, settlerJs } from "./settler";
import { founder, paginaEntrar, PATH_ENTRAR, rotaAberta, semSessao } from "./acesso";
import { arquivoPrevia } from "./previa";

export { WlsRPC } from "./rpc";
export { LeituraAgent } from "./leitura";
export { LatexContainer } from "./latexContainer";
export { LinguagemAgent } from "./memoria";

const JSON_HEADERS = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" };

function json(v: unknown, status = 200): Response {
  return new Response(JSON.stringify(v), { status, headers: JSON_HEADERS });
}

function erro(e: unknown, path: string): Response {
  const mensagem = e instanceof Error ? e.message : String(e);
  if (e instanceof EntradaInvalida) return json({ error: mensagem }, 400);
  if (e instanceof NaoEncontrado) return json({ error: mensagem }, 404);
  console.error(JSON.stringify({ msg: "wls_falha", path, error: mensagem.slice(0, 500) }));
  return json({ error: mensagem }, 502);
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const p = url.pathname;
    const q = url.searchParams;
    try {
      // Imagem da prévia do link (WhatsApp etc.) e ícones da página, sem sessão: src/previa.ts.
      const previa = arquivoPrevia(p, request.method);
      if (previa) return previa;
      // Entrada: só o founder (src/acesso.ts). /entrar, /health e /mcp ficam abertos.
      if (p === PATH_ENTRAR && (request.method === "GET" || request.method === "HEAD")) return paginaEntrar(url, await founder(env, request));
      if (!rotaAberta(p) && !(await founder(env, request))) return semSessao(request, url);
      if (p === "/mcp" || p.startsWith("/mcp/")) {
        return createMcpHandler(() => buildMcpServer(env), { route: "/mcp" })(request, env, ctx);
      }
      // SettlerUI: o bundle do design system, as fontes/tipografia/superfície e o script do mapa de classes.
      if (p === "/settlerui.css" || p === `${PATH_ENTRAR}/settlerui.css`) return settlerCss();
      if (p === "/settler-extra.css") return settlerExtraCss();
      if (p === "/settler-wls.js") return settlerJs();
      if (p === "/api/exportar" && request.method === "POST") {
        const r = await exportar(env, await request.json());
        return new Response(r.corpo, { headers: { "content-type": r.tipo, "content-disposition": `attachment; filename="${r.nome}"`, "cache-control": "no-store" } });
      }
      if (p === "/api/exportar-wls" && request.method === "POST") {
        const r = await exportarWls(env, (await request.json().catch(() => { throw new EntradaInvalida("o corpo não é JSON"); })) as PedidoExportacaoWls);
        const h: Record<string, string> = { "content-type": r.tipo, "content-disposition": `attachment; filename="${r.nome}"`, "cache-control": "no-store" };
        if (r.salvoEm !== undefined) h["x-wls-salvo"] = r.salvoEm ?? "nao-gravado";
        return new Response(r.corpo, { headers: h });
      }
      if (p === "/api/memoria" && request.method === "POST") return json(await sincronizarMemoria(env, q.get("p")));
      if (p === "/api/perguntar" && request.method === "POST") { const b = (await request.json()) as { p?: unknown; pergunta?: unknown; quem?: unknown }; return json(await perguntarAoPaciente(env, b.p, b.pergunta, b.quem)); }
      if (p === "/api/latex/saude") return json(await saudeLatex(env));
      if (p === "/api/leitura" && request.method === "POST") return json(await iniciarLeitura(env, q.get("p"), q.get("forcar") === "1"));
      if (request.method === "GET" || request.method === "HEAD") {
        if (p === "/health") return json(await saude(env));
        if (p === "/api/pacientes") return json(q.get("analisados") === "1" ? await pacientesAnalisados(env) : await listarPacientes(env));
        const m = /^\/api\/pacientes\/([^/]+)\/consultas$/.exec(p);
        if (m) return json(await listarConsultas(env, decodeURIComponent(m[1])));
        if (p === "/api/consulta") return json(await lerConsulta(env, q.get("p"), q.get("c")));
        if (p === "/api/painel") { const painel = await painelDoPaciente(env, q.get("p")); ctx.waitUntil(pacientesAnalisados(env, [painel.slug]).catch(() => undefined)); ctx.waitUntil(sincronizarMemoria(env, painel.slug).catch(() => undefined)); return json(painel); }
        if (p === "/api/temas") return json(await temasDoPaciente(env, q.get("p"), q.get("todas") === "1" ? -1 : undefined));
        if (p === "/api/linguagem") return json(await linguagemDoPaciente(env, q.get("p")));
        if (p === "/api/las") return json(await lerLas(env, q.get("p")));
        if (p === "/api/asl") { const r = await lerAsl(env, q.get("p")); if (r.consultas.some((c) => c.asl)) ctx.waitUntil(pacientesAnalisados(env, [r.slug]).catch(() => undefined)); return json(r); }
        // Página da ASL nova: /asl (o endereço também aceita /ASL).
        if (p === "/ASL" || p === "/asl/" || p === "/ASL/") return env.ASSETS.fetch(new Request(new URL("/asl", url), request));
        if (p === "/api/edlp") { const r = await lerEdlp(env, q.get("p")); if (r.consultas.some((c) => c.edlp)) ctx.waitUntil(pacientesAnalisados(env, [r.slug]).catch(() => undefined)); return json(r); }
        // Página do EDLP: /edlp (o endereço também aceita /EDLP e /edl).
        if (p === "/EDLP" || p === "/edlp/" || p === "/EDLP/" || p === "/edl" || p === "/EDL") return env.ASSETS.fetch(new Request(new URL("/edlp", url), request));
        if (p === "/api/wls") { const r = await resumoWls(env, q.get("p")); if (r.consultas.some((c) => c.asl || c.edlp || c.painel)) ctx.waitUntil(pacientesAnalisados(env, [r.slug]).catch(() => undefined)); return json(r); }
        // Página de entrada por paciente: /wls (o endereço também aceita /wls/ e /WLS).
        if (p === "/WLS" || p === "/wls/" || p === "/WLS/") return env.ASSETS.fetch(new Request(new URL("/wls", url), request));
        if (p === "/api/roteiro") return json(await roteiroDoPaciente(env, q.get("p")));
        if (p === "/api/memoria") return json(q.get("assunto") ? await recordarMemoria(env, q.get("p"), q.get("assunto")) : q.get("resumo") === "1" ? await resumoMemoria(env, q.get("p")) : await estadoMemoria(env, q.get("p")));
        if (p === "/api/leitura") return json(await estadoLeitura(env, q.get("p"), q.get("conferir") === "1"));
        if (p === "/api/leitura/historico") return json(await historicoLeitura(env, q.get("p")));
        if (p === "/api/leitura/progresso") return json(await progressoLeitura(env, q.get("p"), Number(q.get("t")) || 0, Number(q.get("r")) || 0));
      }
      if (p.startsWith("/api/")) return json({ error: "rota não encontrada" }, 404);
      return env.ASSETS.fetch(request);
    } catch (e) {
      return erro(e, p);
    }
  },
  /** A cada 2 horas: grava na memória de cada paciente com análise o que for novo. */
  async scheduled(_ev: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil((async () => {
      const pacientes = await pacientesAnalisados(env);
      for (const p of pacientes) await sincronizarMemoria(env, p.slug).catch((e) => console.error(JSON.stringify({ msg: "wls_memoria_cron_falhou", slug: p.slug, error: String(e).slice(0, 300) })));
    })());
  },
} satisfies ExportedHandler<Env>;
