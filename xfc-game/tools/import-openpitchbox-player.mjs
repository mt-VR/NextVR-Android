// Builds the mobile XFC player from the MIT OpenPitchbox Quaternius/CC0 pack.
// Body and source animations are copied without changing XFC's match ball.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune } from '@gltf-transform/functions';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { Quaternion } from 'three';

const [, , characterPath, ual1Path, ual2Path, output] = process.argv;
if (!output) throw new Error('uso: import-openpitchbox-player.mjs character.gltf UAL1.glb UAL2.glb output.glb');
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const target = await io.read(characterPath);
const targetRoot = target.getRoot();
const buffer = targetRoot.listBuffers()[0] || target.createBuffer('openpitchbox-player-buffer');
const nodes = new Map(targetRoot.listNodes().map(node => [node.getName(), node]));

const wanted = new Map([
  ['Idle_Loop', 'idle'],
  ['Jog_Fwd_Loop', 'jog'],
  ['Sprint_Loop', 'run'],
  ['Jump_Loop', 'jump'],
  ['Dance_Loop', 'celebrate'],
  ['Hit_Knockback', 'fall'],
  ['Slide_Loop', 'slide'],
  ['Slide_Exit', 'recover']
]);

function copyAccessor(source, name, transform = null) {
  const array = source.getArray();
  const copy = array.slice ? array.slice() : new array.constructor(array);
  if (transform) transform(copy);
  return target.createAccessor(name)
    .setType(source.getType())
    .setNormalized(source.getNormalized())
    .setArray(copy)
    .setBuffer(buffer);
}

function retargetTransform(path, sourceNode, targetNode) {
  if (path === 'rotation') {
    const sourceRest = new Quaternion(...sourceNode.getRotation());
    const targetRest = new Quaternion(...targetNode.getRotation());
    const correction = targetRest.clone().multiply(sourceRest.clone().invert());
    return array => {
      for (let i = 0; i < array.length; i += 4) {
        const pose = correction.clone().multiply(new Quaternion(array[i], array[i + 1], array[i + 2], array[i + 3])).normalize();
        array[i] = pose.x; array[i + 1] = pose.y; array[i + 2] = pose.z; array[i + 3] = pose.w;
      }
    };
  }
  if (path === 'translation') {
    const sourceRest = sourceNode.getTranslation();
    const targetRest = targetNode.getTranslation();
    return array => {
      for (let i = 0; i < array.length; i += 3) {
        array[i] = targetRest[0] + array[i] - sourceRest[0];
        array[i + 1] = targetRest[1] + array[i + 1] - sourceRest[1];
        array[i + 2] = targetRest[2] + array[i + 2] - sourceRest[2];
      }
    };
  }
  return null;
}

for (const sourcePath of [ual1Path, ual2Path]) {
  const source = await io.read(sourcePath);
  for (const sourceAnimation of source.getRoot().listAnimations()) {
    const alias = wanted.get(sourceAnimation.getName());
    if (!alias || targetRoot.listAnimations().some(animation => animation.getName() === alias)) continue;
    const animation = target.createAnimation(alias);
    let channelIndex = 0;
    for (const sourceChannel of sourceAnimation.listChannels()) {
      const sourceNode = sourceChannel.getTargetNode();
      const targetNode = nodes.get(sourceNode?.getName());
      if (!targetNode) continue;
      const sourceSampler = sourceChannel.getSampler();
      const targetPath = sourceChannel.getTargetPath();
      const sampler = target.createAnimationSampler(`${alias}-sampler-${channelIndex}`)
        .setInput(copyAccessor(sourceSampler.getInput(), `${alias}-time-${channelIndex}`))
        .setOutput(copyAccessor(
          sourceSampler.getOutput(),
          `${alias}-value-${channelIndex}`,
          retargetTransform(targetPath, sourceNode, targetNode)
        ))
        .setInterpolation(sourceSampler.getInterpolation());
      animation.addSampler(sampler).addChannel(
        target.createAnimationChannel(`${alias}-channel-${channelIndex}`)
          .setSampler(sampler)
          .setTargetNode(targetNode)
          .setTargetPath(targetPath)
      );
      channelIndex += 1;
    }
  }
}

// Keep XFC's established animation/accessory API compatible while preserving
// the Quaternius hierarchy. glTF channels reference node objects, so this safe
// rename also makes the imported clips bind to the compatibility names.
const compatibilityNames = {
  pelvis: 'mixamorigHips', spine_01: 'mixamorigSpine', spine_02: 'mixamorigSpine1', spine_03: 'mixamorigSpine2',
  neck_01: 'mixamorigNeck', Head: 'mixamorigHead',
  clavicle_l: 'mixamorigLeftShoulder', upperarm_l: 'mixamorigLeftArm', lowerarm_l: 'mixamorigLeftForeArm', hand_l: 'mixamorigLeftHand',
  clavicle_r: 'mixamorigRightShoulder', upperarm_r: 'mixamorigRightArm', lowerarm_r: 'mixamorigRightForeArm', hand_r: 'mixamorigRightHand',
  thigh_l: 'mixamorigLeftUpLeg', calf_l: 'mixamorigLeftLeg', foot_l: 'mixamorigLeftFoot', ball_l: 'mixamorigLeftToeBase',
  thigh_r: 'mixamorigRightUpLeg', calf_r: 'mixamorigRightLeg', foot_r: 'mixamorigRightFoot', ball_r: 'mixamorigRightToeBase'
};
for (const node of targetRoot.listNodes()) {
  if (compatibilityNames[node.getName()]) node.setName(compatibilityNames[node.getName()]);
}

for (const texture of targetRoot.listTextures()) {
  const bytes = texture.getImage();
  if (!bytes) continue;
  const image = await loadImage(bytes);
  const max = 512, scale = Math.min(1, max / Math.max(image.width, image.height));
  if (scale >= 1) continue;
  const canvas = createCanvas(Math.round(image.width * scale), Math.round(image.height * scale));
  canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
  texture.setImage(canvas.toBuffer('image/jpeg', 86)).setMimeType('image/jpeg');
}

targetRoot.setExtras({
  source: 'haahaaahhaah-crypto/xfcopen (fork of iampopovich/OpenPitchbox)',
  model: 'Quaternius Universal Base Characters',
  animations: 'Quaternius Universal Animation Library 1 and 2',
  license: 'CC0-1.0 for model/animations; OpenPitchbox integration code MIT',
  conversion: 'Selected locomotion/action clips embedded; textures resized to 512px for Android'
});
await target.transform(dedup(), prune());
await io.write(output, target);
console.log(`OpenPitchbox player generated: ${output}`);
