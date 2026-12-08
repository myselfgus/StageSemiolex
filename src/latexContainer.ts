/**
 * LatexContainer — Container com o TeX Live completo (imagem oficial docker.io/texlive/texlive).
 * A imagem não traz servidor HTTP; o wls a inicia com um servidor pequeno em Perl (que já
 * vem no TeX Live) na porta 8080:
 *   GET  /health   versão do LuaLaTeX
 *   GET  /fontes   onde o LuaLaTeX (luaotfload) encontra Source Serif 4, IBM Plex Sans e IBM Plex Mono
 *   POST /compile  {"tex": "...", "runs": 2, "arquivos": {"nome.ttf": "<base64>"}} → application/pdf, ou 422 com o fim do log
 *                  (arquivos: as fontes da página, gravadas ao lado do main.tex)
 */
import { Container, getContainer } from "@cloudflare/containers";

const SERVIDOR = String.raw`
use strict; use warnings;
use IO::Socket::INET; use File::Temp qw(tempdir); use JSON::PP; use MIME::Base64;
$SIG{CHLD} = 'IGNORE';
system('luaotfload-tool --update >/tmp/otf.log 2>&1 &');
my $srv = IO::Socket::INET->new(LocalPort => 8080, Listen => 32, ReuseAddr => 1, Proto => 'tcp') or die "listen: $!";
sub resp { my ($c, $code, $type, $data) = @_; print $c "HTTP/1.1 $code\r\nContent-Type: $type\r\nContent-Length: " . length($data) . "\r\nConnection: close\r\n\r\n" . $data; }
sub ler { my ($f) = @_; open(my $h, '<:raw', $f) or return ''; local $/; my $d = <$h>; close $h; return $d // ''; }
while (my $c = $srv->accept) {
  my $pid = fork();
  if (!defined $pid) { close $c; next; }
  if ($pid) { close $c; next; }
  $SIG{CHLD} = 'DEFAULT';
  binmode $c;
  my $linha = <$c> // ''; my ($m, $p) = $linha =~ m{^(\S+)\s+(\S+)};
  my %h; while (my $l = <$c>) { $l =~ s/\r?\n$//; last if $l eq ''; my ($k, $v) = split /:\s*/, $l, 2; $h{lc $k} = $v; }
  my $len = $h{'content-length'} || 0; my $body = '';
  while (length($body) < $len) { my $r = read($c, my $buf, $len - length($body)); last unless $r; $body .= $buf; }
  $m //= ''; $p //= '';
  if ($p eq '/health') { resp($c, '200 OK', 'text/plain; charset=utf-8', scalar qx(lualatex --version 2>&1 | head -1)); }
  elsif ($p eq '/fontes') { resp($c, '200 OK', 'text/plain; charset=utf-8', scalar qx(luaotfload-tool --update >/dev/null 2>&1; for f in 'Source Serif 4' 'IBM Plex Sans' 'IBM Plex Mono'; do luaotfload-tool --find="\$f" 2>&1 | tail -1; done)); }
  elsif ($m eq 'POST' && $p eq '/compile') {
    my $j = eval { decode_json($body) };
    if (!$j || !defined $j->{tex}) { resp($c, '400 Bad Request', 'text/plain', 'corpo invalido'); close $c; exit 0; }
    my $d = tempdir(CLEANUP => 1);
    open(my $f, '>:encoding(UTF-8)', "$d/main.tex") or die; print $f $j->{tex}; close $f;
    if (ref($j->{arquivos}) eq 'HASH') { for my $n (keys %{$j->{arquivos}}) { next unless $n =~ /^[A-Za-z0-9._-]+$/; open(my $o, '>:raw', "$d/$n") or die; print $o decode_base64($j->{arquivos}->{$n}); close $o; } }
    my $runs = $j->{runs} || 2; my $ok = 1;
    for (1 .. $runs) { system("cd $d && timeout 300 lualatex -interaction=nonstopmode -halt-on-error main.tex > run.log 2>&1"); if ($? != 0) { $ok = 0; last; } }
    if ($ok && -s "$d/main.pdf") { resp($c, '200 OK', 'application/pdf', ler("$d/main.pdf")); }
    else { my $log = ler("$d/main.log"); $log = ler("$d/run.log") if $log eq ''; my $i = index($log, "\n! "); my $trecho = $i >= 0 ? substr($log, $i, 4000) : substr($log, -4000); resp($c, '422 Unprocessable Entity', 'text/plain; charset=utf-8', $trecho); }
  }
  else { resp($c, '404 Not Found', 'text/plain', 'nao encontrado'); }
  close $c; exit 0;
}
`;

export class LatexContainer extends Container<Env> {
  defaultPort = 8080;
  sleepAfter = "15m";
  enableInternet = false;
  entrypoint = ["perl", "-e", SERVIDOR];

  /** O perl é o PID 1 do container e ignora SIGTERM; destroy() usa SIGKILL e para a instância de verdade. */
  override async onActivityExpired(): Promise<void> {
    if (!this.ctx.container?.running) return;
    await this.destroy();
  }
}

/** Nome da instância muda junto com o script do servidor: uma mudança passa a valer na hora. */
const VERSAO_SERVIDOR = (() => { let h = 0x811c9dc5; for (let i = 0; i < SERVIDOR.length; i++) { h ^= SERVIDOR.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16); })();

function instancia(env: Env) {
  return getContainer(env.LATEX as never, `latex-${VERSAO_SERVIDOR}`);
}

function base64(ab: ArrayBuffer): string {
  const u = new Uint8Array(ab);
  let s = "";
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
  return btoa(s);
}

/** Compila o .tex; `arquivos` (nome → bytes) vão para a mesma pasta do main.tex — as fontes da página. */
export async function compilarPdf(env: Env, tex: string, arquivos: Record<string, ArrayBuffer> = {}): Promise<ArrayBuffer> {
  const r = await instancia(env).fetch(new Request("http://latex/compile", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ tex, runs: 3, arquivos: Object.fromEntries(Object.entries(arquivos).map(([n, b]) => [n, base64(b)])) }),
  }));
  if (!r.ok) throw new Error(`LaTeX ${r.status}: ${(await r.text()).slice(-6000)}`);
  return r.arrayBuffer();
}

export async function saudeLatex(env: Env): Promise<{ versao: string; fontes: string[] }> {
  const c = instancia(env);
  const v = await c.fetch(new Request("http://latex/health"));
  if (!v.ok) throw new Error(`LaTeX ${v.status}: ${(await v.text()).slice(0, 500)}`);
  const f = await c.fetch(new Request("http://latex/fontes"));
  if (!f.ok) throw new Error(`LaTeX ${f.status}: ${(await f.text()).slice(0, 500)}`);
  return { versao: (await v.text()).trim(), fontes: (await f.text()).split("\n").map((s) => s.trim()).filter(Boolean) };
}
