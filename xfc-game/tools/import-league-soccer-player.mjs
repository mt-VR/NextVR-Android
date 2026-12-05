// Converts League-Soccer's Apache-2.0 segmented player and native .anim files
// into one embedded, mobile GLB. Geometry stays rigidly attached to its source
// joints, matching the original engine's articulated player implementation.
// Usage: node tools/import-league-soccer-player.mjs league-data-root output.glb
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { Matrix4, Quaternion } from 'three';

const [, , dataRoot, output] = process.argv;
if (!dataRoot || !output) throw new Error('uso: import-league-soccer-player.mjs league-data-root output.glb');
const playerRoot = path.join(dataRoot, 'media/objects/players');
const document = new Document();
const buffer = document.createBuffer('league-soccer-player-buffer');
const scene = document.createScene('League Soccer Player');

function blocksAfter(token, text) {
  const blocks = []; let cursor = 0;
  while ((cursor = text.indexOf(token, cursor)) >= 0) {
    const brace = text.indexOf('{', cursor + token.length); if (brace < 0) break;
    let depth = 1, end = brace + 1;
    while (end < text.length && depth) { if (text[end] === '{') depth++; else if (text[end] === '}') depth--; end++; }
    blocks.push(text.slice(cursor, end)); cursor = end;
  }
  return blocks;
}
const convertPosition = ([x, y, z]) => [x, z, y];
const basis = new Matrix4().set(1,0,0,0, 0,0,1,0, 0,1,0,0, 0,0,0,1);
function convertQuaternion(values) {
  const rotation = new Matrix4().makeRotationFromQuaternion(new Quaternion(...values));
  rotation.premultiply(basis).multiply(basis); // reflection basis is its own inverse
  const q = new Quaternion().setFromRotationMatrix(rotation).normalize();
  return [q.x, q.y, q.z, q.w];
}
function axisAngle(text) {
  const [degrees, x, y, z] = text.split(',').map(Number);
  if (!degrees || Math.hypot(x, y, z) < 1e-5) return [0, 0, 0, 1];
  const half = degrees * Math.PI / 360, size = Math.hypot(x, y, z);
  return convertQuaternion([x / size * Math.sin(half), y / size * Math.sin(half), z / size * Math.sin(half), Math.cos(half)]);
}

const specs = {
  // O original encara -Y; após Y-up isso vira -Z. O XFC encara +Z.
  player: { parent: null, position: [0,0,0], rotation: [0,1,0,0] },
  body: { parent: 'player', position: [0,0,.96], rotation: axisAngle('0,0,0,0'), file: 'pelvis.ase' },
  middle: { parent: 'body', position: [0,0,.15], rotation: axisAngle('0,0,0,0'), file: 'trunk.ase' },
  neck: { parent: 'middle', position: [0,-.03,.5], rotation: axisAngle('0,0,0,0'), file: 'head.ase' },
  left_shoulder: { parent: 'middle', position: [.16,-.01,.48], rotation: axisAngle('10,0,-1,0'), file: 'upperarm.ase' },
  left_elbow: { parent: 'left_shoulder', position: [-.01,0,-.33], rotation: axisAngle('-6,0,-1,0'), file: 'lowerarm.ase' },
  right_shoulder: { parent: 'middle', position: [-.16,-.01,.48], rotation: axisAngle('10,0,1,0'), file: 'upperarm.ase' },
  right_elbow: { parent: 'right_shoulder', position: [.01,0,-.33], rotation: axisAngle('-6,0,1,0'), file: 'lowerarm.ase' },
  left_thigh: { parent: 'body', position: [.087,0,-.01], rotation: axisAngle('2,0,-1,0'), file: 'upperleg.ase' },
  left_knee: { parent: 'left_thigh', position: [0,0,-.42], rotation: axisAngle('-2,0,-1,0'), file: 'lowerleg.ase' },
  left_ankle: { parent: 'left_knee', position: [0,-.04,-.44], rotation: axisAngle('0,0,0,0'), file: 'foot.ase' },
  right_thigh: { parent: 'body', position: [-.087,0,-.01], rotation: axisAngle('2,0,1,0'), file: 'upperleg.ase' },
  right_knee: { parent: 'right_thigh', position: [0,0,-.42], rotation: axisAngle('-2,0,1,0'), file: 'lowerleg.ase' },
  right_ankle: { parent: 'right_knee', position: [0,-.04,-.44], rotation: axisAngle('0,0,0,0'), file: 'foot.ase' }
};
const nodes = new Map();
for (const [name, spec] of Object.entries(specs)) {
  nodes.set(name, document.createNode(name).setTranslation(convertPosition(spec.position)).setRotation(spec.rotation));
}
for (const [name, spec] of Object.entries(specs)) {
  if (spec.parent) nodes.get(spec.parent).addChild(nodes.get(name)); else scene.addChild(nodes.get(name));
}
// Mark the articulated hierarchy as joints. A hidden zero-area skinned primitive
// causes GLTFLoader to instantiate Bone objects; visible part meshes remain rigid
// children, exactly as in League-Soccer.
const skin = document.createSkin('League Soccer articulated rig').setSkeleton(nodes.get('player'));
for (const node of nodes.values()) skin.addJoint(node);
const dummy = document.createPrimitive()
  .setAttribute('POSITION', document.createAccessor('rig-marker-position').setType('VEC3').setArray(new Float32Array(9)).setBuffer(buffer))
  .setAttribute('JOINTS_0', document.createAccessor('rig-marker-joints').setType('VEC4').setArray(new Uint16Array(12)).setBuffer(buffer))
  .setAttribute('WEIGHTS_0', document.createAccessor('rig-marker-weights').setType('VEC4').setArray(new Float32Array([1,0,0,0, 1,0,0,0, 1,0,0,0])).setBuffer(buffer));
