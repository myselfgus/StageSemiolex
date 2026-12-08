/**
 * Design system SettlerUI nas páginas do WLS, do mesmo jeito que no dr-doctor (src/settler.ts de lá):
 * o settlerui.css (cópia sem alteração do bundle do artifact "SettlerUI", sha256 00533fae1673…) servido em
 * /settlerui.css, depois as fontes + a tipografia + a superfície (servidas em /settler-extra.css para as páginas
 * estáticas e embutidas num <style> no HTML que vai por RPC/MCP), os atributos
 * data-surface/data-contrast/data-accent no <html> e um mapa seletor → classes fg-* aplicado por script com
 * MutationObserver, inclusive nos elementos que o painel cria depois.
 *
 * Ordem no <head>: estilo da página, depois o SettlerUI e as fontes/tipografia/superfície. Em conflito de mesma
 * especificidade vale o que vem depois (cor, borda, sombra, raio, altura, fonte); o que a página define e o
 * SettlerUI não define (layout) continua valendo.
 */
import CSS from "./settlerui.css";
import FONTES from "./fontes.css";
import TIPO from "./tipografia.css";
import SUPERFICIE from "./superficie.css";
import { TODOS_ICONES } from "./icones-wls";
import { MAPA } from "./settler-mapa";

/** Muda quando src/settlerui.css muda (8 primeiros caracteres do sha256 do arquivo). */
export const SETTLER_V = "00533fae";
/** Muda quando o corpo de settlerCorpo() muda (8 primeiros caracteres do sha256 do JavaScript servido em
 *  /settler-wls.js). É o ?v= que public/index.html e public/grafo.html usam: o arquivo é servido com cache
 *  immutable, então a URL precisa mudar junto com ele. Atualize ao mexer no mapa ou nos ícones. */
export const SETTLER_JS_V = "925079e7";
/** Atributos de tema do SettlerUI no <html>: acrílico, contraste padrão, acento grafite. */
export const SETTLER_HTML_ATTRS = 'data-surface="acrylic" data-contrast="default" data-accent="graphite"';
/** Fontes (src/fontes.css) + tipografia por função (src/tipografia.css) + superfície (src/superficie.css). */
export const SETTLER_EXTRA = `${FONTES}\n${TIPO}\n${SUPERFICIE}`;
/** O que as páginas põem no <head>, depois do estilo da página. */
export const SETTLER_LINK = `<link rel="stylesheet" href="/settlerui.css?v=${SETTLER_V}" />\n<link rel="stylesheet" href="/settler-extra.css?v=${SETTLER_V}" />`;

const CSS_HEADERS = { "Content-Type": "text/css; charset=utf-8", "Cache-Control": "public, max-age=31536000, immutable" };

/** O bundle do SettlerUI, servido em /settlerui.css. */
export function settlerCss(): Response {
  return new Response(CSS, { headers: CSS_HEADERS });
}

/** Fontes + tipografia + superfície, servidas em /settler-extra.css. */
export function settlerExtraCss(): Response {
  return new Response(SETTLER_EXTRA, { headers: CSS_HEADERS });
}

export type MapaSettler = [string, string][];

/**
 * O JavaScript (sem <script>) que aplica o mapa (classes fg-*), mantém o estado ativo em dia com aria-* e
 * preenche com o SVG dos ícones (Nucleo UI e Solar) os elementos marcados com data-icone="nome". É o que /settler-wls.js serve.
 * Também cuida da troca de ícones: aplica a escolha guardada no cookie "icones" (Nucleo UI, o padrão, ou Solar) em
 * <html data-icones>, põe o CSS que esconde o outro conjunto e o do botão de engrenagem (.bt-icones), e alterna no clique.
 */
export function settlerCorpo(mapa: MapaSettler = MAPA): string {
  return `(function(){
var H=document.documentElement;try{if(/(?:^|;\\s*)icones=solar(?:;|$)/.test(document.cookie))H.setAttribute("data-icones","solar")}catch(e){}
var ST=document.createElement("style");ST.textContent='html:not([data-icones="solar"]) .ic-so,html[data-icones="solar"] .ic-nu{display:none}.bt-icones:not(.b-aba){margin-left:auto;display:inline-flex;align-items:center;justify-content:center;flex:none;width:36px;height:36px;padding:0;border:0;border-radius:10px;background:none;color:inherit;cursor:pointer}.bt-icones:not(.b-aba):hover{background:rgba(17,17,27,.05)}.bt-icones:not(.b-aba) svg{width:18px;height:18px}';(document.head||H).appendChild(ST);
document.addEventListener("click",function(e){var b=e.target&&e.target.closest?e.target.closest(".bt-icones"):null;if(!b)return;e.preventDefault();var s=H.getAttribute("data-icones")==="solar"?"nucleo":"solar";if(s==="solar")H.setAttribute("data-icones","solar");else H.removeAttribute("data-icones");var p=location.hostname.split("."),d=p.length>1?";domain=."+p.slice(-2).join("."):"";document.cookie="icones="+s+";path=/;max-age=31536000;samesite=lax"+d;});
var M=${JSON.stringify(mapa).replace(/</g, "\\u003c")};
var I=${JSON.stringify(TODOS_ICONES).replace(/</g, "\\u003c")};
function ic(e){var n=e.getAttribute("data-icone");if(!n||e.getAttribute("data-icone-pronto"))return;var s=I[n];if(!s)return;e.innerHTML=s;e.setAttribute("data-icone-pronto","1");}
function ativo(e){var a=e.getAttribute("aria-expanded"),p=e.getAttribute("aria-pressed"),c=e.getAttribute("aria-current"),s=e.getAttribute("aria-selected");return a==="true"||p==="true"||c==="true"||c==="page"||s==="true"||e.classList.contains("atual")||e.classList.contains("sel");}
function estado(e){if(e.classList.contains("fg-nav-item")){var on=ativo(e);if(e.classList.contains("fg-nav-item--active")!==on)e.classList.toggle("fg-nav-item--active",on);}
var g=e.parentElement;if(g&&g.classList.contains("fg-toggle-group")){var s=e.getAttribute("aria-current")==="true"||e.getAttribute("aria-pressed")==="true";if(e.classList.contains("is-on")!==s)e.classList.toggle("is-on",s);}}
function um(e){ic(e);for(var i=0;i<M.length;i++)if(e.matches(M[i][0])){var c=M[i][1].split(" ");for(var n=0;n<c.length;n++)if(!e.classList.contains(c[n]))e.classList.add(c[n]);}estado(e);}
function por(r){um(r);var q=r.querySelectorAll("*");for(var i=0;i<q.length;i++)um(q[i]);}
new MutationObserver(function(ms){for(var i=0;i<ms.length;i++){var m=ms[i];if(m.type==="childList"){for(var j=0;j<m.addedNodes.length;j++)if(m.addedNodes[j].nodeType===1)por(m.addedNodes[j]);}else if(m.target.nodeType===1)um(m.target);}})
.observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:["aria-expanded","aria-pressed","aria-current","aria-selected","class"]});
por(document.documentElement);document.addEventListener("DOMContentLoaded",function(){por(document.documentElement);});
})();`;
}

/** O mesmo JavaScript embrulhado em <script>, para embutir no HTML que vai por RPC/MCP. */
export function settlerScript(mapa: MapaSettler = MAPA): string {
  return `<script>${settlerCorpo(mapa)}</script>`;
}

/** O JavaScript puro servido em /settler-wls.js (um arquivo .js não pode vir com <script>). */
export function settlerJs(): Response {
  return new Response(settlerCorpo(), {
    headers: { "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "public, max-age=31536000, immutable" },
  });
}
