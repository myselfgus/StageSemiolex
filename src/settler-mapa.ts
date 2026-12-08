/**
 * Elementos do WLS → componentes do SettlerUI (ver src/settler.ts). Mesmo jeito do src/settler-mapa.ts do
 * dr-doctor: cada seletor da página (painel public/index.html e grafo public/grafo.html) recebe as classes
 * fg-* do componente equivalente. O script aplica também nos elementos que o painel cria depois.
 */
import type { MapaSettler } from "./settler";

export const MAPA: MapaSettler = [
  // NavItem: abas do painel e seções do grafo (o ativo vem de aria-selected)
  [".g-tab, .sec", "fg-nav-item"],
  // Button: secundário (borda), principal (grafite) e discreto
  ["#wls-exportar, .g-btn:not(.g-btn-primary), .btn:not(.primary)", "fg-btn fg-btn--outline"],
  [".g-btn-primary, .btn.primary", "fg-btn fg-btn--default"],
  [".g-todos button", "fg-btn fg-btn--ghost fg-btn--sm"],
  // Input e rótulo de campo
  [".dash-input, .dash-select, .ctl select", "fg-input"],
  [".g-pick, .ctl label", "fg-field-label"],
  // Card (nível 0: informação; nível 1 quando é botão; nível 2 quando é sobreposição)
  [".g-card, .g-tile, .g-mini, .g-mud, .g-quadro, .g-tcol, .stage, .kpi", "fg-panel"],
  [".g-pac button, .g-fala, .g-tema", "fg-panel"],
  [".g-dialog, .etip", "fg-panel"],
  // Chip, etiqueta e status
  [".g-chips span, .g-tag, .chip, .tag", "fg-chip"],
  [".g-note, .g-meta, .pair, .pipe div", "fg-meta"],
  [".g-sub, .eyebrow, .grp", "fg-eyebrow"],
  [".g-fail, .g-empty, .msg", "fg-status"],
  // Título de cartão
  [".g-card h2", "fg-title"],
];