nodes.get('player').addChild(document.createNode('league-rig-marker').setMesh(document.createMesh('league-rig-marker').addPrimitive(dummy)).setSkin(skin));

const textureCache = new Map();
async function textureFor(bitmap) {
  let relative = bitmap.replace(/\\/g, '/').replace(/^.*?media\//i, 'media/');
  let full = path.join(dataRoot, relative);
  try { await readFile(full); } catch {
    relative = relative.replace('/players/skin.jpg', '/players/textures/skin.jpg'); full = path.join(dataRoot, relative);
  }
  if (textureCache.has(full)) return textureCache.get(full);
  try {
    const image = await loadImage(await readFile(full));
    const max = 512, scale = Math.min(1, max / Math.max(image.width, image.height));
    const canvas = createCanvas(Math.max(1, Math.round(image.width * scale)), Math.max(1, Math.round(image.height * scale)));
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    const texture = document.createTexture(path.basename(relative)).setImage(canvas.toBuffer('image/jpeg', 86)).setMimeType('image/jpeg');
    textureCache.set(full, texture); return texture;
  } catch (error) {
    console.warn(`League-Soccer texture unavailable: ${full}: ${error.message}`);
    return null;
  }
}
const makePartMaterial = async (name, relative, color = [1,1,1,1]) => {
  const material = document.createMaterial(name).setBaseColorFactor(color).setRoughnessFactor(.88).setMetallicFactor(0);
  const texture = relative ? await textureFor(`media/objects/players/${relative}`) : null;
  if (texture) material.setBaseColorTexture(texture);
  return material;
};
const partMaterials = {
  skin: await makePartMaterial('league-skin', 'textures/skin.jpg'),
  kit: await makePartMaterial('league-kit', 'textures/kit_template.png'),
  shoe: await makePartMaterial('league-shoe', 'textures/shoe.jpg'),
  sole: await makePartMaterial('league-shoe-sole', 'textures/shoe_sole.jpg'),
  hair: await makePartMaterial('league-hair', null, [.055,.035,.025,1])
};
function materialForPart(name) {
  if (/shirt|trunks|sock/i.test(name)) return partMaterials.kit;
  if (/sole|plane/i.test(name)) return partMaterials.sole;
  if (/shoe/i.test(name)) return partMaterials.shoe;
  if (/hair/i.test(name)) return partMaterials.hair;
  return partMaterials.skin;
}

function indexed(text, regex, size) {
  const values = new Map();
  for (const match of text.matchAll(regex)) values.set(Number(match[1]), Array.from({length:size}, (_, i) => Number(match[i + 2])));
  return values;
}
let triangles = 0;
async function attachAse(node, filename) {
  const source = await readFile(path.join(playerRoot, 'models', filename), 'utf8');
  for (const block of blocksAfter('*GEOMOBJECT', source)) {
    const meshName = block.match(/\*NODE_NAME\s+"([^"]+)"/)?.[1] || filename;
    const vertices = indexed(block, /\*MESH_VERTEX\s+(\d+)\s+([-\d.eE]+)\s+([-\d.eE]+)\s+([-\d.eE]+)/g, 3);
    const tverts = indexed(block, /\*MESH_TVERT\s+(\d+)\s+([-\d.eE]+)\s+([-\d.eE]+)\s+[-\d.eE]+/g, 2);
    const tfaces = indexed(block, /\*MESH_TFACE\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)/g, 3);
    const positions = [], normals = [], uvs = [];
    for (const match of block.matchAll(/\*MESH_FACE\s+(\d+):\s+A:\s*(\d+)\s+B:\s*(\d+)\s+C:\s*(\d+)/g)) {
      const face = Number(match[1]), ids = [Number(match[2]),Number(match[4]),Number(match[3])], tids = tfaces.get(face) || ids;
      const points = ids.map(id => convertPosition(vertices.get(id))); if (points.some(p => !p)) continue;
      const [a,b,c] = points, ab=[b[0]-a[0],b[1]-a[1],b[2]-a[2]], ac=[c[0]-a[0],c[1]-a[1],c[2]-a[2]];
      const normal=[ab[1]*ac[2]-ab[2]*ac[1],ab[2]*ac[0]-ab[0]*ac[2],ab[0]*ac[1]-ab[1]*ac[0]], len=Math.hypot(...normal)||1;
      for(let s=0;s<3;s++){positions.push(...points[s]);normals.push(normal[0]/len,normal[1]/len,normal[2]/len);const uv=tverts.get(tids[[0,2,1][s]])||[0,0];uvs.push(uv[0],1-uv[1]);}
      triangles++;
    }
    if (!positions.length) continue;
    const primitive=document.createPrimitive()
      .setAttribute('POSITION',document.createAccessor(`${node.getName()}-${meshName}-pos`).setType('VEC3').setArray(new Float32Array(positions)).setBuffer(buffer))
      .setAttribute('NORMAL',document.createAccessor(`${node.getName()}-${meshName}-normal`).setType('VEC3').setArray(new Float32Array(normals)).setBuffer(buffer))
      .setAttribute('TEXCOORD_0',document.createAccessor(`${node.getName()}-${meshName}-uv`).setType('VEC2').setArray(new Float32Array(uvs)).setBuffer(buffer))
      .setMaterial(materialForPart(meshName));
    node.addChild(document.createNode(`${node.getName()}-${meshName}`).setMesh(document.createMesh(`${node.getName()}-${meshName}`).addPrimitive(primitive)));
  }
}
for (const [name, spec] of Object.entries(specs)) if (spec.file) await attachAse(nodes.get(name), spec.file);

