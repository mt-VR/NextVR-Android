// Seletor reutilizável de condições da partida; também é acessível na tela de
// estádios e novamente na apresentação antes do apito inicial.

import { el } from './dom.js';
import {
  BALL_STYLES,
  DEFAULT_MATCH_CONDITIONS,
  GRASS_LEVELS,
  WEATHER_OPTIONS,
  matchConditionsLabel,
  normalizeMatchConditions
} from '../match3d/conditions.js';

const grassIndex = level => Math.max(0, GRASS_LEVELS.findIndex(item => item.id === level));

export function matchConditionsDialog(ctx, {
  initial = ctx.state.matchOptions || DEFAULT_MATCH_CONDITIONS,
  onChange = () => {},
  onClose = () => {}
} = {}) {
  let values = normalizeMatchConditions(initial);
  let open = true;
  ctx.state.matchOptions = { ...values };

  const summary = el('p', { class: 'match-conditions__summary', role: 'status', 'aria-live': 'polite' });
  const grassValue = el('output', { class: 'match-conditions__grass-value', for: 'match-grass-level' });
  const weatherButtons = WEATHER_OPTIONS.map(option => el('button', {
    type: 'button',
    class: 'match-conditions__weather',
    dataset: { matchWeather: option.id },
    'aria-pressed': 'false',
    'aria-label': `${option.label}. ${option.description}`,
    onClick: () => update('weather', option.id)
  },
    el('span', { class: 'match-conditions__weather-icon', 'aria-hidden': 'true', text: option.icon }),
    el('b', { text: option.label.toUpperCase() }),
    el('small', { text: option.description })
  ));

  const grassRange = el('input', {
    id: 'match-grass-level',
    class: 'match-conditions__range',
    type: 'range',
    min: '1',
    max: String(GRASS_LEVELS.length),
    step: '1',
    value: String(grassIndex(values.grassLevel) + 1),
    'aria-label': 'Nível da grama'
  });
  grassRange.addEventListener('input', () => {
    const level = GRASS_LEVELS[Math.max(0, Math.min(GRASS_LEVELS.length - 1, Number(grassRange.value) - 1))];
    if (level) update('grassLevel', level.id);
  });
  const grassLabels = el('div', { class: 'match-conditions__grass-labels' },
    ...GRASS_LEVELS.map(level => el('span', { text: level.label.toUpperCase() }))
  );
  const grassControl = el('div', { class: 'match-conditions__grass-control' }, grassRange, grassLabels);

  const ballButtons = BALL_STYLES.map(style => el('button', {
    type: 'button',
    class: 'match-conditions__ball',
    dataset: { ballStyle: style.id },
    'aria-pressed': 'false',
    'aria-label': `Bola ${style.label}`,
    onClick: () => update('ballStyle', style.id)
  },
    el('span', { class: `match-conditions__ball-preview match-conditions__ball-preview--${style.id}`, 'aria-hidden': 'true' }),
    el('span', { class: 'match-conditions__ball-copy' },
      el('b', { text: style.label.toUpperCase() }),
      el('small', { text: style.detail })
    )
  ));

  function render() {
    weatherButtons.forEach(button => {
      const selected = button.dataset.matchWeather === values.weather;
      button.classList.toggle('is-selected', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
    grassRange.value = String(grassIndex(values.grassLevel) + 1);
    const selectedGrass = GRASS_LEVELS.find(level => level.id === values.grassLevel);
    grassValue.textContent = `${selectedGrass?.label || 'Normal'} · ${selectedGrass?.detail || 'Padrão'}`;
    grassLabels.querySelectorAll('span').forEach((label, index) => {
      label.classList.toggle('is-selected', GRASS_LEVELS[index]?.id === values.grassLevel);
    });
    ballButtons.forEach(button => {
      const selected = button.dataset.ballStyle === values.ballStyle;
      button.classList.toggle('is-selected', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
    summary.textContent = matchConditionsLabel(values);
  }

  function update(key, value) {
    values = normalizeMatchConditions({ ...values, [key]: value });
    ctx.state.matchOptions = { ...values };
    render();
    onChange({ ...values });
  }

  function close() {
    if (!open) return false;
    open = false;
    scrim.remove();
    onClose({ ...values });
    return true;
  }

  const panel = el('section', {
    class: 'match-conditions__panel',
    role: 'dialog',
    'aria-modal': 'true',
    'aria-label': 'Condições da partida',
    onClick: event => event.stopPropagation()
  },
    el('button', {
      type: 'button',
      class: 'match-conditions__close',
      'aria-label': 'Fechar condições da partida',
      onClick: close
    }, '×'),
    el('span', { class: 'match-conditions__eyebrow', text: 'XFC 27  /  PRÉ-JOGO' }),
    el('h2', { class: 'match-conditions__title', text: 'CONDIÇÕES DA PARTIDA' }),
    el('p', { class: 'match-conditions__copy', text: 'Clima, altura do gramado e bola mudam a aparência e o comportamento do jogo.' }),
    el('fieldset', { class: 'match-conditions__section' },
      el('legend', { text: 'CLIMA' }),
      el('div', { class: 'match-conditions__weather-grid' }, ...weatherButtons)
    ),
    el('fieldset', { class: 'match-conditions__section' },
      el('legend', { text: 'NÍVEL DA GRAMA' }),
      el('div', { class: 'match-conditions__grass-heading' },
        el('span', { text: 'Altura do corte' }), grassValue
      ),
      grassControl
    ),
    el('fieldset', { class: 'match-conditions__section' },
      el('legend', { text: 'VISUAL DA BOLA' }),
      el('div', { class: 'match-conditions__ball-grid' }, ...ballButtons)
    ),
    summary,
    el('button', { type: 'button', class: 'match-conditions__apply', onClick: close }, 'APLICAR')
  );

  const scrim = el('div', {
    class: 'match-conditions__scrim',
    dataset: { matchConditions: 'true' },
    onClick(event) {
      event.stopPropagation();
      if (event.target === scrim) close();
    }
  }, panel);

  scrim.addEventListener('keydown', event => {
    if (event.key === 'Escape' || event.key === 'Backspace') {
      event.preventDefault();
      event.stopPropagation();
      close();
      return;
    }
    if (event.key !== 'Tab') return;
    const focusable = [...panel.querySelectorAll('button:not(:disabled), input:not(:disabled)')];
    if (!focusable.length) return;
    const first = focusable[0], last = focusable.at(-1);
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  render();
  panel.querySelector('[data-match-weather]')?.focus({ preventScroll: true });
  return {
    node: scrim,
    close,
    get values() { return { ...values }; }
  };
}
