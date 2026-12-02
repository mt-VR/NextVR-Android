import test from 'node:test';
import assert from 'node:assert/strict';

import { drivePlayer, PLAYER_MOTION } from '../xfc-game/src/match3d/movement.js';
import { PITCH } from '../xfc-game/src/match3d/constants.js';

const athlete = (overrides = {}) => ({ x: 0, z: 0, vx: 0, vz: 0, ...overrides });

function simulate(fps, seconds, input = { x: 1, z: 0 }, speed = 7.45) {
  const player = athlete();
  for (let frame = 0; frame < fps * seconds; frame += 1) {
    drivePlayer(player, input.x, input.z, 1 / fps, speed);
  }
  return player;
}

test('controle direto acelera progressivamente e produz a mesma corrida em 30/60/90 Hz', () => {
  const at30 = simulate(30, 1);
  const at60 = simulate(60, 1);
  const at90 = simulate(90, 1);
  assert.ok(at60.vx > 7.3 && at60.vx <= 7.45);
  assert.ok(at60.x > 3.8 && at60.x < 5.2, `distância acelerada: ${at60.x}`);
  assert.ok(Math.abs(at30.x - at60.x) < 0.08, `${at30.x} vs ${at60.x}`);
  assert.ok(Math.abs(at90.x - at60.x) < 0.08, `${at90.x} vs ${at60.x}`);
});

test('soltar o analógico desacelera pela física e termina sem deriva lateral', () => {
  const player = simulate(60, 0.8, { x: 0.8, z: 0.6 }, 7.45);
  const before = Math.hypot(player.vx, player.vz);
  for (let frame = 0; frame < 60; frame += 1) drivePlayer(player, 0, 0, 1 / 60, 7.45);
  assert.ok(before > 5);
  assert.equal(player.vx, 0);
  assert.equal(player.vz, 0);
});

test('inversão e giro em velocidade plantam o pé antes de trocar a direção', () => {
  const reverse = athlete({ vx: 7.2 });
  drivePlayer(reverse, -1, 0, 0.1, 7.45);
  assert.ok(reverse.vx > 0, `não pode inverter em um quadro: ${reverse.vx}`);

  const turn = athlete({ vx: 7.2 });
  drivePlayer(turn, 0, 1, 0.1, 7.45);
  assert.ok(turn.vx > 4.5, `conserva momento na curva: ${turn.vx}`);
  assert.ok(turn.vz > 0 && turn.vz < 2, `entra progressivamente na curva: ${turn.vz}`);
});

test('limite do campo cancela velocidade para fora em vez de deslizar invisivelmente', () => {
  const player = athlete({ x: PITCH.halfLength + 1.19, vx: 6 });
  drivePlayer(player, 1, 0, 0.1, 7.45);
  assert.equal(player.x, PITCH.halfLength + 1.2);
  assert.equal(player.vx, 0);
});

test('perfil cinemático mantém constantes reais e passo interno econômico', () => {
  assert.ok(PLAYER_MOTION.acceleration > 0 && PLAYER_MOTION.braking > PLAYER_MOTION.acceleration);
  assert.equal(PLAYER_MOTION.maxStep, 1 / 60);
});
