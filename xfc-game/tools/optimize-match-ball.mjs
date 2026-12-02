// Cria a variante móvel da bola importada sem alterar o GLB original.
// Reduz malha e mapas 2K; a escala regulamentar é aplicada no runtime.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, weld, simplify } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import { createCanvas, loadImage } from '@napi-rs/canvas';

const [, , input, output] = process.argv;
if (!input || !output) {
  throw new Error('uso: node tools/optimize-match-ball.mjs entrada.glb saida.glb');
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
  const width = Math.max(1, Math.round(image.width * scale));
  const height = Math.max(1, Math.round(image.height * scale));
  const canvas = createCanvas(width, height);
  const context = canvas.getContext('2d');
  context.drawImage(image, 0, 0, width, height);
  texture.setImage(canvas.toBuffer('image/png')).setMimeType('image/png');
}

await document.transform(
  prune(),
  dedup(),
  weld(),
  simplify({ simplifier: MeshoptSimplifier, ratio: 0.12, error: 0.005 }),
  prune()
);
await io.write(output, document);
console.log(`Bola móvel gerada: ${output}`);
