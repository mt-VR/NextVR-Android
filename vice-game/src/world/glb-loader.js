// Carregador central e cache dos 8 modelos .GLB reais de VICE VI Mobile:
// - standing_man.glb (protagonista com esqueleto Mixamo completo)
// - citizen_npc_pack_1_character_lowpoly_mobile.glb (14 cidadãos variados isolados e centralizados)
// - harlows_chevrolet_corvette_stingray_nfs_unbound.glb (Supercarro Corvette)
// - fiesta_2012.glb (Esportivo / Táxi)
// - pontiac_gto_police_2005.glb (Muscle V8 Interceptor)
// - 2011_chevrolet_cruze_police.glb (Viatura Policial VCPD)
// - moto_004.glb (Moto de Rua)
// - triple_e_commander.glb (Motorhome / Camper RV)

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

const gltfCache = new Map();
const pendingLoads = new Map();
let citizenTemplates = null;
let sharedLoader = null;

function loader() {
  if (!sharedLoader) sharedLoader = new GLTFLoader();
  return sharedLoader;
}

export function loadGlbOnce(url) {
  if (!url || typeof window === 'undefined') return Promise.resolve(null);
  if (gltfCache.has(url)) return Promise.resolve(gltfCache.get(url));
  if (pendingLoads.has(url)) return pendingLoads.get(url);

  const p = new Promise(resolve => {
    loader().load(
      url,
      gltf => {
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
 * - Centraliza X/Z em (0, 0) e apoia os pneus exatamente no chão (`minY = 0`).
 */
export function instantiateNormalizedVehicle(gltf, {
  targetLength = 4.5,
  yawOffset = 0,
  tintColor = null
} = {}) {
  if (!gltf || !gltf.scene) return null;

  const cloned = gltf.scene.clone(true);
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
        const cm = m.clone();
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
 * Instancia o protagonista articulado (`standing_man.glb`, esqueleto Mixamo) com animação
 * de idle embutida + passada procedural nos ossos das pernas/braços ao caminhar, correr e mirar.
 */
export function instantiateRiggedProtagonist(gltf, { outfitTint = null } = {}) {
  if (!gltf || !gltf.scene) return null;

  const model = cloneSkeleton(gltf.scene);
  model.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(model);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const scale = 1.78 / Math.max(0.3, size.y);
  model.scale.setScalar(scale);
  model.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);

  const bones = {};
  const outfitMaterials = [];

  model.traverse(obj => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      const nextMats = mats.map(m => {
        if (!m) return m;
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
      if (n.includes('LeftUpLeg')) bones.leftUpLeg = obj;
      else if (n.includes('RightUpLeg')) bones.rightUpLeg = obj;
      else if (n.includes('LeftLeg')) bones.leftLeg = obj;
      else if (n.includes('RightLeg')) bones.rightLeg = obj;
      else if (n.includes('LeftArm')) bones.leftArm = obj;
      else if (n.includes('RightArm')) bones.rightArm = obj;
      else if (n.includes('RightForeArm')) bones.rightForeArm = obj;
      else if (n.includes('Spine1')) bones.spine = obj;
      else if (n.includes('Hips')) bones.hips = obj;
    }
  });

  // Guarda rotações originais da bind pose / idle para somar passada limpa sem deformar
  const restQuats = {};
  for (const [k, b] of Object.entries(bones)) {
    restQuats[k] = b.quaternion.clone();
  }

  let mixer = null;
  let idleAction = null;
  if (gltf.animations && gltf.animations.length > 0) {
    mixer = new THREE.AnimationMixer(model);
    idleAction = mixer.clipAction(gltf.animations[0]);
    idleAction.play();
  }

  const holder = new THREE.Group();
  holder.add(model);

  const qRot = new THREE.Quaternion();
  const xAxis = new THREE.Vector3(1, 0, 0);
  const zAxis = new THREE.Vector3(0, 0, 1);
  let stridePhase = 0;

  function animateRig(dt, speed, aiming = false) {
    if (mixer) {
      // Quando parado, usa 100% do clipe Mixamo; correndo, reduz peso do clipe e aplica passada atlética
      const movingBlend = Math.min(1, speed / 2.2);
      if (idleAction) idleAction.weight = 1 - movingBlend * 0.82;
      mixer.update(dt);
    }

    if (speed > 0.25) {
      stridePhase += dt * (4.8 + speed * 1.15);
      const amp = Math.min(0.82, 0.24 + speed * 0.068);
      const s = Math.sin(stridePhase);

      if (bones.leftUpLeg) {
        bones.leftUpLeg.quaternion.copy(restQuats.leftUpLeg).multiply(qRot.setFromAxisAngle(xAxis, -s * amp));
      }
      if (bones.rightUpLeg) {
        bones.rightUpLeg.quaternion.copy(restQuats.rightUpLeg).multiply(qRot.setFromAxisAngle(xAxis, s * amp));
      }
      if (bones.leftLeg) {
        const kneeL = Math.max(0, s) * amp * 0.85;
        bones.leftLeg.quaternion.copy(restQuats.leftLeg).multiply(qRot.setFromAxisAngle(xAxis, kneeL));
      }
      if (bones.rightLeg) {
        const kneeR = Math.max(0, -s) * amp * 0.85;
        bones.rightLeg.quaternion.copy(restQuats.rightLeg).multiply(qRot.setFromAxisAngle(xAxis, kneeR));
      }
      if (bones.leftArm) {
        // Os braços do rig T-pose baixam levemente em Z e balançam em X
        bones.leftArm.quaternion.copy(restQuats.leftArm)
          .multiply(qRot.setFromAxisAngle(zAxis, 1.15))
          .multiply(new THREE.Quaternion().setFromAxisAngle(xAxis, s * amp * 0.65));
      }
      if (bones.rightArm) {
        if (aiming) {
          bones.rightArm.quaternion.copy(restQuats.rightArm)
            .multiply(qRot.setFromAxisAngle(zAxis, -1.05))
            .multiply(new THREE.Quaternion().setFromAxisAngle(xAxis, -1.35));
        } else {
          bones.rightArm.quaternion.copy(restQuats.rightArm)
            .multiply(qRot.setFromAxisAngle(zAxis, -1.15))
            .multiply(new THREE.Quaternion().setFromAxisAngle(xAxis, -s * amp * 0.65));
        }
      }
      if (bones.spine) {
        bones.spine.quaternion.copy(restQuats.spine).multiply(qRot.setFromAxisAngle(xAxis, Math.min(0.18, speed * 0.018)));
      }
    } else if (aiming && bones.rightArm) {
      bones.rightArm.quaternion.copy(restQuats.rightArm)
        .multiply(qRot.setFromAxisAngle(zAxis, -1.05))
        .multiply(new THREE.Quaternion().setFromAxisAngle(xAxis, -1.38));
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
 * Dispara o pré-carregamento em paralelo dos pacotes GLB principais.
 */
export function preloadAllViceModels() {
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
