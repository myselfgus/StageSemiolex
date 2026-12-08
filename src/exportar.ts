/** Exportação do painel em LaTeX/PDF: monta o .tex e compila no LatexContainer, com os arquivos das fontes da página. */
import { EntradaInvalida, guardarArquivo, validarNome } from "./bucket";
import { montarPainel, painelDoPaciente, type PainelPaciente } from "./dados";
import { estadoLeitura } from "./agente";
import { ABAS, FONTES_PDF, montarLatex, nomeArquivo, type Aba } from "./latex";
import { compilarPdf } from "./latexContainer";
import { temasDoPaciente } from "./temas";
import { roteiroDoPaciente } from "./roteiro";
import { lerLas } from "./las";
import { lerAsl } from "./asl";
import { lerEdlp } from "./edlp";
import { nomeDoSlug } from "./dados";
import { CONTEUDOS_WLS, FONTES_PDF_WLS, GRUPOS_WLS, ITENS_WLS, montarLatexWls, nomeArquivoWls, type ConteudoWls, type GrupoWls, type ItemWls } from "./latexWls";

export interface PedidoExportacao { p: unknown; abas: unknown; consultas: unknown; formato?: unknown }

const DO_PAINEL = ["geral", "grafo", "eventos", "clusters", "fluxos", "evolucao"];

async function fontes(env: Env, lista: string[] = FONTES_PDF): Promise<Record<string, ArrayBuffer>> {
  const out: Record<string, ArrayBuffer> = {};
  await Promise.all(lista.map(async (nome) => {
    const r = await env.ASSETS.fetch(new Request(`https://wls.exemplo.dev/fontes-pdf/${nome}`));
    if (!r.ok) throw new Error(`fonte ${nome}: ${r.status}`);
    out[nome] = await r.arrayBuffer();
  }));
  return out;
}

export async function exportar(env: Env, pedido: PedidoExportacao): Promise<{ nome: string; tipo: string; corpo: ArrayBuffer | string }> {
  const slug = validarNome("paciente", pedido.p);
  if (!Array.isArray(pedido.abas) || !pedido.abas.length) throw new EntradaInvalida("escolha ao menos uma aba");
  const abas = pedido.abas.filter((a): a is Aba => (ABAS as readonly string[]).includes(String(a)));
  if (!abas.length) throw new EntradaInvalida("abas inválidas");
  const consultas = Array.isArray(pedido.consultas) ? pedido.consultas.map((c) => validarNome("consulta", c)) : [];
  const usaPainel = abas.some((a) => DO_PAINEL.includes(a));
  const usaLas = abas.includes("las") || abas.includes("edl");
  const usaLongo = abas.includes("las_longo") || abas.includes("edl_longo");
  if ((usaPainel || usaLas) && !consultas.length) throw new EntradaInvalida("escolha ao menos uma consulta");

  const [painelLido, leitura, las] = await Promise.all([
    painelDoPaciente(env, slug).catch((e) => { if (usaPainel) throw e; return null; }),
    estadoLeitura(env, slug),
    usaLas || usaLongo || abas.includes("geral") ? lerLas(env, slug).catch(() => null) : Promise.resolve(null),
  ]);
  // Paciente só com LAS/EDL: painel vazio (só o nome), as abas do painel não entram.
  const painel: PainelPaciente = painelLido ?? montarPainel(slug, []);

  const doPainel = new Set(painel.consultas.map((c) => String(c.consulta)));
  const daLas = new Set((las?.consultas ?? []).map((c) => c.consulta));
  for (const c of consultas) if (!doPainel.has(c) && !daLas.has(c)) throw new EntradaInvalida(`consulta ${c} não encontrada`);
  if (usaPainel && !consultas.some((c) => doPainel.has(c))) throw new EntradaInvalida("nenhuma das consultas escolhidas tem ASL, VDLP e GEM");
  if (abas.includes("las") && !(las?.consultas ?? []).some((c) => c.las && consultas.includes(c.consulta))) throw new EntradaInvalida("nenhuma das consultas escolhidas tem a Leitura da linguagem");
  if (abas.includes("edl") && !(las?.consultas ?? []).some((c) => c.edl && consultas.includes(c.consulta))) throw new EntradaInvalida("nenhuma das consultas escolhidas tem o Estudo Dimensional da Linguagem");
  if (usaLongo && !las?.longitudinal) throw new EntradaInvalida("a leitura longitudinal da linguagem ainda não foi feita");
  if (usaLongo && (las?.consultas ?? []).filter((c) => c.las).length < 2) throw new EntradaInvalida("a leitura longitudinal precisa de ao menos duas consultas com a Leitura da linguagem");
  if ((abas.includes("leitura") || abas.includes("frameworks")) && !leitura.pronta) throw new EntradaInvalida("a Leitura do caso ainda não está pronta");
  if (abas.includes("frameworks") && !(leitura.pronta?.leitura as { frameworks?: unknown } | null)?.frameworks) throw new EntradaInvalida("Frameworks e hipóteses ainda não foram gerados");

  const agora = new Date();
  const roteiro = abas.includes("grafo") ? await roteiroDoPaciente(env, slug) : null;
  const temas = abas.includes("leitura") || abas.includes("grafo") ? await temasDoPaciente(env, slug).catch(() => null) : null;
  const tex = montarLatex(painel, leitura.pronta, { abas, consultas, temas, roteiro, complemento: leitura.complemento?.status === "pronta" ? leitura.complemento.conteudo : null, moldes: leitura.moldes, las }, agora);
  if (pedido.formato === "tex") return { nome: nomeArquivo(painel, agora, "tex"), tipo: "application/x-tex; charset=utf-8", corpo: tex };
  return { nome: nomeArquivo(painel, agora, "pdf"), tipo: "application/pdf", corpo: await compilarPdf(env, tex, await fontes(env)) };
}

