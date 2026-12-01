// Carregador central, higienizador PBR e cache dos modelos .GLB reais de VICE VI Mobile:
// - standing_man.glb (protagonista com esqueleto Mixamo completo e passada procedural calibrada)
// - citizen_npc_pack_1_character_lowpoly_mobile.glb (14 cidadãos variados isolados e centralizados)
// - harlows_chevrolet_corvette_stingray_nfs_unbound.glb (Supercarro Corvette Stingray)
// - fiesta_2012.glb (Esportivo / Táxi)
// - pontiac_gto_police_2005.glb (Muscle V8 Interceptor)
// - 2011_chevrolet_cruze_police.glb (Viatura Policial VCPD)
// - moto_004.glb (Moto de Rua)
// - triple_e_commander.glb (Motorhome / Camper RV)
// + Suporte automático a overrides customizados enviados pelo Estúdio 3D (`assets/models/<slot>.glb`).

import { THREE } from './engine.js';
import { GLTFLoader } from '../../vendor/GLTFLoader.js';
import { clone as cloneSkeleton } from '../../vendor/SkeletonUtils.js';

export const GLB_ASSETS = Object.freeze({
  protagonist: 'assets/brand/standing_man.glb',
  citizenPack: 'assets/brand/citizen_npc_pack_1_character_lowpoly_mobile.glb',
  corvette: 'assets/brand/harlows_chevrolet_corvette_stingray_nfs_unbound.glb',
  fiesta: 'assets/brand/fiesta_2012.glb',
  pontiac: 'assets/brand/pontiac_gto_police_2005.glb',
  cruzePolice: 'assets/brand/2011_chevrolet_cruze_police.glb',
  moto: 'assets/brand/moto_004.glb',
  commander: 'assets/brand/triple_e_commander.glb'
});

// Mapeia slots enviados em /upload-glb.html (`assets/models/*.glb`) para os veículos/protagonistas
export const CUSTOM_SLOT_OVERRIDES = Object.freeze({
  lucia: 'assets/models/lucia.glb',
  jason: 'assets/models/jason.glb',
  'cheetah-vice': 'assets/models/supercar.glb',
  'banshee-cabrio': 'assets/models/cabrio.glb',
  'sabre-muscle': 'assets/models/muscle.glb',
  'pcj-moto': 'assets/models/bike.glb',
  'vcpd-cruiser': 'assets/models/police.glb'
});

// Clipes extras de animação Mixamo (.glb) opcionais detectados automaticamente em `assets/models/` ou `assets/brand/`
export const MIXAMO_CLIP_PATTERNS = Object.freeze({
  idle: /(idle|breathing|stand)/i,
  walk: /(walk|strut|pacing)/i,
  run: /(run|sprint|jog)/i,
  jump: /(jump|leap|hop)/i,
  fall: /(fall|knock|hit|stumble|death|ragdoll|flying)/i,
  bike: /(bike|moto|ride|drive|sit)/i,
  aim: /(aim|shoot|pistol|rifle|fire)/i
});

const gltfCache = new Map();
const pendingLoads = new Map();
let citizenTemplates = null;
let sharedLoader = null;
let customOverridesReady = null;
const availableCustomPaths = new Set();
let externalMixamoClipsPromise = null;
const externalMixamoClips = {};

function loader() {
  if (!sharedLoader) sharedLoader = new GLTFLoader();
  return sharedLoader;
}

/**
 * Corrige materiais PBR exportados do Blender/Substance/Redshift com `metalness: 1, roughness: 1`
 * (ex.: `moto_004.glb` -> `rsMaterial1SG` e `triple_e_commander.glb` -> `mat_0001_camper`),
 * que sem ajuste absorvem a luz difusa e ficam pretos/escuros no WebGL.
 */
