import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';

const MODELS = [
  ['low-poly-uploaded', 'xfc-game/assets/players/models/low-poly-player-mobile-rigged.glb']
];

test('o Low Poly tem derivada móvel rigada e animada', async () => {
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
    let handInfluences = 0;
    for (const node of root.listNodes()) {
      if (!node.getMesh() || !node.getSkin()) continue;
      const joints = node.getSkin().listJoints();
      for (const primitive of node.getMesh().listPrimitives()) {
        const indices = primitive.getAttribute('JOINTS_0'), weights = primitive.getAttribute('WEIGHTS_0');
        for (let vertex = 0; vertex < indices.getCount(); vertex += 1) {
          const joint = [], weight = [];
          indices.getElement(vertex, joint); weights.getElement(vertex, weight);
          for (let slot = 0; slot < 4; slot += 1) {
            if (weight[slot] > 0.1 && /Hand$/.test(joints[joint[slot]]?.getName() || '')) handInfluences += 1;
          }
        }
      }
    }
    assert.ok(handInfluences > 300, `braços naturais: mãos pertencem aos braços, não às pernas (${handInfluences})`);
    if (id === 'low-poly-uploaded') {
      let minX = Infinity, maxX = -Infinity;
      for (const mesh of root.listMeshes()) for (const primitive of mesh.listPrimitives()) {
        const positions = primitive.getAttribute('POSITION');
        minX = Math.min(minX, positions.getMin([])[0]); maxX = Math.max(maxX, positions.getMax([])[0]);
      }
      assert.ok(maxX - minX < 0.8, `Low Poly saiu da pose T para a pose em pé: ${maxX - minX} m`);
    }
    for (const texture of root.listTextures()) {
      const [width, height] = texture.getSize();
      assert.ok(width <= 1024 && height <= 1024, `${id}: textura ${width}x${height}`);
    }
  }
});

test('a malha Low Poly deforma quando o esqueleto anima', async () => {
  globalThis.self = globalThis;
  globalThis.createImageBitmap = async () => ({ width: 1, height: 1, close() {} });
  const [{ GLTFLoader }, { Vector3 }] = await Promise.all([
    import('../xfc-game/vendor/GLTFLoader.js'),
    import('../xfc-game/vendor/three.module.min.js')
  ]);
  for (const [id, path] of MODELS) {
    const bytes = await readFile(path);
    const data = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
    const gltf = await new Promise((resolve, reject) => new GLTFLoader().parse(data, '', resolve, reject));
    let mesh = null, thigh = null;
    gltf.scene.traverse(object => {
      if (!mesh && object.isSkinnedMesh) mesh = object;
      if (!thigh && object.isBone && object.name.endsWith('LeftUpLeg')) thigh = object;
    });
    assert.ok(mesh && thigh, `${id}: malha e coxa ligadas`);
    const positions = mesh.geometry.getAttribute('position');
    let vertex = 0;
    for (let i = 0; i < positions.count; i += 1) {
      if (positions.getY(i) < 0.8 && positions.getX(i) > 0.05) { vertex = i; break; }
    }
    gltf.scene.updateMatrixWorld(true);
    const before = mesh.getVertexPosition(vertex, new Vector3());
    thigh.rotation.x = 0.65;
    gltf.scene.updateMatrixWorld(true);
    const after = mesh.getVertexPosition(vertex, new Vector3());
    assert.ok(before.distanceTo(after) > 0.08, `${id}: perna realmente deforma, não desliza em pose fixa`);
  }
});

test('o jogador móvel do OpenPitchbox preserva rig e animações selecionadas', async () => {
  const document = await new NodeIO().registerExtensions(ALL_EXTENSIONS)
    .read('xfc-game/assets/players/models/openpitchbox-player-mobile.glb');
  const root = document.getRoot();
  assert.equal(root.listSkins().length, 1);
  assert.deepEqual(root.listAnimations().map(animation => animation.getName()).sort(),
    ['celebrate', 'fall', 'idle', 'jog', 'jump', 'recover', 'run', 'slide']);
  const hips = root.listNodes().find(node => node.getName() === 'mixamorigHips');
  const idle = root.listAnimations().find(animation => animation.getName() === 'idle');
  const hipsRotation = idle.listChannels().find(channel => channel.getTargetNode() === hips && channel.getTargetPath() === 'rotation');
  const values = hipsRotation.getSampler().getOutput().getArray();
  const rest = hips.getRotation();
  const dot = Math.abs(rest[0] * values[0] + rest[1] * values[1] + rest[2] * values[2] + rest[3] * values[3]);
  const angularDifference = 2 * Math.acos(Math.min(1, dot));
  assert.ok(angularDifference < 0.5, `retarget mantém o jogador em pé: ${angularDifference.toFixed(3)} rad`);
  for (const clipName of ['idle', 'jog', 'run']) {
    const clip = root.listAnimations().find(animation => animation.getName() === clipName);
    const channel = clip.listChannels().find(item => item.getTargetNode() === hips && item.getTargetPath() === 'rotation');
    const rotations = channel.getSampler().getOutput().getArray();
    let maximum = 0;
    for (let index = 0; index < rotations.length; index += 4) {
      const frameDot = Math.abs(rest[0] * rotations[index] + rest[1] * rotations[index + 1]
        + rest[2] * rotations[index + 2] + rest[3] * rotations[index + 3]);
      maximum = Math.max(maximum, 2 * Math.acos(Math.min(1, frameDot)));
    }
    assert.ok(maximum < 0.6, `${clipName} não deita o quadril: ${maximum.toFixed(3)} rad`);
  }
  let triangles = 0;
  for (const mesh of root.listMeshes()) for (const primitive of mesh.listPrimitives()) {
    triangles += Math.floor((primitive.getIndices()?.getCount() || primitive.getAttribute('POSITION').getCount()) / 3);
  }
  assert.ok(triangles <= 14500, `orçamento OpenPitchbox: ${triangles}`);
  for (const texture of root.listTextures()) {
    const [width, height] = texture.getSize();
    assert.ok(width <= 512 && height <= 512, `textura móvel: ${width}x${height}`);
  }
});

