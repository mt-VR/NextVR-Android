// ESTÁDIOS (XFC 27) — a arte fornecida é a tela inteira; por cima dela ficam
// o preview e o painel de praça escolhida, a mesma do confronto. Tocar na
// lista troca a praça; SELECIONAR confirma e leva às Configurações da
// Partida; VOLTAR retorna; ALEATÓRIO sorteia.

import { el } from '../ui/dom.js';
import { STADIUMS } from '../match3d/stadiums.js';
import { xfc27Hotspot, xfc27Screen } from '../ui/reference-menu.js';

// Arte 1672x941 — linhas da lista, preview e painel de informações.
const ART = {
  rows: [
    [25, 158, 545, 96],
    [25, 252, 545, 88],
    [25, 345, 545, 88],
    [25, 439, 545, 87],
    [25, 523, 545, 83],
    [25, 604, 545, 85],
    [25, 685, 545, 84],
    [25, 758, 545, 84]
  ],
  // Medido sobre a arte: a foto do Bernabéu e o painel escuro abaixo dela.
  preview: { x: 573, y: 128, w: 1039, h: 472 },
  panel: { x: 568, y: 593, w: 1034, h: 228 },
  glowInset: [6, 6, 12, 12]
};
const SCREEN = { width: 1672, height: 941 };

// As oito praças do menu (na ordem da arte) e para qual estádio do jogo cada
// uma aponta (índice em STADIUMS — usado pelo domo 3D e pelo pré-jogo).
const MENU_STADIUMS = [
  { index: 6, name: 'Santiago Bernabéu', team: 'Real Madrid', capacity: '81.044', surface: 'Gramado', location: 'Madrid, Espanha', image: STADIUMS[6].file },
  { index: 7, name: 'Camp Nou', team: 'Barcelona', capacity: '99.354', surface: 'Gramado', location: 'Barcelona, Espanha', image: STADIUMS[7].file },
  { index: 8, name: 'Allianz Arena', team: 'Bayern de Munique', capacity: '75.024', surface: 'Gramado', location: 'Munique, Alemanha', image: STADIUMS[8].file },
  { index: 12, name: 'Signal Iduna Park', team: 'Borussia Dortmund', capacity: '81.365', surface: 'Gramado', location: 'Dortmund, Alemanha', image: STADIUMS[12].file },
  { index: 13, name: 'Emirates Stadium', team: 'Arsenal', capacity: '60.704', surface: 'Gramado', location: 'Londres, Inglaterra', image: STADIUMS[13].file },
  { index: 9, name: 'Wembley Stadium', team: 'Inglaterra', capacity: '90.000', surface: 'Gramado', location: 'Londres, Inglaterra', image: STADIUMS[9].file },
  { index: 0, name: 'Maracanã', team: 'Brasil', capacity: '78.838', surface: 'Gramado', location: 'Rio de Janeiro, Brasil', image: STADIUMS[0].file },
  { index: 3, name: 'Estádio Nacional', team: 'Seleção do Brasil', capacity: '68.009', surface: 'Gramado', location: 'Brasília, Brasil', image: STADIUMS[3].file }
];

function pctRect(rect) {
  return {
    left: `${(rect.x / SCREEN.width) * 100}%`,
    top: `${(rect.y / SCREEN.height) * 100}%`,
    width: `${(rect.w / SCREEN.width) * 100}%`,
    height: `${(rect.h / SCREEN.height) * 100}%`
  };
}

const ICONS = {
  capacity: '<ellipse cx="12" cy="12" rx="9" ry="4.6"/><path d="M3 12v4.5c0 2.5 4 4.5 9 4.5s9-2 9-4.5V12"/><path d="M3 12V8.5C3 6 7 4 12 4s9 2 9 4.5V12"/>',
  surface: '<rect x="2.5" y="5" width="19" height="14" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M12 5v14M2.5 12h19"/>',
  location: '<path d="M12 21s-6.6-5.6-6.6-11a6.6 6.6 0 1 1 13.2 0c0 5.4-6.6 11-6.6 11z"/><circle cx="12" cy="10" r="2.4"/>'
};

