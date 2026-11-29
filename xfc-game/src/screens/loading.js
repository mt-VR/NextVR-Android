// Tela de carregamento XFC 27 — "Carregando..." antes da partida.
//
// A arte fornecida é a tela inteira (logo XFC 27, JOGO RÁPIDO, escudos e
// nomes do confronto, praça, clima e "Carregando..."); a única coisa viva
// por cima dela é a barra de progresso, que anima e leva a `play`. A mesma
// arte é reaproveitada no overlay da partida enquanto o WebGL monta o
// estádio.

import { el } from '../ui/dom.js';

// Posição absoluta da trilha da barra na arte 1672x941 (medida em pixels).
const ART = {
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

/**
 * Arte + barra de progresso da tela de carregamento, pronta para anexar.
 * Quem chama decide se a barra anima de verdade (tela própria) ou fica
 * praticamente cheia (overlay da partida 3D).
 */
export function buildLoadingCard(params = {}) {
  const card = el('div', { class: 'play__loading-card xfc27-flow', 'aria-hidden': 'true' });
  const art = el('img', { class: 'play__loading-art', src: 'assets/menus/xfc27/loading.png', alt: '', draggable: 'false' });
  card.append(art);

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
