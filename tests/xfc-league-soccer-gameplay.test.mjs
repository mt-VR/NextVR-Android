import test from 'node:test';
import assert from 'node:assert/strict';
import {
  defensiveCoverTarget,
  mentalBall,
  offsideTrapTarget,
  supportForceTarget
} from '../xfc-game/src/match3d/league-soccer-gameplay.js';

const ball = { position: { x: 0, z: 0 }, velocity: { x: 10, z: -2 } };

test('imagem mental antecipa a bola sem alterar seu estado', () => {
  assert.deepEqual(mentalBall(ball, 0.2), { x: 2, z: -0.4 });
  assert.deepEqual(ball.position, { x: 0, z: 0 });
});

test('campo de apoio abre a linha de passe e dispara atacante', () => {
  const player = { x: 5, z: 2, active: true, tacticalBase: { role: 'ST' } };
  const owner = { x: 0, z: 0, active: true };
  const marker = { x: 6, z: 2, active: true };
  const target = supportForceTarget({
    player, base: { x: 8, z: 3, role: 'ST' }, owner,
    teammates: [player, owner], opponents: [marker], ball, attackSign: 1, makeRun: true
  });
  assert.ok(target.x > 10, `corrida ganha profundidade: ${target.x}`);
  assert.notEqual(target.z, 3, 'anti-ímã do marcador abre outro corredor');
});

test('cobertura defensiva coloca o zagueiro entre ameaça e finalização', () => {
  const base = { x: -12, z: 9 };
  const covered = defensiveCoverTarget({
    base, opponent: { x: -20, z: 5, vx: -2, vz: 0, hasBall: true }, ownGoalX: -60, role: 'CB'
  });
  assert.ok(covered.x < base.x, 'recua em direção ao ponto de chute');
  assert.ok(Math.abs(covered.z) < Math.abs(base.z), 'fecha o centro do gol');
});

test('linha de impedimento comprime suavemente sem teletransportar', () => {
  const target = { x: -27, z: 4 };
  const trapped = offsideTrapTarget({
    target,
    ball: { position: { x: -12, z: 0 }, velocity: { x: -3, z: 0 } },
    owner: { x: -18, z: 1, vx: -2 },
    opponents: [{ x: -29, z: 3, active: true }], ownGoalX: -60, halfLength: 60
  });
  assert.ok(trapped.x > target.x, `linha sobe: ${trapped.x}`);
  assert.ok(trapped.x - target.x <= 4, 'compressão permanece gradual');
});
