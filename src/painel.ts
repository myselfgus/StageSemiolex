/**
 * HTML do painel para uso fora do navegador direto:
 * - painelHtml(dados): para outros workers exibirem (RPC), com os dados do paciente embutidos;
 * - painelMcpHtml(): MCP App (ui://wls/painel.html), com o d3 dentro do arquivo e a ponte MCP Apps.
 * A fonte é o mesmo public/index.html servido em wls.exemplo.dev (copiado por scripts/build.mjs).
 */
import PAINEL from "./generated/painel.html.txt";
import D3 from "./generated/d3.min.js.txt";
import CSS from "./settlerui.css";
import { SETTLER_EXTRA, SETTLER_JS_V, SETTLER_V, settlerScript } from "./settler";
import type { PainelPaciente } from "./dados";
import type { LasPaciente } from "./las";

export const ORIGEM = "https://wls.exemplo.dev";
const D3_TAG = '<script src="d3.min.js"></script>';
/** O SettlerUI entra embutido (não há domínio do wls para buscar /settlerui.css nem /settler-wls.js). As tags são as de
 *  public/index.html, montadas das mesmas versões, para a troca achar o trecho (o build confere). */
const SETTLER_TAGS = `<link rel="stylesheet" href="/settlerui.css?v=${SETTLER_V}">\n<link rel="stylesheet" href="/settler-extra.css?v=${SETTLER_V}">\n<script src="/settler-wls.js?v=${SETTLER_JS_V}" defer></script>`;

/** O que o painel recebe quando não busca os dados sozinho (RPC e MCP App). */
export interface DadosEmbutidos { painel: PainelPaciente; leitura: unknown; las?: LasPaciente | null; consulta?: string }

function jsonNoHtml(v: unknown): string {
  return JSON.stringify(v).split("<").join("\\u003c").split("\u2028").join("\\u2028").split("\u2029").join("\\u2029");
}

/** Troca o link do SettlerUI pelo CSS embutido e o script do mapa pelo script embutido. */
function comSettler(html: string): string {
  return trocar(html, SETTLER_TAGS, `<style>\n${CSS}\n${SETTLER_EXTRA}</style>\n${settlerScript()}`);
}

function trocar(html: string, alvo: string, novo: string): string {
  const i = html.indexOf(alvo);
  if (i < 0) throw new Error(`painel: trecho não encontrado: ${alvo}`);
  return html.slice(0, i) + novo + html.slice(i + alvo.length);
}

export function painelHtml(dados?: DadosEmbutidos): string {
  const base = `<script>window.WLS_BASE=${JSON.stringify(ORIGEM)};</script>`;
  const las = dados?.las ? `<script>window.WLS_LAS=${jsonNoHtml(dados.las)};</script>\n` : "";
  const emb = dados ? `<script id="wls-dados" type="application/json">${jsonNoHtml(dados)}</script>\n` : "";
  return comSettler(trocar(PAINEL, D3_TAG, `${base}\n${las}${emb}<script src="${ORIGEM}/d3.min.js"></script>`));
}

/** Ponte MCP Apps (JSON-RPC 2.0 por postMessage com o host). */
const PONTE = `<script>
window.WLS_MCP=true;
document.documentElement.classList.add('wls-mcp');
function wlsMcp(receber){
  var id=0, pend={};
  function enviar(m){ window.parent.postMessage(m,'*'); }
  function pedir(method,params){ var i=++id; enviar({jsonrpc:'2.0',id:i,method:method,params:params}); return new Promise(function(res,rej){ pend[i]={res:res,rej:rej}; }); }
  function dados(r){ if(!r) return null; if(r.structuredContent) return r.structuredContent; var t=(r.content||[]).find(function(c){return c.type==='text'}); try{ return t?JSON.parse(t.text):null; }catch(_){ return null; } }
  window.addEventListener('message',function(ev){
    var m=ev.data; if(!m||m.jsonrpc!=='2.0') return;
    if(m.id!=null && pend[m.id]){ var p=pend[m.id]; delete pend[m.id]; m.error?p.rej(m.error):p.res(m.result); return; }
    if(m.method==='ui/notifications/tool-result'){ var d=dados(m.params); if(d && d.painel) receber(d); }
    if(m.method==='ui/resource-teardown' && m.id!=null){ enviar({jsonrpc:'2.0',id:m.id,result:{}}); }
  });
  pedir('ui/initialize',{appInfo:{name:'wls-painel',version:'0.1.0'},appCapabilities:{},protocolVersion:'2026-01-26'})
    .then(function(){ enviar({jsonrpc:'2.0',method:'ui/notifications/initialized',params:{}}); })
    .catch(function(e){ console.error('ui/initialize',e); });
  var ultimo=0;
  new ResizeObserver(function(){ var h=Math.ceil(document.documentElement.scrollHeight); if(h!==ultimo){ ultimo=h; enviar({jsonrpc:'2.0',method:'ui/notifications/size-changed',params:{height:h}}); } }).observe(document.documentElement);
}
</script>`;

export function painelMcpHtml(): string {
  return comSettler(trocar(PAINEL, D3_TAG, `${PONTE}\n<script>${D3}</script>`));
}
