import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';

test('estádio móvel vem do League-Soccer e mantém o campo XFC livre', async () => {
  const document = await new NodeIO().registerExtensions(ALL_EXTENSIONS)
    .read('xfc-game/assets/stadiums/league-soccer-mobile.glb');
  const root = document.getRoot();
  let triangles = 0;
  for (const mesh of root.listMeshes()) for (const primitive of mesh.listPrimitives()) {
    triangles += Math.floor((primitive.getIndices()?.getCount() || primitive.getAttribute('POSITION').getCount()) / 3);
  }
  assert.ok(triangles > 8000 && triangles < 10000, `estádio: ${triangles} triângulos`);
  assert.equal(root.getExtras().license, 'Apache-2.0');
  for (const texture of root.listTextures()) {
    const [width, height] = texture.getSize();
    assert.ok(width <= 512 && height <= 512, `textura do estádio: ${width}x${height}`);
  }
  const [stadium, loader] = await Promise.all([
    readFile('xfc-game/src/match3d/stadium.js', 'utf8'),
    readFile('xfc-game/src/match3d/stadium-glb.js', 'utf8')
  ]);
  assert.match(stadium, /glb: 'assets\/stadiums\/league-soccer-mobile\.glb'/);
  assert.match(stadium, /hideMeshes: \['roundpitch'\]/);
  assert.match(stadium, /hideMeshPrefixes: \['ad'\]/);
  assert.match(stadium, /innerLength: 120, innerWidth: 80, exact: true/);
  assert.match(loader, /stadium\.preserveMaterials/);
  assert.match(loader, /hideMeshPrefixes/);
});

test('a migração altera jogador, animação, estádio e jogabilidade sem substituir a bola', async () => {
  const [match, models, ball] = await Promise.all([
    readFile('xfc-game/src/match3d/match.js', 'utf8'),
    readFile('xfc-game/src/match3d/models.js', 'utf8'),
    readFile('xfc-game/src/match3d/ball.js', 'utf8')
  ]);
  assert.match(match, /modelVariant: 'league-soccer'/);
  assert.match(models, /nativeLocomotion = playerPack\.id === 'openpitchbox' \|\| playerPack\.id === 'league-soccer'/);
  assert.match(ball, /al-rihla-white-mobile\.glb/);
  assert.doesNotMatch(ball, /OpenPitchbox|League.Soccer/i);
});
