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

const gltfCache = new Map();
const pendingLoads = new Map();
let citizenTemplates = null;
let sharedLoader = null;
let customOverridesReady = null;
const availableCustomPaths = new Set();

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
 * Instancia o protagonista articulado (`standing_man.glb`, esqueleto Mixamo) com animação
 * de idle embutida + passada procedural calibrada pós-pose (braços naturais ao lado do corpo
 * e pernas sem torção) ao caminhar, correr e mirar.
 */
export function instantiateRiggedProtagonist(gltf, { outfitTint = null } = {}) {
  if (!gltf || !gltf.scene) return null;

  const model = cloneSkeleton(gltf.scene);
  sanitizeSceneMaterials(model);

  let mixer = null;
  let idleAction = null;
  if (gltf.animations && gltf.animations.length > 0) {
    mixer = new THREE.AnimationMixer(model);
    idleAction = mixer.clipAction(gltf.animations[0]);
    idleAction.play();
    // Avança 10ms para colocar o rig já na pose natural de pé (fora da T-pose crua) antes de medir e capturar quaternions!
    mixer.update(0.01);
  }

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

  // Guarda rotações da pose de descanso natural (braços já abaixados pelo clipe Mixamo)
  const idleQuats = {};
  for (const [k, b] of Object.entries(bones)) {
    idleQuats[k] = b.quaternion.clone();
  }

  const holder = new THREE.Group();
  holder.add(model);

  const qRot = new THREE.Quaternion();
  const qRot2 = new THREE.Quaternion();
  const xAxis = new THREE.Vector3(1, 0, 0);
  const zAxis = new THREE.Vector3(0, 0, 1);
  let stridePhase = 0;

  function animateRig(dt, speed, aiming = false) {
    if (mixer) {
      if (idleAction) idleAction.weight = 1;
      mixer.update(dt);
    }

    if (speed > 0.25) {
      stridePhase += dt * (5.2 + speed * 1.15);
      const amp = Math.min(0.68, 0.22 + speed * 0.058);
      const s = Math.sin(stridePhase);

      // No rig Mixamo em pose de pé: +X em UpLeg avança a coxa (+Z mundo) e -X flexiona o joelho para trás
      if (bones.leftUpLeg) {
        bones.leftUpLeg.quaternion.copy(idleQuats.leftUpLeg).multiply(qRot.setFromAxisAngle(xAxis, s * amp));
      }
      if (bones.rightUpLeg) {
        bones.rightUpLeg.quaternion.copy(idleQuats.rightUpLeg).multiply(qRot.setFromAxisAngle(xAxis, -s * amp));
      }
      if (bones.leftLeg) {
        const kneeL = -Math.max(0, -s) * amp * 0.85;
        bones.leftLeg.quaternion.copy(idleQuats.leftLeg).multiply(qRot.setFromAxisAngle(xAxis, kneeL));
      }
      if (bones.rightLeg) {
        const kneeR = -Math.max(0, s) * amp * 0.85;
        bones.rightLeg.quaternion.copy(idleQuats.rightLeg).multiply(qRot.setFromAxisAngle(xAxis, kneeR));
      }
      if (bones.leftArm) {
        bones.leftArm.quaternion.copy(idleQuats.leftArm).multiply(qRot.setFromAxisAngle(zAxis, -s * amp * 0.62));
      }
      if (bones.rightArm) {
        if (aiming) {
          bones.rightArm.quaternion.copy(idleQuats.rightArm)
            .multiply(qRot.setFromAxisAngle(zAxis, -1.15))
            .multiply(qRot2.setFromAxisAngle(xAxis, -0.35));
        } else {
          bones.rightArm.quaternion.copy(idleQuats.rightArm).multiply(qRot.setFromAxisAngle(zAxis, -s * amp * 0.62));
        }
      }
      if (bones.spine) {
        bones.spine.quaternion.copy(idleQuats.spine).multiply(qRot.setFromAxisAngle(xAxis, Math.min(0.14, speed * 0.015)));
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