const clips = {
  // Locomoção nativa. O XFC controla a posição no campo, mas as articulações,
  // apoios e contrabalanço vêm integralmente dos .anim do League-Soccer.
  idle: 'movement/idle/000_idlelevel1.anim',
  jog: 'ballcontrol/walk/000.anim',
  run: 'ballcontrol/sprint/000.anim',
  // Ações de futebol escolhidas por intenção, em vez de reaproveitar rotações
  // Mixamo/procedurais incompatíveis com os eixos deste esqueleto segmentado.
  pass: 'pass/walk/000_short.anim',
  shot: 'shot/walk/010_short.anim',
  header: 'pass/idle/nonbase/000_header.anim',
  throwIn: 'pass/idle/special/000_throw.anim',
  catch: 'deflect/idle/000_high_holdball.anim',
  dive: 'deflect/sprint/000_ground_holdball.anim',
  celebrate: 'celebration/happy_normal/000.anim',
  miss: 'celebration/sad_normal/000.anim',
  jump: 'interfere/idle/000_header_jump.anim',
  slide: 'sliding/sprint/000.anim',
  fall: 'trip/trip_t3/sprint/000.anim',
  recover: 'movement_special/idle/special/000_stand_up_from_back.anim'
};
for (const [alias, relative] of Object.entries(clips)) {
  const text = await readFile(path.join(dataRoot, 'media/animations', relative), 'utf8');
  const animation = document.createAnimation(alias);
  for (const line of text.split(/\r?\n/)) {
    if (!line || line.startsWith('<')) continue;
    const fields = line.split(','), node = nodes.get(fields.shift()); if (!node) continue;
    const stride = node.getName() === 'player' ? 4 : 5, times = [], values = [];
    for (let i=0;i+stride-1<fields.length;i+=stride) {
      times.push(Number(fields[i])*.01);
      if (stride===4) {
        const converted = convertPosition([Number(fields[i+1]),Number(fields[i+2]),Number(fields[i+3])]);
        // XFC owns world locomotion/collisions. Keep only League-Soccer's
        // vertical body motion so native root motion cannot move a player twice.
        values.push(0, converted[1], 0);
      } else values.push(...convertQuaternion([Number(fields[i+1]),Number(fields[i+2]),Number(fields[i+3]),Number(fields[i+4])]));
    }
    if (!times.length) continue;
    const pathName=stride===4?'translation':'rotation';
    const sampler=document.createAnimationSampler(`${alias}-${node.getName()}-sampler`)
      .setInput(document.createAccessor(`${alias}-${node.getName()}-time`).setType('SCALAR').setArray(new Float32Array(times)).setBuffer(buffer))
      .setOutput(document.createAccessor(`${alias}-${node.getName()}-value`).setType(stride===4?'VEC3':'VEC4').setArray(new Float32Array(values)).setBuffer(buffer))
      .setInterpolation('LINEAR');
    animation.addSampler(sampler).addChannel(document.createAnimationChannel(`${alias}-${node.getName()}-channel`).setSampler(sampler).setTargetNode(node).setTargetPath(pathName));
  }
}
document.getRoot().setExtras({source:'haahaaahhaah-crypto/League-Soccer (fork of awest813/League-Soccer)',license:'Apache-2.0',conversion:'Segmented ASE player and native .anim clips converted Z-up to glTF Y-up'});
await new NodeIO().registerExtensions(ALL_EXTENSIONS).write(output,document);
console.log(`League-Soccer player: ${triangles} triangles, ${Object.keys(clips).length} clips -> ${output}`);