export function stadiumsScreen(ctx, params = {}) {
  const returnTo = params.returnTo || 'menu';
  const node = xfc27Screen('screen--stadiums', 'stadiums', 'XFC 27 · Estádios');
  node.classList.add('xfc27-flow');

  // Preview ao vivo + painel de informações (cobre a arte do Bernabéu).
  const preview = el('img', { class: 'stadiums27__preview', style: pctRect(ART.preview), alt: '', draggable: 'false' });
  const nameEl = el('h2', { text: '' });
  const teamEl = el('p', { class: 'stadiums27__team', text: '' });
  const capacityEl = el('b', { text: '' });
  const surfaceEl = el('b', { text: '' });
  const locationEl = el('b', { text: '' });
  const panel = el('section', { class: 'stadiums27__panel', style: pctRect(ART.panel), 'aria-live': 'polite' },
    nameEl,
    teamEl,
    el('div', { class: 'stadiums27__divider' }),
    el('div', { class: 'stadiums27__stats' },
      el('div', { class: 'stadiums27__stat' },
        el('span', { html: `<svg viewBox="0 0 24 24" fill="none" stroke="#f4f6fb" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS.capacity}</svg>` }),
        el('span', {}, el('small', { text: 'Capacidade' }), capacityEl)),
      el('div', { class: 'stadiums27__stat-sep' }),
      el('div', { class: 'stadiums27__stat' },
        el('span', { html: `<svg viewBox="0 0 24 24" fill="none" stroke="#f4f6fb" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS.surface}</svg>` }),
        el('span', {}, el('small', { text: 'Superfície' }), surfaceEl)),
      el('div', { class: 'stadiums27__stat-sep' }),
      el('div', { class: 'stadiums27__stat' },
        el('span', { html: `<svg viewBox="0 0 24 24" fill="none" stroke="#f4f6fb" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS.location}</svg>` }),
        el('span', {}, el('small', { text: 'Localização' }), locationEl))
    )
  );
  const glow = el('div', { class: 'stadiums27__glow', 'aria-hidden': 'true' });
  node.append(preview, panel, glow);

  // Linhas da lista (botões invisíveis sobre a arte). A fileira fica numa
  // caixa própria para a primeira linha ser a primeira filha dela — os testes
  // e a navegação por teclado dependem de `.stadiums__card:first-child`.
  const rowsWrap = el('div', { class: 'stadiums27__rows' });
  const rows = MENU_STADIUMS.map((entry, i) =>
    xfc27Hotspot(`${entry.name} · ${entry.team}`, ART.rows[i], () => select(i), {
      class: 'ref-button stadiums__card',
      dataset: { stadium: String(entry.index), row: String(i) }
    })
  );
  rows.forEach(row => rowsWrap.append(row));
  node.append(rowsWrap);

  let selected = Math.max(0, MENU_STADIUMS.findIndex(entry => entry.index === params.stadium));
  function paint() {
    const entry = MENU_STADIUMS[selected];
    preview.src = entry.image;
    preview.alt = `${entry.name} — ${entry.team}`;
    nameEl.textContent = entry.name;
    teamEl.textContent = entry.team;
    capacityEl.textContent = entry.capacity;
    surfaceEl.textContent = entry.surface;
    locationEl.textContent = entry.location;
    const [gx, gy, gw, gh] = ART.rows[selected];
    const inset = ART.glowInset;
    Object.assign(glow.style, {
      left: `${((gx + inset[0]) / SCREEN.width) * 100}%`,
      top: `${((gy + inset[1]) / SCREEN.height) * 100}%`,
      width: `${((gw - inset[0] - inset[2]) / SCREEN.width) * 100}%`,
      height: `${((gh - inset[1] - inset[3]) / SCREEN.height) * 100}%`
    });
    rows.forEach((row, i) => {
      row.setAttribute('aria-pressed', String(i === selected));
      row.classList.toggle('is-selected', i === selected);
    });
  }
  function select(i, { focus = false } = {}) {
    selected = (i + MENU_STADIUMS.length) % MENU_STADIUMS.length;
    paint();
    if (focus) rows[selected]?.focus({ preventScroll: true });
  }

  function enter() {
    const entry = MENU_STADIUMS[selected];
    ctx.go('match-config', { ...params, stadium: entry.index });
  }
  function back() {
    ctx.go(returnTo, { ...params, returnTo: params.competitionReturnTo || 'menu' });
  }
  function random() {
    if (MENU_STADIUMS.length < 2) return;
    let next = selected;
    while (next === selected) next = Math.floor(Math.random() * MENU_STADIUMS.length);
    select(next);
    ctx.toast(`${MENU_STADIUMS[next].name} sorteado`, { variant: 'info', duration: 1600 });
  }

  node.append(
    xfc27Hotspot('Selecionar estádio', [28, 850, 185, 62], () => enter(), { class: 'ref-button xfc27-action stadiums__select' }),
    xfc27Hotspot('Voltar', [222, 850, 150, 62], back, { class: 'ref-button ref-back' }),
    xfc27Hotspot('Estádio aleatório', [368, 850, 190, 62], random, { class: 'ref-button xfc27-action stadiums__random' })
  );

  paint();
  return {
    node,
    onKey(event) {
      if (event.key === 'Escape' || event.key === 'Backspace') { back(); return true; }
      if (event.key === 'ArrowDown' || event.key === 'ArrowRight') { select(selected + 1, { focus: true }); return true; }
      if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') { select(selected - 1, { focus: true }); return true; }
      if (event.key === 'Enter' || event.key === ' ') {
        if (document.activeElement?.matches('.ref-back')) { back(); return true; }
        if (document.activeElement?.matches('.stadiums__random')) { random(); return true; }
        const rowIndex = Number(document.activeElement?.dataset?.row);
        if (Number.isFinite(rowIndex)) { enter(); return true; }
        enter();
        return true;
      }
      return false;
    }
  };
}
