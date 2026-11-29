// Tela de carregamento XFC 27 — "Carregando..." antes da partida.
//
// A captura fornecida pelo usuário é a arte da tela; os elementos vivos por
// cima dela mostram o confronto real (escudos, nomes, estádio e clima) e a
// barra de progresso. Quando a barra enche, o jogo navega para a partida
// (`play`). A mesma arte é reaproveitada no overlay da partida enquanto o
// WebGL monta o estádio.

import { el } from '../ui/dom.js';
import { getTeam } from '../data/teams.js';
import { getNationalTeam } from '../data/worldcup.js';
import { STADIUMS } from '../match3d/stadiums.js';
import { normalizeMatchConditions } from '../match3d/conditions.js';

// Posições absolutas medidas na arte 1672x941.
const ART = {
  mode: { x: 560, y: 170, w: 552, h: 82 },
  fixture: { x: 455, y: 348, w: 762, h: 424 },
  track: { x: 383, y: 826, w: 905, h: 24 }
};
const SCREEN = { width: 1672, height: 941 };

function pct(rect) {
  return {
    left: `${(rect.x / SCREEN.width) * 100}%`,
    top: `${(rect.y / SCREEN.height) * 100}%`,
    width: `${(rect.w / SCREEN.width) * 100}%`,
    height: `${(rect.h / SCREEN.height) * 100}%`
  };
}

function resolveDisplayTeam(id) {
  const club = getTeam(id);
  if (club) return { name: club.name, crest: club.crest || null };
  const nation = getNationalTeam(id);
  if (nation) {
    return {
      name: nation.name,
      crest: nation.crest || (nation.flagCode ? `assets/crests/nations/${nation.flagCode}.png` : null)
    };
  }
  return { name: 'XFC', crest: 'assets/brand/xfc-icon.png' };
}

function modeLabel(params = {}) {
  if (params.modeLabel) return String(params.modeLabel).toUpperCase();
  if (params.competition?.title) return String(params.competition.title).toUpperCase();
  if (params.isNationalMatch) return 'COPA DO MUNDO';
  if (params.kickoffFlow) return 'KICK OFF';
  return 'JOGO RÁPIDO';
}

const WEATHER = {
  sun: { temp: '26°C', icon: '<circle cx="12" cy="12" r="4.4"/><path d="M12 1.8v3.4M12 18.8v3.4M1.8 12h3.4M18.8 12h3.4M4.2 4.2l2.4 2.4M17.4 17.4l2.4 2.4M19.8 4.2l-2.4 2.4M6.6 17.4l-2.4 2.4"/>' },
  rain: { temp: '19°C', icon: '<path d="M7 14a4.5 4.5 0 1 1 .9-8.9A5.5 5.5 0 0 1 18.5 8 4 4 0 0 1 18 14z"/><path d="M8.5 17.5v2.6M12 16.5v3.6M15.5 17.5v2.6"/>' },
  snow: { temp: '2°C', icon: '<path d="M7 13a4.5 4.5 0 1 1 .9-8.9A5.5 5.5 0 0 1 18.5 7.5 4 4 0 0 1 18 13z"/><path d="M8.5 17l.4 2.4M12 15.6l.4 3.6M15.5 17l.4 2.4"/>' }
};
const STADIUM_ICON = '<path d="M2 11c3-4.4 6.2-6.6 10-6.6s7 2.2 10 6.6c-3 4.4-6.2 6.6-10 6.6S5 15.4 2 11z"/><ellipse cx="12" cy="11" rx="4.6" ry="2.5"/>';