/* ---------------- PDF da /wls (src/latexWls.ts) ---------------- */

export interface PedidoExportacaoWls { p: unknown; itens: unknown; consultas: unknown; conteudo?: unknown; formato?: unknown }

/**
 * Exportação da página /wls: Leitura do caso, Frameworks e hipóteses e, nas consultas escolhidas, a ASL nova, o EDLP e a
 * série ao longo delas. `conteudo` diz, por grupo, o que entra (textos, gráficos, trechos da fala, o que é cada medida);
 * sem ele, entra tudo. Mesma compilação do painel (LatexContainer), com as fontes das páginas /asl e /edlp.
 */
export async function exportarWls(env: Env, pedido: PedidoExportacaoWls): Promise<{ nome: string; tipo: string; corpo: ArrayBuffer | string; salvoEm?: string | null }> {
  if (!pedido || typeof pedido !== "object") throw new EntradaInvalida("corpo inválido");
  const slug = validarNome("paciente", pedido.p);
  if (!Array.isArray(pedido.itens) || !pedido.itens.length) throw new EntradaInvalida("escolha ao menos um item");
  const itens = pedido.itens.filter((i): i is ItemWls => (ITENS_WLS as readonly string[]).includes(String(i)));
  if (itens.length !== pedido.itens.length) throw new EntradaInvalida("itens inválidos");
  if (pedido.formato !== undefined && pedido.formato !== "pdf" && pedido.formato !== "tex") throw new EntradaInvalida("formato inválido: pdf ou tex");
  const bruto = (pedido.conteudo ?? {}) as Record<string, unknown>;
  if (typeof bruto !== "object" || bruto === null || Array.isArray(bruto)) throw new EntradaInvalida("conteudo inválido");
  const conteudo = {} as Record<GrupoWls, ConteudoWls[]>;
  for (const g of Object.keys(GRUPOS_WLS) as GrupoWls[]) {
    const v = bruto[g];
    if (v === undefined) { conteudo[g] = [...CONTEUDOS_WLS]; continue; }
    if (!Array.isArray(v) || v.some((c) => !(CONTEUDOS_WLS as readonly string[]).includes(String(c)))) throw new EntradaInvalida(`conteudo.${g} inválido`);
    conteudo[g] = v as ConteudoWls[];
    const usa = (GRUPOS_WLS[g].itens as readonly (readonly [string, string])[]).some(([k]) => itens.includes(k as ItemWls));
    if (usa && g !== "caso" && !v.some((c) => c === "textos" || c === "graficos" || c === "trechos")) throw new EntradaInvalida(`escolha o que entra em ${GRUPOS_WLS[g].nome}: textos, gráficos ou trechos da fala`);
  }
  const consultas = Array.isArray(pedido.consultas) ? [...new Set(pedido.consultas.map((c) => validarNome("consulta", c)))] : [];
  const querAsl = itens.some((i) => i.startsWith("asl_")), querEdlp = itens.some((i) => i.startsWith("edlp_"));
  const querCaso = itens.includes("leitura") || itens.includes("frameworks");
  if ((querAsl || querEdlp || itens.includes("serie_asl") || itens.includes("serie_edlp")) && !consultas.length) throw new EntradaInvalida("escolha ao menos uma consulta");

  const [asl, edlp, leitura] = await Promise.all([lerAsl(env, slug), lerEdlp(env, slug), querCaso ? estadoLeitura(env, slug) : Promise.resolve(null)]);
  const comAsl = new Set(asl.consultas.filter((c) => c.asl).map((c) => c.consulta));
  const comEdlp = new Set(edlp.consultas.filter((c) => c.edlp).map((c) => c.consulta));
  for (const c of consultas) if (!comAsl.has(c) && !comEdlp.has(c)) throw new EntradaInvalida(`a consulta ${c} não tem ASL nova nem EDLP`);
  const nAsl = consultas.filter((c) => comAsl.has(c)).length, nEdlp = consultas.filter((c) => comEdlp.has(c)).length;
  if (querAsl && !nAsl) throw new EntradaInvalida("nenhuma das consultas escolhidas tem a ASL nova");
  if (querEdlp && !nEdlp) throw new EntradaInvalida("nenhuma das consultas escolhidas tem o EDLP");
  if (itens.includes("serie_asl") && nAsl < 2) throw new EntradaInvalida("a ASL ao longo das consultas precisa de ao menos duas consultas escolhidas com a ASL nova");
  if (itens.includes("serie_edlp") && nEdlp < 2) throw new EntradaInvalida("o EDLP ao longo das consultas precisa de ao menos duas consultas escolhidas com o EDLP");
  if (querCaso && !leitura?.pronta) throw new EntradaInvalida("a Leitura do caso ainda não está pronta");
  if (itens.includes("frameworks") && !(leitura?.pronta?.leitura as { frameworks?: unknown } | null)?.frameworks) throw new EntradaInvalida("Frameworks e hipóteses ainda não foram gerados");

  const agora = new Date();
  const tex = montarLatexWls({ slug, nome: nomeDoSlug(slug), asl: asl.consultas, edlp: edlp.consultas, leitura: leitura?.pronta ?? null }, { itens, consultas, conteudo }, agora);
  if (pedido.formato === "tex") return { nome: nomeArquivoWls(slug, agora, "tex"), tipo: "application/x-tex; charset=utf-8", corpo: tex };
  const pdf = await compilarPdf(env, tex, await fontes(env, FONTES_PDF_WLS));
  const nome = nomeArquivoWls(slug, agora, "pdf");
  // Uma cópia fica na pasta do paciente no wai-bucket; se a gravação falhar, o download segue.
  const hora = agora.toLocaleTimeString("sv-SE", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", second: "2-digit" }).replace(/:/g, "");
  const chave = `patients/${slug}/wls/${nome.replace(/\.pdf$/, `_${hora}.pdf`)}`;
  let salvoEm: string | null = null;
  try {
    await guardarArquivo(env, chave, pdf, "application/pdf", { origem: "wls-exportar-pdf", consultas: consultas.join(","), itens: itens.join(",") });
    salvoEm = chave;
  } catch (e) {
    console.error("exportar-wls: não gravou o PDF no wai-bucket", chave, e);
  }
  return { nome, tipo: "application/pdf", corpo: pdf, salvoEm };
}