export function sanitizePbrMaterial(mat) {
  if (!mat) return mat;

  // Garante espaço de cor correto na textura difusa
  if (mat.map && THREE.SRGBColorSpace) {
    mat.map.colorSpace = THREE.SRGBColorSpace;
  }

  if (typeof mat.metalness === 'number' && typeof mat.roughness === 'number') {
    const hasDiffuseMap = Boolean(mat.map);
    const hasMetalnessMap = Boolean(mat.metalnessMap);

    // Exportadores Redshift/FBX->glTF costumam gravar metalness=1 + roughness=1 sem metalnessMap:
    // convertemos para verniz automotivo equilibrado para que a textura difusa brilhe nítida!
    if (hasDiffuseMap && !hasMetalnessMap && mat.metalness >= 0.85 && mat.roughness >= 0.85) {
      mat.metalness = 0.22;
      mat.roughness = 0.42;
    } else if (mat.metalness >= 0.9 && !hasMetalnessMap && !/chrome|rim|metal|exhaust|mirror/i.test(mat.name || '')) {
      mat.metalness = Math.min(mat.metalness, 0.55);
      mat.roughness = Math.min(mat.roughness, 0.48);
    }

    if (typeof mat.envMapIntensity === 'number') {
      mat.envMapIntensity = Math.max(mat.envMapIntensity, 1.35);
    }
  }

  mat.needsUpdate = true;
  return mat;
}

export function sanitizeSceneMaterials(root) {
  if (!root) return root;
  root.traverse(obj => {
    if (!obj.isMesh || !obj.material) return;
    if (Array.isArray(obj.material)) {
      obj.material.forEach(sanitizePbrMaterial);
    } else {
      sanitizePbrMaterial(obj.material);
    }
  });
  return root;
}

/**
 * Consulta silenciosamente `/api/models` (quando servido pelo servidor HTTP) para ativar
 * automaticamente qualquer `.glb` customizado enviado pelo usuário em `upload-glb.html`.
 */
export function discoverCustomModels() {
  if (typeof window === 'undefined' || typeof fetch !== 'function') {
    return Promise.resolve(availableCustomPaths);
  }
  if (customOverridesReady) return customOverridesReady;

  customOverridesReady = fetch('./api/models', { cache: 'no-store' })
    .then(r => (r.ok ? r.json() : null))
    .then(data => {
      if (data?.ok && Array.isArray(data.models)) {
        for (const item of data.models) {
          if (item?.path) availableCustomPaths.add(item.path);
        }
      }
      return availableCustomPaths;
    })
    .catch(() => availableCustomPaths);

  return customOverridesReady;
}

export async function resolveVehicleGlbUrl(modelId, defaultUrl) {
  const override = CUSTOM_SLOT_OVERRIDES[modelId];
  if (!override) return defaultUrl;
  const set = await discoverCustomModels();
  return set.has(override) ? override : defaultUrl;
}

export async function resolveCharacterGlbUrl(characterId, defaultUrl = GLB_ASSETS.protagonist) {
  const override = CUSTOM_SLOT_OVERRIDES[characterId];
  if (!override) return defaultUrl;
  const set = await discoverCustomModels();
  return set.has(override) ? override : defaultUrl;
}

export function loadGlbOnce(url) {
  if (!url || typeof window === 'undefined') return Promise.resolve(null);
  if (gltfCache.has(url)) return Promise.resolve(gltfCache.get(url));
  if (pendingLoads.has(url)) return pendingLoads.get(url);

  const p = new Promise(resolve => {
    loader().load(
      url,
      gltf => {
        if (gltf?.scene) sanitizeSceneMaterials(gltf.scene);
        gltfCache.set(url, gltf);
        pendingLoads.delete(url);
        resolve(gltf);
      },
      undefined,
      err => {
        console.warn(`[vice6] falha ao carregar ${url}, mantendo fallback procedural:`, err?.message || err);
        pendingLoads.delete(url);
        resolve(null);
      }
    );
  });

  pendingLoads.set(url, p);
  return p;
}

/**
 * Normaliza qualquer cena GLB (carro, moto, motorhome) para a escala física exata do jogo:
 * - Rotaciona `yawOffset` para que a dianteira do veículo aponte em +Z;
 * - Escala pelo comprimento alvo (`targetLength`);
 * - Centraliza X/Z em (0, 0) e apoia os pneus exatamente no chão (`minY = 0`);
 * - Higieniza materiais PBR para cores vivas sob o sol/neon de Leonida.
 */
