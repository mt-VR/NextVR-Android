import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { loadImage } from '@napi-rs/canvas';

import { BALL_STYLES } from '../xfc-game/src/match3d/conditions.js';

const MODEL = 'xfc-game/assets/players/models/al-rihla-white-mobile.glb';

test('Al Rihla otimizada é a bola branca e cabe no orçamento móvel', async () => {
  const document = await new NodeIO().registerExtensions(ALL_EXTENSIONS).read(MODEL);
  const root = document.getRoot();
  let triangles = 0;
  for (const mesh of root.listMeshes()) {
    for (const primitive of mesh.listPrimitives()) {
      const position = primitive.getAttribute('POSITION');
      const indices = primitive.getIndices();
      triangles += Math.floor((indices?.getCount() || position?.getCount() || 0) / 3);
    }
  }
  assert.ok(triangles > 1000 && triangles <= 9000, `triângulos móveis: ${triangles}`);
  for (const texture of root.listTextures()) {
    const image = await loadImage(texture.getImage());
    assert.ok(image.width <= 1024 && image.height <= 1024, `${image.width}x${image.height}`);
  }
  assert.deepEqual(BALL_STYLES[0], { id: 'original', label: 'Branca', detail: 'Al Rihla 2022' });
});

test('modelo branco é camada visual e não altera o raio físico da bola', async () => {
  const source = await readFile('xfc-game/src/match3d/ball.js', 'utf8');
  assert.match(source, /AL_RIHLA_WHITE_MODEL\s*=\s*'assets\/players\/models\/al-rihla-white-mobile\.glb'/);
  assert.match(source, /\(BALL\.radius \* 2\) \/ diameter/);
  assert.match(source, /ballStyle === 'original' && Boolean\(whiteVisual\)/);
  assert.match(source, /whiteModelTriangles = 8784/);
  assert.match(source, /if \(ballStyle === 'original'\) ensureWhiteVisual\(\)/);
  const screen = await readFile('xfc-game/src/screens/match-config.js', 'utf8');
  assert.match(screen, /original: 'Branca — Al Rihla'/);
});
