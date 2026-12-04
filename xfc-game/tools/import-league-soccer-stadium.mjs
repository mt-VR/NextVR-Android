// Converts the Apache-2.0 League-Soccer ASE stadium to an embedded mobile GLB.
// Usage: node tools/import-league-soccer-stadium.mjs source.ase league-data-root output.glb
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune } from '@gltf-transform/functions';
import { createCanvas, loadImage } from '@napi-rs/canvas';

const [, , asePath, dataRoot, output] = process.argv;
if (!asePath || !dataRoot || !output) throw new Error('uso: import-league-soccer-stadium.mjs stadium.ase data-root output.glb');
const source = await readFile(asePath, 'utf8');

function blocksAfter(token, text = source) {
  const blocks = [];
  let cursor = 0;
  while ((cursor = text.indexOf(token, cursor)) >= 0) {
    const brace = text.indexOf('{', cursor + token.length);
    if (brace < 0) break;
    let depth = 1, end = brace + 1;
    while (end < text.length && depth) {
      if (text[end] === '{') depth += 1;
      else if (text[end] === '}') depth -= 1;
      end += 1;
    }
    blocks.push(text.slice(cursor, end));
    cursor = end;
  }
  return blocks;
}

const document = new Document();
const buffer = document.createBuffer('league-soccer-stadium-buffer');
const scene = document.createScene('League Soccer Stadium');
const materialBlocks = blocksAfter('*MATERIAL ', source.slice(0, source.indexOf('*GEOMOBJECT')));
const materials = [];
for (let index = 0; index < materialBlocks.length; index += 1) {
  const block = materialBlocks[index];
  const name = block.match(/\*MATERIAL_NAME\s+"([^"]+)"/)?.[1] || `material-${index}`;
  const diffuse = block.match(/\*MATERIAL_DIFFUSE\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)/)?.slice(1).map(Number) || [.6, .6, .6];
  const material = document.createMaterial(name).setBaseColorFactor([...diffuse, 1]).setRoughnessFactor(.88).setMetallicFactor(0);
  const bitmap = block.match(/\*BITMAP\s+"([^"]+)"/)?.[1];
  if (bitmap) {
    const relative = bitmap.replace(/\\/g, '/').replace(/^.*?media\//i, 'media/');
    try {
      const bytes = await readFile(path.join(dataRoot, relative));
      const image = await loadImage(bytes);
      const max = 512, scale = Math.min(1, max / Math.max(image.width, image.height));
      const canvas = createCanvas(Math.max(1, Math.round(image.width * scale)), Math.max(1, Math.round(image.height * scale)));
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
      const texture = document.createTexture(path.basename(relative)).setImage(canvas.toBuffer('image/jpeg', 82)).setMimeType('image/jpeg');
      material.setBaseColorTexture(texture).setBaseColorFactor([1, 1, 1, 1]);
    } catch { /* diffuse factor is the offline-safe fallback */ }
  }
  materials[index] = material;
}

function vec3(text, pattern) {
  const map = new Map();
  for (const match of text.matchAll(pattern)) map.set(Number(match[1]), [Number(match[2]), Number(match[3]), Number(match[4])]);
  return map;
}
function vec2(text, pattern) {
  const map = new Map();
  for (const match of text.matchAll(pattern)) map.set(Number(match[1]), [Number(match[2]), 1 - Number(match[3])]);
  return map;
}

let triangles = 0;
for (const objectBlock of blocksAfter('*GEOMOBJECT')) {
  const name = objectBlock.match(/\*NODE_NAME\s+"([^"]+)"/)?.[1] || 'stadium-part';
  const materialIndex = Number(objectBlock.match(/\*MATERIAL_REF\s+(\d+)/)?.[1] || 0);
  const vertices = vec3(objectBlock, /\*MESH_VERTEX\s+(\d+)\s+([-\d.eE]+)\s+([-\d.eE]+)\s+([-\d.eE]+)/g);
  const textureVertices = vec2(objectBlock, /\*MESH_TVERT\s+(\d+)\s+([-\d.eE]+)\s+([-\d.eE]+)\s+[-\d.eE]+/g);
  const textureFaces = new Map();
  for (const match of objectBlock.matchAll(/\*MESH_TFACE\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)/g)) {
    textureFaces.set(Number(match[1]), [Number(match[2]), Number(match[3]), Number(match[4])]);
  }
  const positions = [], uvs = [], normals = [];
  for (const match of objectBlock.matchAll(/\*MESH_FACE\s+(\d+):\s+A:\s*(\d+)\s+B:\s*(\d+)\s+C:\s*(\d+)/g)) {
    const faceIndex = Number(match[1]);
    const ids = [Number(match[2]), Number(match[4]), Number(match[3])]; // handedness: ASE Z-up -> XFC Y-up
    const tids = textureFaces.get(faceIndex) || ids;
    const points = ids.map(id => vertices.get(id));
    if (points.some(point => !point)) continue;
    const converted = points.map(([x, y, z]) => [x, z, y]);
    const a = converted[0], b = converted[1], c = converted[2];
    const ab = [b[0]-a[0], b[1]-a[1], b[2]-a[2]], ac = [c[0]-a[0], c[1]-a[1], c[2]-a[2]];
    const normal = [ab[1]*ac[2]-ab[2]*ac[1], ab[2]*ac[0]-ab[0]*ac[2], ab[0]*ac[1]-ab[1]*ac[0]];
    const length = Math.hypot(...normal) || 1;
    normal[0] /= length; normal[1] /= length; normal[2] /= length;
    for (let slot = 0; slot < 3; slot += 1) {
      positions.push(...converted[slot]); normals.push(...normal);
      const uv = textureVertices.get(tids[[0, 2, 1][slot]]) || [0, 0]; uvs.push(...uv);
    }
    triangles += 1;
  }
  if (!positions.length) continue;
  const primitive = document.createPrimitive()
    .setAttribute('POSITION', document.createAccessor(`${name}-position`).setType('VEC3').setArray(new Float32Array(positions)).setBuffer(buffer))
    .setAttribute('NORMAL', document.createAccessor(`${name}-normal`).setType('VEC3').setArray(new Float32Array(normals)).setBuffer(buffer))
    .setAttribute('TEXCOORD_0', document.createAccessor(`${name}-uv`).setType('VEC2').setArray(new Float32Array(uvs)).setBuffer(buffer))
    .setMaterial(materials[materialIndex] || materials[0]);
  const mesh = document.createMesh(name).addPrimitive(primitive);
  scene.addChild(document.createNode(name).setMesh(mesh));
}

document.getRoot().setExtras({
  source: 'haahaaahhaah-crypto/League-Soccer (fork of awest813/League-Soccer)',
  license: 'Apache-2.0', sourceFile: 'data/media/objects/stadiums/test/test.ase',
  conversion: 'ASE Z-up converted to glTF Y-up; textures resized to 512px JPEG'
});
await document.transform(dedup(), prune());
await new NodeIO().registerExtensions(ALL_EXTENSIONS).write(output, document);
console.log(`League Soccer stadium: ${triangles} triangles -> ${output}`);
