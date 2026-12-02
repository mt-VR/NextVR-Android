// Opções de clima, altura da grama e visual da bola compartilhadas entre a
// seleção, a apresentação pré-jogo e o motor da partida.

export const DEFAULT_MATCH_CONDITIONS = Object.freeze({
  weather: 'sun',
  grassLevel: 'normal',
  ballStyle: 'original'
});

export const WEATHER_OPTIONS = Object.freeze([
  { id: 'sun', label: 'Sol', icon: '☀', description: 'Campo seco e boa tração.' },
  { id: 'rain', label: 'Chuva', icon: '☂', description: 'Gramado úmido e bola mais rápida no chão.' },
  { id: 'snow', label: 'Neve', icon: '❄', description: 'Neve leve no campo e menor tração.' }
]);

export const GRASS_LEVELS = Object.freeze([
  { id: 'short', label: 'Curta', detail: 'Corte baixo' },
  { id: 'normal', label: 'Normal', detail: 'Padrão' },
  { id: 'long', label: 'Alta', detail: 'Mais comprida' }
]);

export const BALL_STYLES = Object.freeze([
  { id: 'original', label: 'Branca', detail: 'Al Rihla 2022' },
  { id: 'orange', label: 'Laranja', detail: 'Alta visibilidade' },
  { id: 'red', label: 'Vermelha', detail: 'Alta visibilidade' }
]);

const WEATHER_PHYSICS = Object.freeze({
  sun: Object.freeze({ movement: 1, traction: 1, ballRoll: 1, slide: 1 }),
  rain: Object.freeze({ movement: 0.97, traction: 0.76, ballRoll: 0.76, slide: 1.13 }),
  snow: Object.freeze({ movement: 0.91, traction: 0.66, ballRoll: 1.58, slide: 1.18 })
});

const GRASS_PHYSICS = Object.freeze({
  short: Object.freeze({ movement: 1.035, traction: 1.06, ballRoll: 0.82, slide: 1 }),
  normal: Object.freeze({ movement: 1, traction: 1, ballRoll: 1, slide: 1 }),
  long: Object.freeze({ movement: 0.91, traction: 0.84, ballRoll: 1.4, slide: 0.9 })
});

/** Normaliza valores externos antes de passá-los à interface ou à simulação. */
export function normalizeMatchConditions(value = {}) {
  const weatherValue = String(value.weather || DEFAULT_MATCH_CONDITIONS.weather).toLowerCase();
  const weather = ['rain', 'rainy', 'chuva'].includes(weatherValue) ? 'rain'
    : ['snow', 'snowy', 'neve'].includes(weatherValue) ? 'snow'
      : 'sun';
  const grassValue = String(value.grassLevel ?? value.grass ?? DEFAULT_MATCH_CONDITIONS.grassLevel).toLowerCase();
  const grassLevel = ['short', 'low', 'curta', '1'].includes(grassValue) ? 'short'
    : ['long', 'high', 'alta', 'longa', '3'].includes(grassValue) ? 'long'
      : 'normal';
  const ballValue = String(value.ballStyle ?? value.ball ?? DEFAULT_MATCH_CONDITIONS.ballStyle).toLowerCase();
  const ballStyle = ['orange', 'laranja'].includes(ballValue) ? 'orange'
    : ['red', 'vermelha', 'vermelho'].includes(ballValue) ? 'red'
      : 'original';
  return { weather, grassLevel, ballStyle };
}

/** Multiplicadores usados de verdade no deslocamento e no rolamento da bola. */
export function matchConditionEffects(value = {}) {
  const conditions = normalizeMatchConditions(value);
  const weather = WEATHER_PHYSICS[conditions.weather];
  const grass = GRASS_PHYSICS[conditions.grassLevel];
  return {
    movement: weather.movement * grass.movement,
    traction: weather.traction * grass.traction,
    ballRoll: weather.ballRoll * grass.ballRoll,
    slide: weather.slide * grass.slide
  };
}

export function matchConditionsLabel(value = {}) {
  const conditions = normalizeMatchConditions(value);
  const weather = WEATHER_OPTIONS.find(option => option.id === conditions.weather)?.label || 'Sol';
  const grass = GRASS_LEVELS.find(level => level.id === conditions.grassLevel)?.label || 'Normal';
  const ball = BALL_STYLES.find(style => style.id === conditions.ballStyle)?.label || 'Branca';
  return `${weather} · Grama ${grass.toLowerCase()} · Bola ${ball.toLowerCase()}`;
}
