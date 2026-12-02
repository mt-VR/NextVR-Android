import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';

const MODELS = [
  ['low-poly-uploaded', 'xfc-game/assets/players/models/low-poly-player-mobile-rigged.glb'],
  ['yellow-uploaded', 'xfc-game/assets/players/models/yellow-player-mobile-rigged.glb']
];

test('os dois jogadores enviados têm derivados móveis rigados e animados', async () => {
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  for (const [id, path] of MODELS) {
    const document = await io.read(path);
    const root = document.getRoot();
    assert.equal(root.listSkins().length, 1, `${id}: esqueleto`);
    const clips = root.listAnimations().map(clip => clip.getName());
    assert.deepEqual(clips, ['idle', 'walk', 'run', 'sprint'], `${id}: locomoção`);
    let triangles = 0;
    let minY = Infinity, maxY = -Infinity;
    for (const mesh of root.listMeshes()) {
      for (const primitive of mesh.listPrimitives()) {
        const positions = primitive.getAttribute('POSITION');
        assert.ok(primitive.getAttribute('JOINTS_0'), `${id}: juntas`);
        assert.ok(primitive.getAttribute('WEIGHTS_0'), `${id}: pesos`);
        triangles += Math.floor((primitive.getIndices()?.getCount() || positions.getCount()) / 3);
        const min = positions.getMin([]), max = positions.getMax([]);
        minY = Math.min(minY, min[1]); maxY = Math.max(maxY, max[1]);
      }
    }
    assert.ok(triangles <= 16000, `${id}: orçamento de ${triangles} triângulos`);
    assert.ok(Math.abs((maxY - minY) - 1.88) < 0.01, `${id}: altura regulamentada`);
    for (const texture of root.listTextures()) {
      const [width, height] = texture.getSize();
      assert.ok(width <= 1024 && height <= 1024, `${id}: textura ${width}x${height}`);
    }
  }
});

test('a partida mistura os dois modelos em cada equipe e preserva goleiros', async () => {
  const [models, match] = await Promise.all([
    readFile('xfc-game/src/match3d/models.js', 'utf8'),
    readFile('xfc-game/src/match3d/match.js', 'utf8')
  ]);
  assert.match(models, /'low-poly-uploaded': 'assets\/players\/models\/low-poly-player-mobile-rigged\.glb'/);
  assert.match(models, /'yellow-uploaded': 'assets\/players\/models\/yellow-player-mobile-rigged\.glb'/);
  assert.match(models, /uploadedPacks\.get\(options\.modelVariant\) \|\| pack/);
  assert.match(match, /modelVariant: isKeeper \? null : \(index % 2 \? 'low-poly-uploaded' : 'yellow-uploaded'\)/);
});