export function instantiateNormalizedVehicle(gltf, {
  targetLength = 4.5,
  yawOffset = 0,
  tintColor = null
} = {}) {
  if (!gltf || !gltf.scene) return null;

  const cloned = gltf.scene.clone(true);
  sanitizeSceneMaterials(cloned);

  const pivot = new THREE.Group();
  cloned.rotation.y = yawOffset;
  pivot.add(cloned);
  pivot.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(pivot);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const maxHoriz = Math.max(size.z, size.x, 0.0001);
  const scale = targetLength / maxHoriz;

  const wrapper = new THREE.Group();
  pivot.scale.setScalar(scale);
  pivot.position.set(
    -center.x * scale,
    -box.min.y * scale,
    -center.z * scale
  );
  wrapper.add(pivot);

  const tintTargets = [];
  pivot.traverse(obj => {
    if (!obj.isMesh) return;
    obj.castShadow = true;
    obj.receiveShadow = true;
    if (tintColor && obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      const clonedMats = mats.map(m => {
        const cm = sanitizePbrMaterial(m.clone());
        if (cm.color) cm.color.set(tintColor);
        tintTargets.push(cm);
        return cm;
      });
      obj.material = Array.isArray(obj.material) ? clonedMats : clonedMats[0];
    }
  });

  return {
    node: wrapper,
    setColor: hex => {
      for (const m of tintTargets) {
        if (m.color) m.color.set(hex);
      }
    }
  };
}

/**
 * Extrai e centraliza os 14 personagens individuais do pacote `citizen_npc_pack_1_character_lowpoly_mobile.glb`.
 */
export async function loadCitizenTemplates() {
  if (citizenTemplates) return citizenTemplates;
  const gltf = await loadGlbOnce(GLB_ASSETS.citizenPack);
  if (!gltf || !gltf.scene) return [];

  sanitizeSceneMaterials(gltf.scene);
  gltf.scene.updateMatrixWorld(true);
  const byId = new Map();

  gltf.scene.traverse(obj => {
    if (!obj.isMesh) return;
    const match = obj.name.match(/Citizen_00amza_(\d+)/);
    const key = match ? match[1] : 'default';
    if (!byId.has(key)) byId.set(key, []);
    byId.get(key).push(obj);
  });

  const templates = [];
  for (const [id, meshes] of byId.entries()) {
    const group = new THREE.Group();
    group.name = `citizen-${id}`;

    const worldBox = new THREE.Box3();
    for (const m of meshes) worldBox.expandByObject(m);

    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    worldBox.getSize(size);
    worldBox.getCenter(center);

    const targetHeight = 1.74;
    const scale = targetHeight / Math.max(0.2, size.y);

    for (const m of meshes) {
      const mc = m.clone();
      mc.applyMatrix4(m.matrixWorld);
      mc.position.x -= center.x;
      mc.position.y -= worldBox.min.y;
      mc.position.z -= center.z;
      mc.castShadow = true;
      mc.receiveShadow = true;
      group.add(mc);
    }

    const scaledHolder = new THREE.Group();
    group.scale.setScalar(scale);
    scaledHolder.add(group);
    templates.push(scaledHolder);
  }

  citizenTemplates = templates;
  return templates;
}

/**
 * Re-mapeia os nomes de ossos de qualquer clipe `.glb` do Mixamo (ex.: `mixamorigHips.quaternion`
 * ou `Armature|mixamorig:LeftUpLeg.quaternion`) para os nomes exatos dos ossos do modelo alvo!
 * Remove translações horizontais X/Z do Hips ("in-place") para não teletransportar o personagem.
 */
