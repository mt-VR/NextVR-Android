// Configurações da Partida (XFC 27) — a arte fornecida é a tela inteira; as
// linhas da esquerda são botões vivos: cada toque (ou ← →) altera o valor.
// Os valores de clima, gramado e bola seguem o motor de verdade
// (`match3d/conditions.js`); duração vira `minutes` da partida. Hora do Jogo
// e Condições do Campo ficam persistidas em `state.settings`.

import { el } from '../ui/dom.js';
import { xfc27Hotspot, xfc27Screen } from '../ui/reference-menu.js';
import { matchConditionsLabel, normalizeMatchConditions, WEATHER_OPTIONS, GRASS_LEVELS, BALL_STYLES } from '../match3d/conditions.js';

// Arte 1672x941.
const ART = {
  rows: {
    tempo: [45, 148, 635, 82],
    bola: [45, 232, 635, 70],
    gramado: [45, 302, 635, 84],
    clima: [45, 386, 635, 74],
    hora: [45, 460, 635, 68],
    campo: [45, 528, 635, 74]
  },
  // Faixas horizontais de cada linha (o texto do valor fica à direita).
  values: {
    tempo: [495, 160, 175, 80],
    bola: [380, 261, 275, 44],
    gramado: [380, 337, 275, 44],
    clima: [380, 406, 275, 46],
    hora: [380, 472, 275, 44],
    campo: [380, 538, 275, 46]
  },
  arrowPrev: [452, 158, 52, 64],
  arrowNext: [636, 158, 46, 64],
  // Zona da foto da bola na arte (usada para trocar a bola conforme a seleção).
  ball: [735, 132, 878, 340],
  cards: {
    sun: [733, 476, 283, 258],
    rain: [1027, 476, 288, 258],
    snow: [1325, 476, 285, 258]
  }
};
const SCREEN = { width: 1672, height: 941 };

// Rótulos exibidos na tela. A opção branca usa a Al Rihla 2022 no 3D.
const BALL_LABEL = { original: 'Branca — Al Rihla', orange: 'Laranja', red: 'Vermelha' };
const GRASS_LABEL = { short: 'Curta', normal: 'Realista', long: 'Alta' };
const WEATHER_LABEL = { sun: 'Limpo', rain: 'Chuva', snow: 'Neve' };
const HOURS = ['12:00', '15:00', '17:00', '19:00', '20:00', '21:00', '22:00'];
const FIELD_CONDITIONS = ['Normal', 'Pesado', 'Rápido'];
const ROW_ORDER = ['tempo', 'bola', 'gramado', 'clima', 'hora', 'campo'];
const ROW_META = {
  tempo: { label: 'Duração do Tempo' },
  bola: { label: 'Bola' },
  gramado: { label: 'Gramado' },
  clima: { label: 'Clima' },
  hora: { label: 'Hora do Jogo' },
  campo: { label: 'Condições do Campo' }
};

const STYLE_ID = x => BALL_STYLES.find(option => option.id === x)?.id || 'original';

function pctRect(rect) {
  return {
    left: `${(rect.x / SCREEN.width) * 100}%`,
    top: `${(rect.y / SCREEN.height) * 100}%`,
    width: `${(rect.w / SCREEN.width) * 100}%`,
    height: `${(rect.h / SCREEN.height) * 100}%`
  };
}

