import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { FORMATION_433 } from '../xfc-game/src/match3d/constants.js';

test('pontas são espelhados pelo sentido de ataque, com RW no corredor direito', async () => {
  const rw = FORMATION_433.find(slot => slot.role === 'RW');
  const lw = FORMATION_433.find(slot => slot.role === 'LW');
  assert.ok(rw.z > 0);
  assert.ok(lw.z < 0);
  const match = await readFile('xfc-game/src/match3d/match.js', 'utf8');
  assert.match(match, /z: \(Number\.isFinite\(customPlan\.z\) \? customPlan\.z : rawBase\.z\) \* sign/);
});

test('cabelo League-Soccer é uma cobertura contínua clássica, sem cones ou espinhos', async () => {
  const source = await readFile('xfc-game/src/match3d/models.js', 'utf8');
  const start = source.indexOf('function applyLeagueSoccerHair');
  const end = source.indexOf('function addLeagueSoccerKitDetails', start);
  const hair = source.slice(start, end);
  assert.match(hair, /new THREE\.BufferGeometry/);
  assert.match(hair, /classicHairMaterial/);
  assert.match(hair, /rings=13/);
  assert.doesNotMatch(hair, /ConeGeometry|IcosahedronGeometry|CylinderGeometry|InstancedMesh/);
});

test('pose idle não articula as pernas e corta imediatamente a passada residual', async () => {
  const source = await readFile('xfc-game/src/match3d/models.js', 'utf8');
  assert.match(source, /const blend=value===0\?1:/);
  const idleStart = source.indexOf('// Vida em campo: parado');
  const idleEnd = source.indexOf('updateGesture(step)', idleStart);
  const idle = source.slice(idleStart, idleEnd);
  assert.doesNotMatch(idle, /leftUpLeg|rightUpLeg|leftLeg|rightLeg/);
});