export function retargetMixamoClip(clip, targetModel) {
  if (!clip || !targetModel) return clip;
  const boneMap = new Map();
  targetModel.traverse(obj => {
    if (!obj.isBone) return;
    const clean = obj.name.replace(/^.*mixamorig:?/i, '').replace(/_\d+$/, '').toLowerCase();
    boneMap.set(clean, obj.name);
  });

  const tracks = [];
  for (const t of clip.tracks) {
    const dot = t.name.lastIndexOf('.');
    if (dot < 0) continue;
    const rawNode = t.name.slice(0, dot);
    const prop = t.name.slice(dot + 1);
    const clean = rawNode.replace(/^.*mixamorig:?/i, '').replace(/_\d+$/, '').toLowerCase();
    const mappedBone = boneMap.get(clean);
    if (!mappedBone) continue;

    // Evita root-motion X/Z que tiraria a malha do centro físico do jogador
    if (clean === 'hips' && prop === 'position') continue;

    const clonedTrack = t.clone();
    clonedTrack.name = `${mappedBone}.${prop}`;
    tracks.push(clonedTrack);
  }

  if (!tracks.length) return null;
  return new THREE.AnimationClip(clip.name || 'mixamo-clip', clip.duration, tracks);
}

/**
 * Descobre e carrega automaticamente quaisquer animações Mixamo `.glb` extras enviadas pelo usuário!
 */
export function loadExternalMixamoClips() {
  if (externalMixamoClipsPromise) return externalMixamoClipsPromise;
  externalMixamoClipsPromise = discoverCustomModels().then(async paths => {
    const knownVehicleFiles = new Set(Object.values(GLB_ASSETS));
    const candidates = [...paths].filter(p => !knownVehicleFiles.has(p));
    for (const path of candidates) {
      const fileName = path.split('/').pop() || '';
      for (const [role, regex] of Object.entries(MIXAMO_CLIP_PATTERNS)) {
        if (regex.test(fileName)) {
          const gltf = await loadGlbOnce(path);
          if (gltf?.animations?.length) {
            externalMixamoClips[role] = gltf.animations[0];
          }
        }
      }
    }
    return externalMixamoClips;
  }).catch(() => externalMixamoClips);
  return externalMixamoClipsPromise;
}

/**
 * Instancia o protagonista articulado (`standing_man.glb`, esqueleto Mixamo) com:
 * - Suporte automático a clipes Mixamo externos (`walk`, `run`, `jump`, `fall`, `bike`, `aim`);
 * - Ciclo biomecânico completo de caminhada e corrida (oscilação pélvica, rotação de tronco/ombros,
 *   flexão de cotovelos, joelhos, tornozelos/pés e inclinação em curvas);
 * - Pose dedicada montado na moto (`mode === 'bike'`) segurando o guidão e inclinando nas curvas;
 * - Animação de queda/cambalhota no asfalto (`mode === 'ragdoll'`) quando bate de moto!
 */