test('o jogador League-Soccer mantém o modelo segmentado e os clipes nativos', async () => {
  const document = await new NodeIO().registerExtensions(ALL_EXTENSIONS)
    .read('xfc-game/assets/players/models/league-soccer-player-mobile.glb');
  const root = document.getRoot();
  assert.equal(root.listSkins().length, 1, 'hierarquia articulada registrada como rig');
  assert.deepEqual(root.listAnimations().map(animation => animation.getName()).sort(),
    ['catch', 'celebrate', 'dive', 'fall', 'header', 'idle', 'jog', 'jump', 'miss',
      'pass', 'recover', 'run', 'shot', 'slide', 'throwIn']);
  assert.equal(root.getExtras().license, 'Apache-2.0');
  assert.ok(root.listNodes().some(node => node.getName() === 'left_knee'));
  assert.ok(root.listNodes().some(node => node.getName() === 'right_ankle'));
  let triangles = 0;
  for (const mesh of root.listMeshes()) for (const primitive of mesh.listPrimitives()) {
    triangles += Math.floor((primitive.getIndices()?.getCount() || primitive.getAttribute('POSITION').getCount()) / 3);
  }
  assert.ok(triangles > 4000 && triangles < 6000, `orçamento League-Soccer: ${triangles}`);
  assert.ok(root.listMaterials().some(material => material.getName() === 'league-kit' && material.getBaseColorTexture()));
  for (const texture of root.listTextures()) {
    const [width, height] = texture.getSize();
    assert.ok(width <= 512 && height <= 512, `textura móvel League-Soccer: ${width}x${height}`);
  }
  for (const animation of root.listAnimations().filter(item => ['jog', 'run'].includes(item.getName()))) {
    const rootTranslation = animation.listChannels().find(channel => channel.getTargetNode()?.getName() === 'player' && channel.getTargetPath() === 'translation');
    const values = rootTranslation.getSampler().getOutput().getArray();
    for (let index = 0; index < values.length; index += 3) {
      assert.equal(values[index], 0, 'sem root motion horizontal X');
      assert.equal(values[index + 2], 0, 'sem root motion horizontal Z');
    }
  }
});

test('a partida usa os jogadores e animações do League-Soccer, inclusive nos goleiros', async () => {
  const [models, match, android] = await Promise.all([
    readFile('xfc-game/src/match3d/models.js', 'utf8'),
    readFile('xfc-game/src/match3d/match.js', 'utf8'),
    readFile('xfc-game/android/app/build.gradle', 'utf8')
  ]);
  assert.match(models, /'league-soccer': 'assets\/players\/models\/league-soccer-player-mobile\.glb'/);
  assert.match(models, /openpitchbox: 'assets\/players\/models\/openpitchbox-player-mobile\.glb'/);
  assert.match(models, /'low-poly-uploaded': 'assets\/players\/models\/low-poly-player-mobile-rigged\.glb'/);
  assert.doesNotMatch(models, /yellow-player-mobile-rigged/);
  assert.match(models, /uploadedPacks\.get\(options\.modelVariant\) \|\| pack/);
  assert.match(models, /applyUploadedTeamKit\(model/);
  assert.match(models, /xfcKitZone/);
  assert.match(models, /float originalCloth = smoothstep/);
  const brandTool = await readFile('xfc-game/tools/remove-forgol-brand.mjs', 'utf8');
  assert.match(brandTool, /FORGOL removido; uniforme original preservado/);
  assert.match(brandTool, /if \(r > 70 && \(g > 45 \|\| b > 45\)\)/);
  assert.doesNotMatch(models, /xfcSecondary/);
  assert.match(models, /teamKitApplied = true/);
  assert.match(models, /if \(playerPack === pack\) athleticLimbs\(model\)/);
  assert.match(models, /const legGain=playerPack===pack\?1:\.74/);
  assert.match(models, /applyLeagueSoccerKit\(model/);
  assert.match(models, /sourceProject = 'League-Soccer'/);
  assert.match(models, /const nativeBindPose = nativeLocomotion/);
  assert.match(models, /bone\.quaternion\.copy\(bind\.quaternion\)/);
  assert.match(match, /modelVariant: 'league-soccer'/);
  assert.doesNotMatch(match, /modelVariant: 'low-poly-uploaded'/);
  assert.doesNotMatch(match, /yellow-uploaded/);
  assert.match(android, /exclude 'assets\/players\/models\/soccer_player_in_yellow_jersey\.glb'/);
});
