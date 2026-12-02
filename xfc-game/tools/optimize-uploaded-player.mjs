// Mobile derivative for owner-supplied static players. Run before rigging.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, weld, simplify } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import { createCanvas, loadImage } from '@napi-rs/canvas';

const [, , input, output, ratioText = '0.3'] = process.argv;
const ratio = Number(ratioText);
if (!input || !output || !(ratio > 0 && ratio <= 1)) {
  throw new Error('uso: node tools/optimize-uploaded-player.mjs entrada.glb saida.glb proporcao');
}
await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const document = await io.read(input);
for (const texture of document.getRoot().listTextures()) {
  const bytes = texture.getImage();
  if (!bytes) continue;
  const image = await loadImage(bytes);
  if (Math.max(image.width, image.height) <= 1024) continue;
  const scale = Math.min(1024 / image.width, 1024 / image.height);
  const canvas = createCanvas(Math.round(image.width * scale), Math.round(image.height * scale));
  canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
  texture.setImage(canvas.toBuffer('image/jpeg', 88)).setMimeType('image/jpeg');
}
await document.transform(
  prune(), dedup(), weld(),
  simplify({ simplifier: MeshoptSimplifier, ratio, error: 0.006 }),
  prune()
);
await io.write(output, document);
console.log(`Jogador móvel gerado: ${output}`);