export function instantiateRiggedProtagonist(gltf, { outfitTint = null } = {}) {
  if (!gltf || !gltf.scene) return null;

  const model = cloneSkeleton(gltf.scene);
  sanitizeSceneMaterials(model);

  let mixer = null;
  const actions = {};
  if (gltf.animations && gltf.animations.length > 0) {
    mixer = new THREE.AnimationMixer(model);
    actions.idle = mixer.clipAction(gltf.animations[0]);
    actions.idle.play();
    mixer.update(0.01);

    // Se o próprio arquivo GLB do personagem já trouxer múltiplos clipes Mixamo embutidos, mapeia todos!
    for (let i = 1; i < gltf.animations.length; i += 1) {
      const c = gltf.animations[i];
      for (const [role, regex] of Object.entries(MIXAMO_CLIP_PATTERNS)) {
        if (!actions[role] && regex.test(c.name || '')) {
          actions[role] = mixer.clipAction(c);
        }
      }
    }
  }

  // Conecta também quaisquer clipes Mixamo avulsos em `assets/models/*.glb`
  loadExternalMixamoClips().then(clips => {
    if (!mixer || !clips) return;
    for (const [role, rawClip] of Object.entries(clips)) {
      if (actions[role]) continue;
      const retargeted = retargetMixamoClip(rawClip, model);
      if (retargeted) {
        actions[role] = mixer.clipAction(retargeted);
      }
    }
  });

  model.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(model);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const scale = 1.78 / Math.max(0.3, size.y);
  model.scale.setScalar(scale);
  const baseModelPos = new THREE.Vector3(-center.x * scale, -box.min.y * scale, -center.z * scale);
  model.position.copy(baseModelPos);

  const bones = {};
  const outfitMaterials = [];

  model.traverse(obj => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      const nextMats = mats.map(m => {
        if (!m) return m;
        sanitizePbrMaterial(m);
        if (/outfit/i.test(m.name || '')) {
          const cm = m.clone();
          if (outfitTint && cm.color) cm.color.lerp(new THREE.Color(outfitTint), 0.38);
          outfitMaterials.push({ mat: cm, baseColor: m.color ? m.color.clone() : new THREE.Color('#ffffff') });
          return cm;
        }
        return m;
      });
      obj.material = Array.isArray(obj.material) ? nextMats : nextMats[0];
    }
    if (obj.isBone) {
      const n = obj.name;
      if (n.includes('Hips')) bones.hips = obj;
      else if (n.includes('Spine2')) bones.chest = obj;
      else if (n.includes('Spine1')) bones.spine = obj;
      else if (n.includes('Neck')) bones.neck = obj;
      else if (n.includes('Head') && !n.includes('Top')) bones.head = obj;
      else if (n.includes('LeftUpLeg')) bones.leftUpLeg = obj;
      else if (n.includes('RightUpLeg')) bones.rightUpLeg = obj;
      else if (n.includes('LeftLeg')) bones.leftLeg = obj;
      else if (n.includes('RightLeg')) bones.rightLeg = obj;
      else if (n.includes('LeftFoot')) bones.leftFoot = obj;
      else if (n.includes('RightFoot')) bones.rightFoot = obj;
      else if (n.includes('LeftArm')) bones.leftArm = obj;
      else if (n.includes('RightArm')) bones.rightArm = obj;
      else if (n.includes('LeftForeArm')) bones.leftForeArm = obj;
      else if (n.includes('RightForeArm')) bones.rightForeArm = obj;
    }
  });

  const idleQuats = {};
  for (const [k, b] of Object.entries(bones)) {
    idleQuats[k] = b.quaternion.clone();
  }

  const holder = new THREE.Group();
  holder.add(model);

  const qRot = new THREE.Quaternion();
  const qRot2 = new THREE.Quaternion();
  const xAxis = new THREE.Vector3(1, 0, 0);
  const yAxis = new THREE.Vector3(0, 1, 0);
  const zAxis = new THREE.Vector3(0, 0, 1);
  let stridePhase = 0;
  let activeClipRole = 'idle';

  function switchClipAction(desiredRole) {
    if (!mixer) return false;
    const targetAction = actions[desiredRole];
    if (!targetAction) {
      if (activeClipRole !== 'idle' && actions.idle) {
        actions[activeClipRole]?.fadeOut(0.16);
        actions.idle.reset().fadeIn(0.16).play();
        activeClipRole = 'idle';
      }
      return false;
    }
    if (activeClipRole !== desiredRole) {
      actions[activeClipRole]?.fadeOut(0.16);
      targetAction.reset().fadeIn(0.16).play();
      activeClipRole = desiredRole;
    }
    return true;
  }

  function resetModelTransform() {
    model.position.copy(baseModelPos);
    model.rotation.set(0, 0, 0);
    holder.rotation.set(0, 0, 0);
  }

  function animateRig(dt, speed, aiming = false, { mode = 'foot', steer = 0, ragdollTime = 0 } = {}) {
    // 1. Modo Queda / Ragdoll (acidente de moto ou colisão forte)
    if (mode === 'ragdoll') {
      const hasFallClip = switchClipAction('fall');
      if (mixer) mixer.update(dt);
      if (!hasFallClip) {
        const tumble = Math.min(1, ragdollTime * 2.8);
        model.position.set(baseModelPos.x, baseModelPos.y * (1 - tumble * 0.8) + 0.18, baseModelPos.z);
        holder.rotation.x = -tumble * (Math.PI * 0.48);
        holder.rotation.z = Math.sin(ragdollTime * 9) * 0.35 * (1 - tumble * 0.6);
        const flail = Math.sin(ragdollTime * 14) * (1 - tumble * 0.75);
        if (bones.leftArm) {
          bones.leftArm.quaternion.copy(idleQuats.leftArm)
            .multiply(qRot.setFromAxisAngle(zAxis, 0.85 + flail * 0.4));
        }
        if (bones.rightArm) {
          bones.rightArm.quaternion.copy(idleQuats.rightArm)
            .multiply(qRot.setFromAxisAngle(zAxis, -0.85 - flail * 0.4));
        }
        if (bones.leftUpLeg) {
          bones.leftUpLeg.quaternion.copy(idleQuats.leftUpLeg)
            .multiply(qRot.setFromAxisAngle(xAxis, 0.45 + flail * 0.35));
        }
        if (bones.rightUpLeg) {
          bones.rightUpLeg.quaternion.copy(idleQuats.rightUpLeg)
            .multiply(qRot.setFromAxisAngle(xAxis, 0.25 - flail * 0.35));
        }
      }
      return;
    }

    // 2. Modo Montado na Moto (`bike`): selim, joelhos abraçando o tanque, mãos no guidão e inclinação nas curvas!
    if (mode === 'bike') {
      const hasBikeClip = switchClipAction('bike');
      if (mixer) mixer.update(dt);
      holder.rotation.set(0, 0, steer * 0.24);
      model.position.set(baseModelPos.x, baseModelPos.y - 0.22, baseModelPos.z - 0.14);

      if (!hasBikeClip) {
        const speedLean = Math.min(0.22, Math.abs(speed) * 0.006);
        if (bones.spine) {
          bones.spine.quaternion.copy(idleQuats.spine)
            .multiply(qRot.setFromAxisAngle(xAxis, 0.44 + speedLean));
        }
        if (bones.chest) {
          bones.chest.quaternion.copy(idleQuats.chest)
            .multiply(qRot.setFromAxisAngle(xAxis, 0.24))
            .multiply(qRot2.setFromAxisAngle(yAxis, -steer * 0.15));
        }
        if (bones.neck) {
          bones.neck.quaternion.copy(idleQuats.neck)
            .multiply(qRot.setFromAxisAngle(xAxis, -0.48 - speedLean * 0.6));
        }
        if (bones.leftUpLeg) {
          bones.leftUpLeg.quaternion.copy(idleQuats.leftUpLeg)
            .multiply(qRot.setFromAxisAngle(xAxis, 0.96))
            .multiply(qRot2.setFromAxisAngle(zAxis, 0.34));
        }
        if (bones.rightUpLeg) {
          bones.rightUpLeg.quaternion.copy(idleQuats.rightUpLeg)
            .multiply(qRot.setFromAxisAngle(xAxis, 0.96))
            .multiply(qRot2.setFromAxisAngle(zAxis, -0.34));
        }
        if (bones.leftLeg) {
          bones.leftLeg.quaternion.copy(idleQuats.leftLeg)
            .multiply(qRot.setFromAxisAngle(xAxis, -1.26));
        }
        if (bones.rightLeg) {
          bones.rightLeg.quaternion.copy(idleQuats.rightLeg)
            .multiply(qRot.setFromAxisAngle(xAxis, -1.26));
        }
        if (bones.leftArm) {
          bones.leftArm.quaternion.copy(idleQuats.leftArm)
            .multiply(qRot.setFromAxisAngle(zAxis, 0.95))
            .multiply(qRot2.setFromAxisAngle(xAxis, -0.52 + steer * 0.12));
        }
        if (bones.rightArm) {
          bones.rightArm.quaternion.copy(idleQuats.rightArm)
            .multiply(qRot.setFromAxisAngle(zAxis, -0.95))
            .multiply(qRot2.setFromAxisAngle(xAxis, -0.52 - steer * 0.12));
        }
        if (bones.leftForeArm) {
          bones.leftForeArm.quaternion.copy(idleQuats.leftForeArm)
            .multiply(qRot.setFromAxisAngle(zAxis, 0.42));
        }
        if (bones.rightForeArm) {
          bones.rightForeArm.quaternion.copy(idleQuats.rightForeArm)
            .multiply(qRot.setFromAxisAngle(zAxis, -0.42));
        }
      }
      return;
    }

    // 3. Modo A Pé (Idle / Caminhada Natural / Corrida Atlética / Pulo / Mira)
    resetModelTransform();

    const isRunning = speed > 6.2;
    const isWalking = speed > 0.22;
    const desiredClip = mode === 'jump' ? 'jump' : isRunning ? 'run' : isWalking ? 'walk' : aiming ? 'aim' : 'idle';
    const usingDedicatedClip = desiredClip !== 'idle' && switchClipAction(desiredClip);
    if (!usingDedicatedClip) switchClipAction('idle');

    if (mixer) mixer.update(dt);
    if (usingDedicatedClip) return;

    if (mode === 'jump') {
      if (bones.leftUpLeg) bones.leftUpLeg.quaternion.copy(idleQuats.leftUpLeg).multiply(qRot.setFromAxisAngle(xAxis, 0.55));
      if (bones.rightUpLeg) bones.rightUpLeg.quaternion.copy(idleQuats.rightUpLeg).multiply(qRot.setFromAxisAngle(xAxis, -0.25));
      if (bones.leftLeg) bones.leftLeg.quaternion.copy(idleQuats.leftLeg).multiply(qRot.setFromAxisAngle(xAxis, -0.75));
      if (bones.rightLeg) bones.rightLeg.quaternion.copy(idleQuats.rightLeg).multiply(qRot.setFromAxisAngle(xAxis, -0.45));
      if (bones.leftArm) bones.leftArm.quaternion.copy(idleQuats.leftArm).multiply(qRot.setFromAxisAngle(zAxis, 0.55));
      if (bones.rightArm) bones.rightArm.quaternion.copy(idleQuats.rightArm).multiply(qRot.setFromAxisAngle(zAxis, -0.55));
      return;
    }

    if (isWalking) {
      const runFactor = Math.max(0, Math.min(1, (speed - 4.2) / 4.2));
      const freq = 4.6 + speed * 1.08;
      stridePhase += dt * freq;

      const s = Math.sin(stridePhase);
      const c = Math.cos(stridePhase);
      const bounce = Math.abs(Math.sin(stridePhase)) * (0.028 + runFactor * 0.042);
      const legAmp = 0.34 + runFactor * 0.42;

      // Oscilação vertical realista do centro de massa + inclinação em curvas
      model.position.y = baseModelPos.y + bounce;
      holder.rotation.z = steer * 0.12;

      // Rotação contrária entre pélvis e tórax (contra-balanço humano real!)
      if (bones.hips) {
        bones.hips.quaternion.copy(idleQuats.hips)
          .multiply(qRot.setFromAxisAngle(yAxis, s * (0.08 + runFactor * 0.06)));
      }
      if (bones.spine) {
        bones.spine.quaternion.copy(idleQuats.spine)
          .multiply(qRot.setFromAxisAngle(xAxis, 0.06 + runFactor * 0.16))
          .multiply(qRot2.setFromAxisAngle(yAxis, -s * (0.1 + runFactor * 0.08)));
      }
      if (bones.chest) {
        bones.chest.quaternion.copy(idleQuats.chest)
          .multiply(qRot.setFromAxisAngle(yAxis, -s * 0.08));
      }
      if (bones.neck) {
        bones.neck.quaternion.copy(idleQuats.neck)
          .multiply(qRot.setFromAxisAngle(xAxis, -runFactor * 0.1));
      }

      // Coxas, joelhos com fase atrasada (flexão na passagem e extensão no ataque ao solo) e tornozelos
      if (bones.leftUpLeg) {
        bones.leftUpLeg.quaternion.copy(idleQuats.leftUpLeg)
          .multiply(qRot.setFromAxisAngle(xAxis, s * legAmp));
      }
      if (bones.rightUpLeg) {
        bones.rightUpLeg.quaternion.copy(idleQuats.rightUpLeg)
          .multiply(qRot.setFromAxisAngle(xAxis, -s * legAmp));
      }
      if (bones.leftLeg) {
        const kneeBendL = -Math.max(0, -s * 0.75 + c * 0.45) * (0.65 + runFactor * 0.55);
        bones.leftLeg.quaternion.copy(idleQuats.leftLeg)
          .multiply(qRot.setFromAxisAngle(xAxis, kneeBendL));
      }
      if (bones.rightLeg) {
        const kneeBendR = -Math.max(0, s * 0.75 - c * 0.45) * (0.65 + runFactor * 0.55);
        bones.rightLeg.quaternion.copy(idleQuats.rightLeg)
          .multiply(qRot.setFromAxisAngle(xAxis, kneeBendR));
      }
      if (bones.leftFoot) {
        bones.leftFoot.quaternion.copy(idleQuats.leftFoot)
          .multiply(qRot.setFromAxisAngle(xAxis, c * 0.24));
      }
      if (bones.rightFoot) {
        bones.rightFoot.quaternion.copy(idleQuats.rightFoot)
          .multiply(qRot.setFromAxisAngle(xAxis, -c * 0.24));
      }

      // Braços e cotovelos flexionados na corrida (ou braço direito erguido na mira)
      const armAmp = 0.28 + runFactor * 0.38;
      if (bones.leftArm) {
        bones.leftArm.quaternion.copy(idleQuats.leftArm)
          .multiply(qRot.setFromAxisAngle(zAxis, -s * armAmp));
      }
      if (bones.leftForeArm) {
        const elbowL = 0.18 + runFactor * 0.52 + Math.max(0, -s) * 0.25;
        bones.leftForeArm.quaternion.copy(idleQuats.leftForeArm)
          .multiply(qRot.setFromAxisAngle(zAxis, elbowL));
      }

      if (bones.rightArm) {
        if (aiming) {
          bones.rightArm.quaternion.copy(idleQuats.rightArm)
            .multiply(qRot.setFromAxisAngle(zAxis, -1.15))
            .multiply(qRot2.setFromAxisAngle(xAxis, -0.35));
          if (bones.rightForeArm) bones.rightForeArm.quaternion.copy(idleQuats.rightForeArm);
        } else {
          bones.rightArm.quaternion.copy(idleQuats.rightArm)
            .multiply(qRot.setFromAxisAngle(zAxis, -s * armAmp));
          if (bones.rightForeArm) {
            const elbowR = -(0.18 + runFactor * 0.52 + Math.max(0, s) * 0.25);
            bones.rightForeArm.quaternion.copy(idleQuats.rightForeArm)
              .multiply(qRot.setFromAxisAngle(zAxis, elbowR));
          }
        }
      }
    } else if (aiming && bones.rightArm) {
      bones.rightArm.quaternion.copy(idleQuats.rightArm)
        .multiply(qRot.setFromAxisAngle(zAxis, -1.18))
        .multiply(qRot2.setFromAxisAngle(xAxis, -0.35));
    }
  }

  function tintOutfit(hex) {
    if (!hex) return;
    const target = new THREE.Color(hex);
    for (const item of outfitMaterials) {
      item.mat.color.copy(item.baseColor).lerp(target, 0.42);
    }
  }

  return { node: holder, animateRig, tintOutfit };
}

/**
 * Dispara o pré-carregamento em paralelo de todos os 8 pacotes GLB principais + eventuais customizados.
 */
export function preloadAllViceModels() {
  discoverCustomModels();
  return Promise.all([
    loadGlbOnce(GLB_ASSETS.protagonist),
    loadCitizenTemplates(),
    loadGlbOnce(GLB_ASSETS.corvette),
    loadGlbOnce(GLB_ASSETS.fiesta),
    loadGlbOnce(GLB_ASSETS.pontiac),
    loadGlbOnce(GLB_ASSETS.cruzePolice),
    loadGlbOnce(GLB_ASSETS.moto),
    loadGlbOnce(GLB_ASSETS.commander)
  ]);
}