export function matchConfigScreen(ctx, params = {}) {
  const node = xfc27Screen('screen--match-config', 'match-config', 'XFC 27 · Configurações da Partida');
  node.classList.add('xfc27-flow');

  // Estado inicial: opções salvas no perfil + o que veio pela rota.
  let conditions = normalizeMatchConditions({
    ...ctx.state.matchOptions,
    ...(params.weather || params.grassLevel || params.ballStyle ? {
      weather: params.weather ?? ctx.state.matchOptions?.weather,
      grassLevel: params.grassLevel ?? ctx.state.matchOptions?.grassLevel,
      ballStyle: params.ballStyle ?? ctx.state.matchOptions?.ballStyle
    } : {})
  });
  let minutes = Number(params.minutes ?? ctx.state.settings?.matchMinutes ?? 6);
  if (![3, 6, 10].includes(minutes)) minutes = 6;
  let kickoffHour = HOURS.includes(params.kickoffHour) ? params.kickoffHour
    : (HOURS.includes(ctx.state.settings?.kickoffHour) ? ctx.state.settings.kickoffHour : '20:00');
  let fieldCondition = FIELD_CONDITIONS.includes(params.fieldCondition) ? params.fieldCondition
    : (FIELD_CONDITIONS.includes(ctx.state.settings?.fieldCondition) ? ctx.state.settings.fieldCondition : 'Normal');
  ctx.state.matchOptions = { ...conditions };

  // Foto da bola (a da arte é a Nike Flight; Laranja/Vermelha trocam a foto).
  const ball = el('img', { class: 'match-config__ball', style: pctRect({ x: ART.ball[0], y: ART.ball[1], w: ART.ball[2], h: ART.ball[3] }), alt: '', draggable: 'false' });
  node.append(ball);

  const values = {};
  for (const key of ROW_ORDER) {
    values[key] = el('span', {
      class: `match-config__value${key === 'tempo' ? ' match-config__value--tempo' : ''}`,
      style: pctRect(ART.values[key]),
      'aria-hidden': 'true'
    });
    node.append(values[key]);
  }

  const rows = {};
  for (const key of ROW_ORDER) {
    rows[key] = xfc27Hotspot(ROW_META[key].label, ART.rows[key], () => cycle(key, 1), {
      class: 'ref-button match-config__row',
      dataset: { row: key }
    });
    node.append(rows[key]);
  }

  const cycleMinute = delta => {
    const options = [3, 6, 10];
    minutes = options[(options.indexOf(minutes) + delta + options.length) % options.length];
  };
  const cycleInList = (list, current, delta) => list[(list.indexOf(current) + delta + list.length) % list.length];

  function valueOf(key) {
    switch (key) {
      case 'tempo': return `${minutes} min`;
      case 'bola': return BALL_LABEL[conditions.ballStyle] ?? 'Branca — Al Rihla';
      case 'gramado': return GRASS_LABEL[conditions.grassLevel] ?? 'Realista';
      case 'clima': return WEATHER_LABEL[conditions.weather] ?? 'Limpo';
      case 'hora': return kickoffHour;
      case 'campo': return fieldCondition;
      default: return '';
    }
  }

  function persist() {
    ctx.state.matchOptions = { ...conditions };
    ctx.state.settings = { ...ctx.state.settings, matchMinutes: minutes, kickoffHour, fieldCondition };
  }

  let focused = 'tempo';
  const BALL_PHOTO = { orange: 'assets/menus/xfc27/ball-orange.jpg', red: 'assets/menus/xfc27/ball-red.jpg' };
  function paintBall() {
    const photo = BALL_PHOTO[conditions.ballStyle];
    ball.classList.toggle('is-visible', Boolean(photo));
    if (photo) ball.src = photo;
  }
  function cycle(key, delta) {
    switch (key) {
      case 'tempo': cycleMinute(delta); break;
      case 'bola': conditions = { ...conditions, ballStyle: cycleInList(BALL_STYLES.map(o => o.id), STYLE_ID(conditions.ballStyle), delta) }; break;
      case 'gramado': conditions = { ...conditions, grassLevel: cycleInList(GRASS_LEVELS.map(o => o.id), conditions.grassLevel, delta) }; break;
      case 'clima': conditions = { ...conditions, weather: cycleInList(WEATHER_OPTIONS.map(o => o.id), conditions.weather, delta) }; break;
      case 'hora': kickoffHour = cycleInList(HOURS, kickoffHour, delta); break;
      case 'campo': fieldCondition = cycleInList(FIELD_CONDITIONS, fieldCondition, delta); break;
    }
    persist();
    paint();
  }

  function setWeather(weather) {
    conditions = { ...conditions, weather };
    persist();
    paint();
  }

  const cards = Object.entries(ART.cards).map(([weather, rect]) =>
    xfc27Hotspot(`Clima: ${WEATHER_LABEL[weather]}`, rect, () => setWeather(weather), {
      class: 'ref-button xfc27-action match-config__card',
      dataset: { weather }
    })
  );
  cards.forEach(card => node.append(card));

  function paint() {
    for (const key of ROW_ORDER) {
      values[key].textContent = valueOf(key);
      rows[key].setAttribute('aria-label', `${ROW_META[key].label}: ${valueOf(key)}. Toque para alterar.`);
    }
    paintBall();
    const activeWeather = conditions.weather;
    cards.forEach(card => {
      const active = card.dataset.weather === activeWeather;
      card.classList.toggle('is-active', active);
      card.setAttribute('aria-pressed', String(active));
    });
  }

  function focusRow(key) {
    focused = key;
    rows[key]?.focus({ preventScroll: true });
  }

  // Setas de duração (a arte mostra ‹ 6 min › na linha selecionada).
  node.append(
    xfc27Hotspot('Menos tempo', ART.arrowPrev, () => cycle('tempo', -1), { class: 'ref-button match-config__arrow match-config__arrow--prev' }),
    xfc27Hotspot('Mais tempo', ART.arrowNext, () => cycle('tempo', 1), { class: 'ref-button match-config__arrow match-config__arrow--next' })
  );

  function confirm() {
    persist();
    ctx.go('loading', {
      ...params,
      minutes,
      kickoffHour,
      fieldCondition,
      weather: conditions.weather,
      grassLevel: conditions.grassLevel,
      ballStyle: conditions.ballStyle
    });
  }
  function back() {
    ctx.go('stadiums', { ...params, minutes, kickoffHour, fieldCondition, weather: conditions.weather, grassLevel: conditions.grassLevel, ballStyle: conditions.ballStyle });
  }

  node.append(
    xfc27Hotspot('Confirmar configurações', [40, 845, 185, 66], confirm, { class: 'ref-button xfc27-action match-config__confirm' }),
    xfc27Hotspot('Voltar aos estádios', [247, 845, 170, 66], back, { class: 'ref-button ref-back' })
  );

  // Foco inicial na linha de duração, como na arte.
  paint();
  rows.tempo.focus({ preventScroll: true });

  return {
    node,
    onKey(event) {
      if (event.key === 'Escape' || event.key === 'Backspace') { back(); return true; }
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        const delta = event.key === 'ArrowDown' ? 1 : -1;
        focusRow(ROW_ORDER[(ROW_ORDER.indexOf(focused) + delta + ROW_ORDER.length) % ROW_ORDER.length]);
        return true;
      }
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        cycle(focused, event.key === 'ArrowLeft' ? -1 : 1);
        return true;
      }
      if (event.key === 'Enter' || event.key === ' ') {
        const active = document.activeElement;
        if (active?.matches('.ref-back')) { back(); return true; }
        if (active?.matches('.match-config__confirm')) { confirm(); return true; }
        const key = active?.dataset?.row;
        if (key && rows[key]) { focused = key; cycle(key, 1); rows[key].focus({ preventScroll: true }); return true; }
        const weather = active?.dataset?.weather;
        if (weather) { setWeather(weather); return true; }
        if (active?.matches('.match-config__arrow--prev')) { cycle('tempo', -1); return true; }
        if (active?.matches('.match-config__arrow--next')) { cycle('tempo', 1); return true; }
        confirm();
        return true;
      }
      return false;
    },
    // Exposto para testes e para o botão de Configurações do pré-jogo.
    label: () => matchConditionsLabel(conditions)
  };
}