function weatherIcon(id) {
  const paths = WEATHER[id]?.icon || WEATHER.sun.icon;
  return `<svg viewBox="0 0 24 24" fill="none" stroke="#f4f6fb" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
}

/**
 * Pilha visual viva da tela de carregamento (arte + overlays). Devolve o
 * nó pronto para ser anexado; quem chama decide se a barra anima de verdade
 * (tela própria) ou fica estática-indeterminada (overlay da partida 3D).
 */
export function buildLoadingCard(params = {}) {
  const card = el('div', { class: 'play__loading-card xfc27-flow', 'aria-hidden': 'true' });
  const art = el('img', { class: 'play__loading-art', src: 'assets/menus/xfc27/loading.png', alt: '', draggable: 'false' });
  card.append(art);

  // Faixa do modo ("JOGO RÁPIDO" na arte vira o modo real).
  card.append(el('div', { class: 'loading27__mode', style: pct(ART.mode), text: modeLabel(params) }));

  // Painel do confronto: escudos + "X" + nomes + praça/clima.
  const home = resolveDisplayTeam(params.home || 'fc-barcelona');
  const away = resolveDisplayTeam(params.away || 'real-madrid');
  const conditions = normalizeMatchConditions(params);
  const stadium = STADIUMS[params.stadium] ?? STADIUMS[6] ?? STADIUMS[0];
  const weather = WEATHER[conditions.weather] || WEATHER.sun;

  const side = team => el('div', { class: 'loading27__side' },
    team.crest
      ? el('img', { class: 'loading27__crest', src: team.crest, alt: '' })
      : el('div', { class: 'loading27__crest' }),
    el('b', { class: 'loading27__team', text: team.name })
  );

  const venue = el('div', { class: 'loading27__venue' },
    el('span', { html: `<svg viewBox="0 0 24 24" fill="none" stroke="#f4f6fb" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${STADIUM_ICON}</svg>` }),
    el('span', { class: 'loading27__stadium', text: stadium.name }),
    el('span', { class: 'loading27__sep' }),
    el('span', { html: weatherIcon(conditions.weather) }),
    el('span', { class: 'loading27__temp', text: weather.temp })
  );

  const fixture = el('div', { class: 'loading27__fixture', style: pct(ART.fixture) },
    el('div', { class: 'loading27__sides' }, side(home), el('span', { class: 'loading27__vs', text: 'X' }), side(away)),
    venue
  );
  card.append(fixture);

  // Barra de progresso (a arte traz a trilha; a nossa cobre e anima).
  const track = el('div', { class: 'loading27__track', style: pct(ART.track) },
    el('span', { class: 'loading27__percent', text: '0%' }),
    el('div', { class: 'loading27__fill' })
  );
  card.append(track);

  return card;
}

/** Tela própria: anima a barra e navega para `play` ao completar. */
export function loadingScreen(ctx, params = {}) {
  const node = el('div', { class: 'screen screen--loading reference-screen xfc27-screen' });
  node.append(buildLoadingCard(params));

  const fill = node.querySelector('.loading27__fill');
  const percent = node.querySelector('.loading27__percent');
  const DURATION = 2400;
  const start = performance.now();
  let frame = 0;
  let finished = false;

  const easeInOutCubic = t => (t < 0.5 ? 4 * t * t * t : 1 - ((-2 * t + 2) ** 3) / 2);

  function finish() {
    if (finished) return;
    finished = true;
    cancelAnimationFrame(frame);
    fill.style.width = '100%';
    percent.textContent = '100%';
    // Uma fração de segundo no 100% para o jogador registrar que carregou.
    timer = setTimeout(() => ctx.go('play', { ...params, fromLoading: true }), 220);
  }

  function tick(now) {
    const t = Math.min(1, (now - start) / DURATION);
    const value = Math.round(easeInOutCubic(t) * 100);
    fill.style.width = `${value}%`;
    percent.textContent = `${value}%`;
    if (t >= 1) { finish(); return; }
    frame = requestAnimationFrame(tick);
  }

  let timer = 0;
  frame = requestAnimationFrame(tick);

  return {
    node,
    unmount() {
      finished = true;
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    },
    onKey(event) {
      if (['Escape', 'Backspace', 'Enter', ' '].includes(event.key)) { finish(); return true; }
      return false;
    }
  };
}
