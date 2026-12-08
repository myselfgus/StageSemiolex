/**
 * Entrada do Semiolex (wls.exemplo.dev): só o founder entra.
 *
 * A sessão é a do UAE: cookie "uae_founder" com Domain=exemplo.dev, aberto pela entrada do founder em exemplo.dev
 * (app do Access "exemplo.dev", login com a conta Cloudflare; a política do app e FOUNDER_EMAILS só deixam 1@exemplo.org).
 * O WLS não guarda sessão própria: a cada pedido pergunta ao UAE pelo RPC sessaoFounder.
 *
 * Ficam abertos: /entrar (esta página) e o /entrar/settlerui.css dela, /health e /mcp (o servidor MCP usado pelos agentes). As fontes do PDF são lidas
 * pelo próprio worker em env.ASSETS e não passam por aqui; o WlsRPC (dr-doctor, dr-clientes) também não.
 */
import ENTRAR from "./entrar.html.txt";

export const PATH_ENTRAR = "/entrar";
const FOUNDER = "https://exemplo.dev";
const HOST = "wls.exemplo.dev";

interface SessaoFounder { email: string }
interface UaeRpc { sessaoFounder(cabecalhoCookie: string | null): Promise<SessaoFounder | null> }

export function rotaAberta(p: string): boolean {
  return p === PATH_ENTRAR || p === `${PATH_ENTRAR}/settlerui.css` || p === "/health" || p === "/mcp" || p.startsWith("/mcp/");
}

export async function founder(env: Env, request: Request): Promise<SessaoFounder | null> {
  try {
    const uae = (env as unknown as { UAE: UaeRpc }).UAE;
    return (await uae.sessaoFounder(request.headers.get("Cookie"))) ?? null;
  } catch (e) {
    console.error(JSON.stringify({ msg: "wls_uae_falhou", error: String(e).slice(0, 300) }));
    return null;
  }
}

/** Só endereços deste painel; qualquer outro volta para o início. */
function voltarSeguro(v: string | null): string {
  if (!v) return `https://${HOST}/`;
  try {
    const u = new URL(v, `https://${HOST}`);
    if (u.protocol !== "https:" || u.hostname !== HOST || u.pathname === PATH_ENTRAR) return `https://${HOST}/`;
    return u.toString();
  } catch {
    return `https://${HOST}/`;
  }
}

/** Sem sessão: a página vai para a entrada; a API e os envios recebem 401. */
export function semSessao(request: Request, url: URL): Response {
  if (url.pathname.startsWith("/api/") || (request.method !== "GET" && request.method !== "HEAD")) {
    return new Response(JSON.stringify({ error: "Entre pelo Semiolex (wls.exemplo.dev) com a sua conta Cloudflare." }), {
      status: 401,
      headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
    });
  }
  const destino = `${PATH_ENTRAR}?voltar=${encodeURIComponent(url.pathname + url.search)}`;
  return new Response(null, { status: 303, headers: { Location: destino, "Cache-Control": "no-store" } });
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

/**
 * Página de entrada: cópia da entrada do médico (doctor.exemplo.com/entrar, paginaMedico do UAE), tirada da página
 * no ar em 02/12/2026 e guardada em src/entrar.html.txt. Mudam só o topo (o signo e "Semiolex" no lugar do bastão e do
 * nome do médico), a cor (ametista, data-accent="ametista", no lugar do esmeralda), o título e o ícone da aba e o formulário,
 * que vai para a entrada do founder no UAE com o endereço de volta. O settlerui.css que ela carrega é o mesmo do UAE,
 * servido aqui em /entrar/settlerui.css. Com sessão, vai direto para onde a pessoa queria ir.
 */
export function paginaEntrar(url: URL, sessao: SessaoFounder | null): Response {
  const voltar = voltarSeguro(url.searchParams.get("voltar"));
  if (sessao) return new Response(null, { status: 303, headers: { Location: voltar, "Cache-Control": "no-store" } });
  const html = ENTRAR.replace("%%ACAO%%", `${FOUNDER}/entrar/access`).replace("%%VOLTAR%%", () => esc(voltar));
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", "referrer-policy": "strict-origin-when-cross-origin", "x-frame-options": "DENY" } });
}
