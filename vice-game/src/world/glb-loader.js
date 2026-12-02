// Carregador central, higienizador PBR, extrator de rodas/portas e rigging dos modelos .GLB reais de VICE VI Mobile:
// - standing_man.glb (protagonista com esqueleto Mixamo completo, rotações em espaço global e amortecimento suave)
// - citizen_npc_pack_1_character_lowpoly_mobile.glb (14 cidadãos articulados: braços relaxados junto ao corpo + membros animados!)
// - harlows_chevrolet_corvette_stingray_nfs_unbound.glb (Supercarro Corvette Stingray com rodas e porta articuladas)
// - fiesta_2012.glb (Esportivo / Táxi com 4 rodas extraídas por componentes conexos)
// - pontiac_gto_police_2005.glb (Muscle V8 Interceptor com 4 rodas extraídas)
// - 2011_chevrolet_cruze_police.glb (Viatura Policial VCPD com 4 rodas extraídas)
// - moto_004.glb (Moto de Rua com pneus dianteiro e traseiro girando)
// - triple_e_commander.glb (Motorhome / Camper RV orientado em +Z com as 4 rodas girando e esterçando)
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

// Mapeia slots enviados em /upload-glb.html (`assets/models/*.glb` ou `assets/brand/*.glb`) para veículos, Rafael, árvores, palmeiras e prédios!
export const CUSTOM_SLOT_OVERRIDES = Object.freeze({
  rafael: 'assets/models/rafael.glb',
  lucia: 'assets/models/lucia.glb',
  jason: 'assets/models/jason.glb',
  'cheetah-vice': 'assets/models/supercar.glb',
  'banshee-cabrio': 'assets/models/cabrio.glb',
  'sabre-muscle': 'assets/models/muscle.glb',
  'pcj-moto': 'assets/models/bike.glb',
  'vcpd-cruiser': 'assets/models/police.glb',
  palm: 'assets/models/palm.glb',
  tree: 'assets/models/tree.glb',
  building: 'assets/models/building.glb',
  carExtra: 'assets/models/car-extra.glb'
});

// Padrões automáticos para detectar novos .GLBs de palmeira, árvore, prédio e carros extras colocados em `assets/brand/` ou `assets/models/`!
export const PROP_GLB_PATTERNS = Object.freeze({
  palm: /(palm|palmeira|coconut)/i,
  tree: /(tree|arvore|oak|pine|bush|foliage)/i,
  building: /(building|predio|skyscraper|tower|house|hotel|office|shop)/i,
  carExtra: /(car|carro|sedan|coupe|suv|truck|lambor|ferrari|porsche|mustang|camaro|civic|bmw|audi|supra)/i
});

// Clipes extras de animação Mixamo (.glb) opcionais detectados automaticamente em `assets/models/` ou `assets/brand/`
export const MIXAMO_CLIP_PATTERNS = Object.freeze({
  idle: /(idle|breathing|stand)/i,
  walk: /(walk|strut|pacing)/i,
  run: /(run|sprint|jog)/i,
  jump: /(jump|leap|hop)/i,
  fall: /(fall|knock|hit|stumble|death|ragdoll|flying)/i,
  bike: /(bike|moto|ride)/i,
  enterCar: /(enter|car|door)/i,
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

const WORLD_X = new THREE.Vector3(1, 0, 0);
const WORLD_Y = new THREE.Vector3(0, 1, 0);
const WORLD_Z = new THREE.Vector3(0, 0, 1);

function loader() {
  if (!sharedLoader) sharedLoader = new GLTFLoader();
  return sharedLoader;
}

/**
 * Corrige materiais PBR exportados do Blender/Substance/Redshift com `metalness: 1, roughness: 1`
 * (ex.: `triple_e_commander.glb` -> `mat_0001_camper`), que sem ajuste absorvem a luz difusa.
 */
export function sanitizePbrMaterial(mat) {
  if (!mat) return mat;

  if (mat.map && THREE.SRGBColorSpace) {
    mat.map.colorSpace = THREE.SRGBColorSpace;
  }

  if (typeof mat.metalness === 'number' && typeof mat.roughness === 'number') {
    const hasDiffuseMap = Boolean(mat.map);
    const hasMetalnessMap = Boolean(mat.metalnessMap);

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
  if (modelId === 'leonida-gt-custom') {
    const envGlbs = await resolveEnvironmentPropGlbs();
    if (envGlbs.extraCars.length > 0) return envGlbs.extraCars[0];
  }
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

/**
 * Descobre automaticamente modelos `.glb` extras de árvore, palmeira, prédio e carro
 * que o usuário tenha enviado em `assets/models/` ou `assets/brand/`.
 */
export async function resolveEnvironmentPropGlbs() {
  const paths = await discoverCustomModels();
  const baseSet = new Set(Object.values(GLB_ASSETS));
  const result = { palm: null, tree: null, buildings: [], extraCars: [] };

  for (const p of paths) {
    if (baseSet.has(p)) continue;
    const fname = p.split('/').pop() || '';
    if (p === CUSTOM_SLOT_OVERRIDES.palm || PROP_GLB_PATTERNS.palm.test(fname)) {
      result.palm = p;
    } else if (p === CUSTOM_SLOT_OVERRIDES.tree || PROP_GLB_PATTERNS.tree.test(fname)) {
      result.tree = p;
    } else if (p === CUSTOM_SLOT_OVERRIDES.building || PROP_GLB_PATTERNS.building.test(fname)) {
      result.buildings.push(p);
    } else if (p === CUSTOM_SLOT_OVERRIDES.carExtra || PROP_GLB_PATTERNS.carExtra.test(fname)) {
      result.extraCars.push(p);
    }
  }
  return result;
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
 * Constrói uma sub-geometria contendo apenas os triângulos indicados de `srcGeo`, preservando UVs, normais e grupos de materiais.
 */
function buildSubGeometryFromTriangles(srcGeo, triIndices, toLocalMatrix = null) {
  if (!triIndices.length) return null;
  const idx = srcGeo.index;
  const attrNames = Object.keys(srcGeo.attributes);
  const remap = new Map();
  const orderedOldVerts = [];
  const newIndices = [];

  for (const t of triIndices) {
    const i0 = idx ? idx.getX(t * 3) : t * 3;
    const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
    for (const vi of [i0, i1, i2]) {
      let ni = remap.get(vi);
      if (ni === undefined) {
        ni = orderedOldVerts.length;
        remap.set(vi, ni);
        orderedOldVerts.push(vi);
      }
      newIndices.push(ni);
    }
  }

  const outGeo = new THREE.BufferGeometry();
  const nVerts = orderedOldVerts.length;

  for (const name of attrNames) {
    const srcAttr = srcGeo.attributes[name];
    const itemSize = srcAttr.itemSize;
    const ArrType = srcAttr.array.constructor;
    const arr = new ArrType(nVerts * itemSize);
    for (let ni = 0; ni < nVerts; ni += 1) {
      const oi = orderedOldVerts[ni];
      for (let k = 0; k < itemSize; k += 1) {
        arr[ni * itemSize + k] = srcAttr.array[oi * itemSize + k];
      }
    }
    outGeo.setAttribute(name, new THREE.BufferAttribute(arr, itemSize, srcAttr.normalized));
  }

  outGeo.setIndex(newIndices);
  if (toLocalMatrix) {
    outGeo.applyMatrix4(toLocalMatrix);
  }
  return outGeo;
}

/**
 * Envolve um nó existente de roda (ex.: `tire_4..7` do Motorhome ou `Calliper_*` do Corvette)
 * em um par `steerPivot -> spinPivot` alinhado aos eixos do veículo (`+X` = giro, `+Y` = esterço),
 * independentemente de rotações internas de 180° nos nós originais do GLB!
 */
function wrapNamedWheelNode(wheelObj, wrapper, isBike = false) {
  wrapper.updateMatrixWorld(true);
  const invWrap = new THREE.Matrix4().copy(wrapper.matrixWorld).invert();
  const box = new THREE.Box3().setFromObject(wheelObj);
  const centerWorld = new THREE.Vector3();
  const sizeWorld = new THREE.Vector3();
  box.getCenter(centerWorld);
  box.getSize(sizeWorld);

  const centerLocal = centerWorld.clone().applyMatrix4(invWrap);
  const radius = Math.max(0.18, Math.max(sizeWorld.y, sizeWorld.z) * 0.5);
  const isFront = centerLocal.z > 0.15;

  // Matriz local do wheelObj relativa ao `wrapper`
  const objInWrap = new THREE.Matrix4().multiplyMatrices(invWrap, wheelObj.matrixWorld);
  const pivotOffset = new THREE.Matrix4().makeTranslation(-centerLocal.x, -centerLocal.y, -centerLocal.z);
  const relMatrix = new THREE.Matrix4().multiplyMatrices(pivotOffset, objInWrap);

  const steerPivot = new THREE.Group();
  steerPivot.position.copy(centerLocal);
  const spinPivot = new THREE.Group();
  steerPivot.add(spinPivot);

  if (wheelObj.parent) wheelObj.parent.remove(wheelObj);
  wheelObj.position.set(0, 0, 0);
  wheelObj.quaternion.identity();
  wheelObj.scale.set(1, 1, 1);
  wheelObj.applyMatrix4(relMatrix);
  spinPivot.add(wheelObj);
  wrapper.add(steerPivot);

  return {
    steerPivot,
    spinPivot,
    radius,
    isFront: isBike ? centerLocal.z > 0.25 : isFront
  };
}

/**
 * Extrai automaticamente as rodas de malhas únicas (Fiesta, Pontiac GTO, Cruze VCPD, Moto 004)
 * via componentes conexos soldados espacialmente, criando pivôs reais que giram e esterçam!
 */
function extractDisconnectedWheelMeshes(wrapper, { isBike = false } = {}) {
  wrapper.updateMatrixWorld(true);
  const invWrap = new THREE.Matrix4().copy(wrapper.matrixWorld).invert();
  const meshes = [];
  wrapper.traverse(obj => {
    if (obj.isMesh && !obj.isSkinnedMesh && obj.geometry?.attributes?.position) {
      meshes.push(obj);
    }
  });

  const extractedClusters = new Map(); // clusterKey -> { cx, cy, cz, radius, parts: [{ mat, geo }] }
  const v = new THREE.Vector3();

  for (const mesh of meshes) {
    const geo = mesh.geometry;
    // Ignora malhas multi-material complexas com groups para não quebrar índices de sub-materiais
    if (Array.isArray(mesh.material) && geo.groups && geo.groups.length > 1) continue;

    const pos = geo.attributes.position;
    const idx = geo.index;
    const vCount = pos.count;
    const triCount = Math.floor((idx ? idx.count : vCount) / 3);
    if (triCount < 16 || triCount > 30000) continue;

    const toWrap = new THREE.Matrix4().multiplyMatrices(invWrap, mesh.matrixWorld);
    const weldMap = new Map();
    const vToCluster = new Int32Array(vCount);
    const wrapPts = new Float32Array(vCount * 3);
    let nextCluster = 0;

    for (let i = 0; i < vCount; i += 1) {
      v.fromBufferAttribute(pos, i).applyMatrix4(toWrap);
      wrapPts[i * 3] = v.x;
      wrapPts[i * 3 + 1] = v.y;
      wrapPts[i * 3 + 2] = v.z;
      const key = `${Math.round(v.x * 500)},${Math.round(v.y * 500)},${Math.round(v.z * 500)}`;
      let cid = weldMap.get(key);
      if (cid === undefined) {
        cid = nextCluster++;
        weldMap.set(key, cid);
      }
      vToCluster[i] = cid;
    }

    const parent = new Int32Array(nextCluster);
    for (let i = 0; i < nextCluster; i += 1) parent[i] = i;
    const find = x => {
      let cur = x;
      while (parent[cur] !== cur) {
        parent[cur] = parent[parent[cur]];
        cur = parent[cur];
      }
      return cur;
    };

    for (let t = 0; t < triCount; t += 1) {
      const i0 = idx ? idx.getX(t * 3) : t * 3;
      const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
      const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
      const r0 = find(vToCluster[i0]);
      const r1 = find(vToCluster[i1]);
      const r2 = find(vToCluster[i2]);
      if (r0 !== r1) parent[r1] = r0;
      const r0b = find(r0);
      if (r0b !== r2) parent[r2] = r0b;
    }

    const comps = new Map();
    for (let t = 0; t < triCount; t += 1) {
      const i0 = idx ? idx.getX(t * 3) : t * 3;
      const root = find(vToCluster[i0]);
      let info = comps.get(root);
      if (!info) {
        info = {
          tris: [],
          minX: Infinity, maxX: -Infinity,
          minY: Infinity, maxY: -Infinity,
          minZ: Infinity, maxZ: -Infinity
        };
        comps.set(root, info);
      }
      info.tris.push(t);
      for (let k = 0; k < 3; k += 1) {
        const vi = idx ? idx.getX(t * 3 + k) : t * 3 + k;
        const wx = wrapPts[vi * 3];
        const wy = wrapPts[vi * 3 + 1];
        const wz = wrapPts[vi * 3 + 2];
        if (wx < info.minX) info.minX = wx;
        if (wx > info.maxX) info.maxX = wx;
        if (wy < info.minY) info.minY = wy;
        if (wy > info.maxY) info.maxY = wy;
        if (wz < info.minZ) info.minZ = wz;
        if (wz > info.maxZ) info.maxZ = wz;
      }
    }

    // Precisa sobrar carroceria na malha ou a malha inteira ser roda (ex.: partes da moto)
    const wheelTriSet = new Set();
    const matchedWheelComps = [];

    for (const info of comps.values()) {
      const sx = info.maxX - info.minX;
      const sy = info.maxY - info.minY;
      const sz = info.maxZ - info.minZ;
      const cx = (info.minX + info.maxX) * 0.5;
      const cy = (info.minY + info.maxY) * 0.5;
      const cz = (info.minZ + info.maxZ) * 0.5;

      const isWheel = isBike
        ? (sy > 0.25 && sz > 0.25 && Math.abs(sy - sz) < 0.14 && sx < 0.38 && cy > 0.2 && cy < 0.54 && Math.abs(cz) > 0.45)
        : (sy > 0.48 && sz > 0.48 && Math.abs(sy - sz) < 0.14 && sx < 0.48 && cy > 0.18 && cy < 0.54 && Math.abs(cx) > 0.52);

      if (isWheel) {
        matchedWheelComps.push({ info, cx, cy, cz, radius: Math.max(sy, sz) * 0.5 });
        for (const t of info.tris) wheelTriSet.add(t);
      }
    }

    if (!matchedWheelComps.length) continue;

    // Agrupa aros/discos/pneus concêntricos num mesmo eixo de roda (especialmente na Moto 004)
    for (const wc of matchedWheelComps) {
      const axleKey = isBike
        ? (wc.cz > 0 ? 'bike-front' : 'bike-rear')
        : `${wc.cx > 0 ? 'L' : 'R'}_${wc.cz > 0 ? 'F' : 'R'}`;

      let entry = extractedClusters.get(axleKey);
      if (!entry) {
        entry = {
          cx: isBike ? 0 : wc.cx,
          cy: wc.cy,
          cz: wc.cz,
          radius: wc.radius,
          parts: []
        };
        extractedClusters.set(axleKey, entry);
      } else {
        entry.radius = Math.max(entry.radius, wc.radius);
      }

      const wheelLocalMat = new THREE.Matrix4()
        .makeTranslation(-entry.cx, -entry.cy, -entry.cz)
        .multiply(toWrap);
      const wheelGeo = buildSubGeometryFromTriangles(geo, wc.info.tris, wheelLocalMat);
      if (wheelGeo) {
        entry.parts.push({ geo: wheelGeo, material: mesh.material });
      }
    }

    // Reconstrói a malha original sem os triângulos das rodas extraídas
    const bodyTris = [];
    for (let t = 0; t < triCount; t += 1) {
      if (!wheelTriSet.has(t)) bodyTris.push(t);
    }
    if (bodyTris.length === 0) {
      mesh.visible = false;
    } else {
      const nextBodyGeo = buildSubGeometryFromTriangles(geo, bodyTris, null);
      if (nextBodyGeo) mesh.geometry = nextBodyGeo;
    }
  }

  const wheelPivots = [];
  for (const entry of extractedClusters.values()) {
    const steerPivot = new THREE.Group();
    steerPivot.position.set(entry.cx, entry.cy, entry.cz);
    const spinPivot = new THREE.Group();
    steerPivot.add(spinPivot);

    for (const part of entry.parts) {
      const wm = new THREE.Mesh(part.geo, part.material);
      wm.castShadow = true;
      wm.receiveShadow = true;
      spinPivot.add(wm);
    }
    wrapper.add(steerPivot);
    wheelPivots.push({
      steerPivot,
      spinPivot,
      radius: Math.max(0.22, entry.radius),
      isFront: entry.cz > 0.15
    });
  }

  return wheelPivots;
}

/**
 * Cria a porta articulada do motorista (lado esquerdo `+X` em veículos que apontam para `+Z`),
 * pintada na cor do veículo + vidro fumê + cavidade escura de cabine (visível ao abrir a porta!).
 */
function buildDriverDoorRig(wrapper, { width = 2.0, length = 4.5, height = 1.4, bodyColor = '#ff2a85' } = {}) {
  wrapper.updateMatrixWorld(true);
  const v = new THREE.Vector3();
  const invWrap = new THREE.Matrix4().copy(wrapper.matrixWorld).invert();
  let doorSideX = width * 0.49;

  wrapper.traverse(obj => {
    if (!obj.isMesh || !obj.geometry?.attributes?.position) return;
    const pos = obj.geometry.attributes.position;
    const toWrap = new THREE.Matrix4().multiplyMatrices(invWrap, obj.matrixWorld);
    const stride = Math.max(1, Math.floor(pos.count / 600));
    for (let i = 0; i < pos.count; i += stride) {
      v.fromBufferAttribute(pos, i).applyMatrix4(toWrap);
      if (v.x > 0.35 && Math.abs(v.z - 0.15) < 0.45 && v.y > 0.38 && v.y < 1.35) {
        if (v.x > doorSideX) doorSideX = v.x;
      }
    }
  });

  const doorLen = Math.min(1.18, Math.max(0.86, length * 0.24));
  const lowerH = Math.min(0.62, Math.max(0.42, height * 0.34));
  const hingeY = Math.min(0.68, Math.max(0.48, height * 0.36));
  const hingeZ = Math.min(1.65, length * 0.17);

  const paintMat = new THREE.MeshStandardMaterial({
    color: bodyColor || '#dce1e9',
    roughness: 0.28,
    metalness: 0.38,
    envMapIntensity: 1.35
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#182232',
    roughness: 0.12,
    metalness: 0.75,
    transparent: true,
    opacity: 0.72
  });
  const interiorMat = new THREE.MeshStandardMaterial({
    color: '#0b0e15',
    roughness: 0.92,
    metalness: 0.05
  });

  // Cavidade escura do interior da cabine + banco do motorista (visível somente quando a porta abre!)
  const cabinCavity = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, lowerH * 1.42, doorLen * 0.92),
    interiorMat
  );
  cabinCavity.position.set(doorSideX - 0.055, hingeY + 0.14, hingeZ - doorLen * 0.48);
  cabinCavity.visible = false;
  wrapper.add(cabinCavity);

  // Dobradiça dianteira da porta esquerda (`+X`): `rotation.y = +angle` abre a porta para fora!
  const doorHinge = new THREE.Group();
  doorHinge.position.set(doorSideX + 0.006, hingeY, hingeZ);
  doorHinge.visible = false;

  const panel = new THREE.Mesh(new THREE.BoxGeometry(0.048, lowerH, doorLen), paintMat);
  panel.position.set(0, 0, -doorLen * 0.5);
  panel.castShadow = true;

  const innerTrim = new THREE.Mesh(new THREE.BoxGeometry(0.025, lowerH * 0.9, doorLen * 0.92), interiorMat);
  innerTrim.position.set(-0.024, 0, -doorLen * 0.5);

  const windowPane = new THREE.Mesh(new THREE.BoxGeometry(0.024, lowerH * 0.62, doorLen * 0.82), glassMat);
  windowPane.position.set(-0.01, lowerH * 0.76, -doorLen * 0.52);

  const handle = new THREE.Mesh(
    new THREE.BoxGeometry(0.032, 0.036, 0.14),
    new THREE.MeshStandardMaterial({ color: '#1b1f2a', roughness: 0.4, metalness: 0.6 })
  );
  handle.position.set(0.026, lowerH * 0.24, -doorLen * 0.82);

  doorHinge.add(panel, innerTrim, windowPane, handle);
  wrapper.add(doorHinge);

  return {
    doorHinge,
    cabinCavity,
    paintMat,
    setAngle(rad) {
      const clamped = Math.max(0, Math.min(1.25, rad));
      const open = clamped > 0.012;
      doorHinge.visible = open;
      cabinCavity.visible = open;
      // Na lateral +X com dobradiça em +Z e porta indo para -Z, girar em -Y abre a porta para fora (+X)!
      doorHinge.rotation.y = -clamped;
    }
  };
}

/**
 * Normaliza qualquer cena GLB (carro, moto, motorhome) para a escala física exata do jogo:
 * - Rotaciona `yawOffset` para que a dianteira do veículo aponte em +Z;
 * - Escala pelo comprimento alvo (`targetLength`);
 * - Centraliza X/Z em (0, 0) e apoia os pneus exatamente no chão (`minY = 0`);
 * - Extrai/envolve todas as rodas para girarem proporcionalmente à velocidade e esterçarem nas curvas;
 * - Equipa porta do motorista articulada para a animação de entrar/sair do veículo!
 */
export function instantiateNormalizedVehicle(gltf, {
  targetLength = 4.5,
  yawOffset = 0,
  tintColor = null,
  isBike = false,
  bodyColor = '#ff2a85'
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
  wrapper.updateMatrixWorld(true);

  const tintTargets = [];
  let sampledBodyHex = bodyColor || tintColor || '#dce1e9';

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
    } else if (!bodyColor && obj.material && !Array.isArray(obj.material) && obj.material.color && /paint|body|camper/i.test(obj.material.name || '')) {
      sampledBodyHex = `#${obj.material.color.getHexString()}`;
    }
  });

  // 1. Tenta localizar nós nomeados de roda (Motorhome Triple E Commander e Corvette Stingray)
  const namedWheelNodes = [];
  pivot.traverse(obj => {
    if (/^(tire_4|tire001_5|tire002_6|tire003_7|Calliper_Front_L_02|Calliper_Front_R_03|Calliper_Rear_L_04|Calliper_Rear_R_05)$/.test(obj.name || '')) {
      namedWheelNodes.push(obj);
    }
  });

  let wheelPivots = [];
  if (namedWheelNodes.length >= 2) {
    wheelPivots = namedWheelNodes.map(wNode => wrapNamedWheelNode(wNode, wrapper, isBike));
  } else {
    wheelPivots = extractDisconnectedWheelMeshes(wrapper, { isBike });
  }

  // 2. Porta articulada do motorista (para todos os carros/motorhome, exceto motos)
  const scaledW = size.x * scale;
  const scaledH = size.y * scale;
  const scaledL = size.z * scale;
  const doorRig = isBike ? null : buildDriverDoorRig(wrapper, {
    width: scaledW,
    length: scaledL,
    height: scaledH,
    bodyColor: tintColor || sampledBodyHex
  });

  return {
    node: wrapper,
    wheelCount: wheelPivots.length,
    setColor: hex => {
      for (const m of tintTargets) {
        if (m.color) m.color.set(hex);
      }
      if (doorRig?.paintMat?.color) {
        doorRig.paintMat.color.set(hex);
      }
    },
    updateWheels(dt, speed, steer = 0) {
      const steerAngle = -steer * (isBike ? 0.28 : 0.44);
      for (const wp of wheelPivots) {
        // Avançar em +Z faz o topo da roda ir para +Z -> rotação positiva em +X (`+speed * dt / radius`)!
        wp.spinPivot.rotation.x += (speed * dt) / wp.radius;
        if (wp.isFront) {
          wp.steerPivot.rotation.y = steerAngle;
        }
      }
    },
    setDoorAngle(rad) {
      doorRig?.setAngle(rad);
    }
  };
}

/**
 * Converte cada cidadão estático em A-pose do `citizen_npc_pack_1_character_lowpoly_mobile.glb`
 * em um personagem `SkinnedMesh` real de 6 ossos (`hips`, `torso`, `head`, `armL`, `armR`, `legL`, `legR`):
 * - Abaixa os braços que vinham abertos em A-pose para ficarem relaxados naturalmente ao lado do corpo;
 * - Anima braços, pernas, quadril e cabeça durante caminhada, corrida/fuga e respiração em idle!
 */
export function buildArticulatedCitizenTemplate(id, meshes) {
  const worldBox = new THREE.Box3();
  for (const m of meshes) worldBox.expandByObject(m);

  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  worldBox.getSize(size);
  worldBox.getCenter(center);

  const targetHeight = 1.74;
  const scale = targetHeight / Math.max(0.2, size.y);

  let bodyMeshSrc = null;
  const headMeshesSrc = [];
  for (const m of meshes) {
    if (/BODY/i.test(m.name || '')) bodyMeshSrc = m;
    else headMeshesSrc.push(m);
  }
  if (!bodyMeshSrc) bodyMeshSrc = meshes[0];

  // Normaliza a geometria do corpo para metros reais, centrada em X/Z e pés em Y = 0
  const bodyGeo = bodyMeshSrc.geometry.clone();
  bodyGeo.applyMatrix4(bodyMeshSrc.matrixWorld);
  bodyGeo.translate(-center.x, -worldBox.min.y, -center.z);
  bodyGeo.scale(scale, scale, scale);

  const pos = bodyGeo.attributes.position;
  let bodyMinY = Infinity;
  let bodyMaxY = -Infinity;
  let maxAdx = 0;
  let handY = 0;

  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    if (y < bodyMinY) bodyMinY = y;
    if (y > bodyMaxY) bodyMaxY = y;
    if (Math.abs(x) > maxAdx) {
      maxAdx = Math.abs(x);
      handY = y;
    }
  }

  const bodyH = Math.max(0.4, bodyMaxY - bodyMinY);
  const shoulderX = 0.185;
  const shoulderY = bodyMinY + bodyH * 0.87;
  const hipX = 0.10;
  const hipY = bodyMinY + bodyH * 0.47;

  // 1. Dobra os braços abertos da A-pose para baixo (~82° abaixo da horizontal, junto ao corpo!)
  const curArmAngle = Math.atan2(shoulderY - handY, Math.max(0.05, maxAdx - shoulderX));
  const desiredArmAngle = 1.43;
  const adduction = Math.max(0, desiredArmAngle - curArmAngle);

  const skinIndices = new Uint16Array(pos.count * 4);
  const skinWeights = new Float32Array(pos.count * 4);
  // Bone indices: 0 = root/hips, 1 = torso, 2 = armL (+X), 3 = armR (-X), 4 = legL (+X), 5 = legR (-X)

  for (let i = 0; i < pos.count; i += 1) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    const z = pos.getZ(i);
    const ny = (y - bodyMinY) / bodyH;
    const adx = Math.abs(x);

    // Pesos de skinning antes da rotação (onde o braço A-pose é perfeitamente separável por |x| > 0.175!)
    if (ny > 0.44 && adx > 0.175) {
      const armWeight = Math.min(1, (adx - 0.175) / 0.075);
      const sign = x >= 0 ? 1 : -1;
      const sx = sign * shoulderX;
      const rx = x - sx;
      const ry = y - shoulderY;
      const theta = -sign * adduction * armWeight;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);
      x = sx + rx * cosT - ry * sinT;
      y = shoulderY + rx * sinT + ry * cosT;
      pos.setXYZ(i, x, y, z);

      const armBoneIdx = sign > 0 ? 2 : 3;
      skinIndices[i * 4] = armBoneIdx;
      skinIndices[i * 4 + 1] = 1;
      skinWeights[i * 4] = armWeight;
      skinWeights[i * 4 + 1] = 1 - armWeight;
    } else if (ny < 0.49) {
      const legWeight = Math.min(1, Math.max(0, (0.49 - ny) / 0.08));
      const legBoneIdx = x >= 0 ? 4 : 5;
      skinIndices[i * 4] = legBoneIdx;
      skinIndices[i * 4 + 1] = 0;
      skinWeights[i * 4] = legWeight;
      skinWeights[i * 4 + 1] = 1 - legWeight;
    } else {
      const torsoWeight = Math.min(1, Math.max(0, (ny - 0.45) / 0.1));
      skinIndices[i * 4] = 1;
      skinIndices[i * 4 + 1] = 0;
      skinWeights[i * 4] = torsoWeight;
      skinWeights[i * 4 + 1] = 1 - torsoWeight;
    }
  }

  bodyGeo.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndices, 4));
  bodyGeo.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeights, 4));
  bodyGeo.computeVertexNormals();
  bodyGeo.computeBoundingSphere();

  const headParts = headMeshesSrc.map(hm => {
    const hGeo = hm.geometry.clone();
    hGeo.applyMatrix4(hm.matrixWorld);
    hGeo.translate(-center.x, -worldBox.min.y, -center.z);
    hGeo.scale(scale, scale, scale);
    hGeo.translate(0, -(bodyMaxY - 0.02), 0);
    hGeo.computeBoundingSphere();
    return { geo: hGeo, material: hm.material };
  });

  return {
    id,
    bodyGeo,
    bodyMaterial: bodyMeshSrc.material,
    headParts,
    pivots: {
      hipsY: hipY,
      torsoRelY: 0.08,
      neckRelY: (bodyMaxY - 0.02) - (hipY + 0.08),
      shoulderX,
      shoulderRelY: shoulderY - (hipY + 0.08),
      hipX
    }
  };
}

/**
 * Instancia um cidadão articulado a partir de um template `citizenTemplates[i]`.
 */
export function instantiateArticulatedCitizen(template) {
  if (!template || !template.bodyGeo) return null;

  const root = new THREE.Group();
  root.name = `citizen-${template.id}`;

  const { hipsY, torsoRelY, neckRelY, shoulderX, shoulderRelY, hipX } = template.pivots;

  const hipsBone = new THREE.Bone();
  hipsBone.name = 'hips';
  hipsBone.position.set(0, hipsY, 0);

  const torsoBone = new THREE.Bone();
  torsoBone.name = 'torso';
  torsoBone.position.set(0, torsoRelY, 0);
  hipsBone.add(torsoBone);

  const armLBone = new THREE.Bone();
  armLBone.name = 'armL';
  armLBone.position.set(shoulderX, shoulderRelY, 0);
  torsoBone.add(armLBone);

  const armRBone = new THREE.Bone();
  armRBone.name = 'armR';
  armRBone.position.set(-shoulderX, shoulderRelY, 0);
  torsoBone.add(armRBone);

  const legLBone = new THREE.Bone();
  legLBone.name = 'legL';
  legLBone.position.set(hipX, 0, 0);
  hipsBone.add(legLBone);

  const legRBone = new THREE.Bone();
  legRBone.name = 'legR';
  legRBone.position.set(-hipX, 0, 0);
  hipsBone.add(legRBone);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, neckRelY, 0);
  for (const hp of template.headParts) {
    const hm = new THREE.Mesh(hp.geo, hp.material);
    hm.castShadow = true;
    hm.receiveShadow = true;
    headPivot.add(hm);
  }
  torsoBone.add(headPivot);

  const skinnedBody = new THREE.SkinnedMesh(template.bodyGeo, template.bodyMaterial);
  skinnedBody.castShadow = true;
  skinnedBody.receiveShadow = true;
  skinnedBody.frustumCulled = false;

  root.add(hipsBone);
  root.add(skinnedBody);
  root.updateMatrixWorld(true);

  const skeleton = new THREE.Skeleton([hipsBone, torsoBone, armLBone, armRBone, legLBone, legRBone]);
  skinnedBody.bind(skeleton, skinnedBody.matrixWorld);

  let phase = Math.random() * Math.PI * 2;
  let idleTime = Math.random() * 10;
  let blendMove = 0;

  function animateCitizen(dt, speed, activity = 'walk') {
    idleTime += dt;

    // 1. Deitado tomando sol na cadeira espreguiçadeira sob o guarda-sol em Vice Beach!
    if (activity === 'sunbathe') {
      const breath = Math.sin(idleTime * 1.6);
      hipsBone.position.y = 0.42;
      hipsBone.rotation.set(-1.12, 0, 0);
      torsoBone.rotation.set(0.18 + breath * 0.02, 0, 0);
      legLBone.rotation.set(0.28, 0, 0.06);
      legRBone.rotation.set(0.28, 0, -0.06);
      armLBone.rotation.set(0.25, 0, -0.18);
      armRBone.rotation.set(0.25, 0, 0.18);
      headPivot.rotation.set(0.28, Math.sin(idleTime * 0.5) * 0.15, 0);
      return;
    }

    // 2. Jogando Vôlei de Praia / Altinha / Fazendo "Ola" na areia!
    if (activity === 'volleyball' || activity === 'altinha') {
      phase += dt * (activity === 'volleyball' ? 3.8 : 4.8);
      const jump = Math.max(0, Math.sin(phase));
      hipsBone.position.y = hipsY + jump * (activity === 'volleyball' ? 0.34 : 0.12);
      torsoBone.rotation.set(-jump * 0.18, Math.sin(phase * 0.5) * 0.15, 0);
      if (activity === 'volleyball') {
        // Ergue os dois braços acima da cabeça para cortar/levantar a bola de vôlei!
        const raise = 0.55 + jump * 2.1;
        armLBone.rotation.set(-raise, 0, -0.12);
        armRBone.rotation.set(-raise, 0, 0.12);
        legLBone.rotation.set(jump * 0.25, 0, 0);
        legRBone.rotation.set(-jump * 0.15, 0, 0);
      } else {
        // Altinha na praia: chuta/levanta a bola alternando os pés com braços abertos de equilíbrio!
        const kickL = Math.max(0, Math.sin(phase));
        const kickR = Math.max(0, -Math.sin(phase));
        legLBone.rotation.set(-kickL * 0.95, 0, 0);
        legRBone.rotation.set(-kickR * 0.95, 0, 0);
        armLBone.rotation.set(-0.35 - kickR * 0.4, 0, -0.22);
        armRBone.rotation.set(-0.35 - kickL * 0.4, 0, 0.22);
      }
      headPivot.rotation.set(-0.25, Math.sin(phase) * 0.12, 0);
      return;
    }

    const moving = speed > 0.18;
    const targetBlend = moving ? 1 : 0;
    blendMove += (targetBlend - blendMove) * Math.min(1, dt * 9);

    if (moving) {
      const runFactor = Math.max(0, Math.min(1, (speed - 2.4) / 3.2));
      const freq = 4.2 + speed * 1.45;
      phase += dt * freq;

      const s = Math.sin(phase);
      const c = Math.cos(phase);
      const stride = (0.42 + runFactor * 0.44) * blendMove;
      const armSwing = (0.36 + runFactor * 0.46) * blendMove;
      const bounce = Math.abs(Math.cos(phase)) * (0.026 + runFactor * 0.036) * blendMove;

      hipsBone.position.y = hipsY + bounce;
      hipsBone.rotation.y = s * 0.07 * blendMove;
      torsoBone.rotation.x = (0.04 + runFactor * 0.16) * blendMove;
      torsoBone.rotation.y = -s * 0.11 * blendMove;
      torsoBone.rotation.z = c * 0.025 * blendMove;

      // Em Three.js: rotação negativa em X avança um membro pendente (-Y) para frente (+Z)!
      legLBone.rotation.x = -s * stride;
      legRBone.rotation.x = s * stride;

      // Braços balançam em oposição às pernas (perna esquerda à frente -> braço direito à frente!)
      armLBone.rotation.x = s * armSwing - runFactor * 0.18;
      armRBone.rotation.x = -s * armSwing - runFactor * 0.18;
      armLBone.rotation.z = -0.03 - runFactor * 0.05;
      armRBone.rotation.z = 0.03 + runFactor * 0.05;

      headPivot.rotation.y = -s * 0.05 + Math.sin(idleTime * 0.9) * 0.08;
      headPivot.rotation.x = -runFactor * 0.08;
    } else {
      const breath = Math.sin(idleTime * 2.1);
      hipsBone.position.y = hipsY + breath * 0.008;
      hipsBone.rotation.y *= 0.85;
      torsoBone.rotation.x = breath * 0.018;
      torsoBone.rotation.y = Math.sin(idleTime * 0.7) * 0.04;
      torsoBone.rotation.z = 0;
      legLBone.rotation.x *= 0.84;
      legRBone.rotation.x *= 0.84;
      armLBone.rotation.x = armLBone.rotation.x * 0.84 + breath * 0.015;
      armRBone.rotation.x = armRBone.rotation.x * 0.84 - breath * 0.015;
      armLBone.rotation.z = -0.025;
      armRBone.rotation.z = 0.025;
      headPivot.rotation.y = Math.sin(idleTime * 0.85) * 0.18;
      headPivot.rotation.x = Math.cos(idleTime * 0.6) * 0.04;
    }
  }

  return { node: root, animateCitizen };
}

/**
 * Extrai e prepara os 14 cidadãos articulados do pacote `citizen_npc_pack_1_character_lowpoly_mobile.glb`.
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
    templates.push(buildArticulatedCitizenTemplate(id, meshes));
  }

  citizenTemplates = templates;
  return templates;
}

/**
 * Re-mapeia os nomes de ossos de qualquer clipe `.glb` do Mixamo para os nomes exatos dos ossos do modelo alvo.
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

    if (clean === 'hips' && prop === 'position') continue;

    const clonedTrack = t.clone();
    clonedTrack.name = `${mappedBone}.${prop}`;
    tracks.push(clonedTrack);
  }

  if (!tracks.length) return null;
  return new THREE.AnimationClip(clip.name || 'mixamo-clip', clip.duration, tracks);
}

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
 * - Rotações biomecânicas exatas em ESPAÇO GLOBAL (`WORLD_X`, `WORLD_Y`, `WORLD_Z`) convertidas
 *   para o espaço de cada osso + interpolação suave (`slerp`) entre poses (zero movimentos robóticos!);
 * - Respiração e transferência de peso naturais em idle;
 * - Ciclo de marcha humana de 2 harmônicos (ataque de calcanhar, passagem de joelho flexionado, impulsão);
 * - Animação dedicada de abrir a porta do carro, abaixar a cabeça, entrar no banco e fechar a porta (`enterCar` / `exitCar`);
 * - Pose montado na moto (`bike`) e cambalhota de acidente (`ragdoll`).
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

    for (let i = 1; i < gltf.animations.length; i += 1) {
      const c = gltf.animations[i];
      for (const [role, regex] of Object.entries(MIXAMO_CLIP_PATTERNS)) {
        if (!actions[role] && regex.test(c.name || '')) {
          actions[role] = mixer.clipAction(c);
        }
      }
    }
  }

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

  const holder = new THREE.Group();
  holder.add(model);
  holder.updateMatrixWorld(true);

  const idleQuats = {};
  const smoothedQuats = {};
  for (const [k, b] of Object.entries(bones)) {
    idleQuats[k] = b.quaternion.clone();
    smoothedQuats[k] = b.quaternion.clone();
  }

  const tmpParentWorldQuat = new THREE.Quaternion();
  const tmpInvParentQuat = new THREE.Quaternion();
  const tmpWorldDelta = new THREE.Quaternion();
  const tmpStepQuat = new THREE.Quaternion();
  const tmpTargetLocal = new THREE.Quaternion();

  /**
   * Aplica rotações anatômicas definidas nos eixos do personagem (`holder`: +X esquerda, +Y cima, +Z frente)
   * independentemente de eixos revirados do exportador Mixamo/FBX, com amortecimento temporal suave (`slerp`)!
   */
  function applyCharSpaceRotations(boneKey, ops, smoothAlpha = 1) {
    const bone = bones[boneKey];
    if (!bone) return;
    const baseQ = idleQuats[boneKey];

    if (!ops || ops.length === 0) {
      tmpTargetLocal.copy(baseQ);
    } else {
      // Garante que a cadeia pai (ex.: coxa antes da canela) esteja atualizada no espaço do `holder`
      bone.parent.updateWorldMatrix(true, false);
      bone.parent.getWorldQuaternion(tmpParentWorldQuat);
      // Remove a rotação global do `holder` para trabalhar sempre nos eixos locais do personagem!
      holder.getWorldQuaternion(tmpStepQuat);
      tmpStepQuat.invert();
      tmpParentWorldQuat.premultiply(tmpStepQuat);

      tmpInvParentQuat.copy(tmpParentWorldQuat).invert();
      tmpWorldDelta.identity();
      for (let i = 0; i < ops.length; i += 1) {
        const [axis, angle] = ops[i];
        tmpStepQuat.setFromAxisAngle(axis, angle);
        tmpWorldDelta.premultiply(tmpStepQuat);
      }
      tmpTargetLocal.copy(tmpInvParentQuat).multiply(tmpWorldDelta).multiply(tmpParentWorldQuat).multiply(baseQ);
    }

    if (smoothAlpha >= 0.999) {
      smoothedQuats[boneKey].copy(tmpTargetLocal);
    } else {
      smoothedQuats[boneKey].slerp(tmpTargetLocal, smoothAlpha);
    }
    bone.quaternion.copy(smoothedQuats[boneKey]);
  }

  let stridePhase = 0;
  let breathTime = 0;
  let activeClipRole = 'idle';
  let smoothedOffsetY = 0;
  let smoothedOffsetZ = 0;
  let smoothedRoll = 0;

  function switchClipAction(desiredRole) {
    if (!mixer) return false;
    const targetAction = actions[desiredRole];
    if (!targetAction) {
      if (activeClipRole !== 'idle' && actions.idle) {
        actions[activeClipRole]?.fadeOut(0.18);
        actions.idle.reset().fadeIn(0.18).play();
        activeClipRole = 'idle';
      }
      return false;
    }
    if (activeClipRole !== desiredRole) {
      actions[activeClipRole]?.fadeOut(0.18);
      targetAction.reset().fadeIn(0.18).play();
      activeClipRole = desiredRole;
    }
    return true;
  }

  function animateRig(dt, speed, aiming = false, {
    mode = 'foot',
    steer = 0,
    ragdollTime = 0,
    doorProgress = 0,
    weaponGrip = 'none'
  } = {}) {
    const blend = Math.min(1, dt * 15);
    breathTime += dt;

    // 0. Modo Rendido à Polícia (`surrender` — mãos levantadas acima da cabeça!)
    if (mode === 'surrender') {
      switchClipAction('idle');
      if (mixer) mixer.update(dt * 0.2);
      model.position.set(baseModelPos.x, baseModelPos.y - 0.12, baseModelPos.z);
      holder.rotation.set(0, 0, 0);
      applyCharSpaceRotations('spine', [[WORLD_X, 0.08]], blend);
      applyCharSpaceRotations('leftUpLeg', [[WORLD_X, -0.35]], blend);
      applyCharSpaceRotations('rightUpLeg', [[WORLD_X, -0.35]], blend);
      applyCharSpaceRotations('leftLeg', [[WORLD_X, 0.65]], blend);
      applyCharSpaceRotations('rightLeg', [[WORLD_X, 0.65]], blend);
      applyCharSpaceRotations('leftArm', [[WORLD_X, -2.55], [WORLD_Z, 0.22]], blend);
      applyCharSpaceRotations('rightArm', [[WORLD_X, -2.55], [WORLD_Z, -0.22]], blend);
      applyCharSpaceRotations('leftForeArm', [[WORLD_X, -0.35]], blend);
      applyCharSpaceRotations('rightForeArm', [[WORLD_X, -0.35]], blend);
      return;
    }

    // 0b. Modo Sentado na Cabine da Roda-Gigante (`ferrisSit`)
    if (mode === 'ferrisSit') {
      switchClipAction('idle');
      if (mixer) mixer.update(dt * 0.2);
      model.position.set(baseModelPos.x, baseModelPos.y - 0.44, baseModelPos.z);
      holder.rotation.set(0, 0, 0);
      applyCharSpaceRotations('spine', [[WORLD_X, -0.05]], blend);
      applyCharSpaceRotations('neck', [[WORLD_Y, Math.sin(breathTime * 0.7) * 0.32]], blend);
      applyCharSpaceRotations('leftUpLeg', [[WORLD_X, -1.35], [WORLD_Z, 0.12]], blend);
      applyCharSpaceRotations('rightUpLeg', [[WORLD_X, -1.35], [WORLD_Z, -0.12]], blend);
      applyCharSpaceRotations('leftLeg', [[WORLD_X, 1.32]], blend);
      applyCharSpaceRotations('rightLeg', [[WORLD_X, 1.32]], blend);
      applyCharSpaceRotations('leftArm', [[WORLD_X, -0.55], [WORLD_Z, 0.18]], blend);
      applyCharSpaceRotations('rightArm', [[WORLD_X, -0.55], [WORLD_Z, -0.18]], blend);
      applyCharSpaceRotations('leftForeArm', [[WORLD_X, -0.5]], blend);
      applyCharSpaceRotations('rightForeArm', [[WORLD_X, -0.5]], blend);
      return;
    }

    // 1. Modo Queda / Ragdoll (acidente de moto ou atropelamento)
    if (mode === 'ragdoll') {
      const hasFallClip = switchClipAction('fall');
      if (mixer) mixer.update(dt);
      if (!hasFallClip) {
        const tumble = Math.min(1, ragdollTime * 2.8);
        model.position.set(baseModelPos.x, baseModelPos.y * (1 - tumble * 0.8) + 0.18, baseModelPos.z);
        holder.rotation.set(-tumble * (Math.PI * 0.48), 0, Math.sin(ragdollTime * 9) * 0.32 * (1 - tumble * 0.6));
        const flail = Math.sin(ragdollTime * 13) * (1 - tumble * 0.75);
        applyCharSpaceRotations('spine', [[WORLD_X, 0.25 * (1 - tumble)]], blend);
        applyCharSpaceRotations('leftArm', [[WORLD_Z, 0.85], [WORLD_X, -0.45 + flail * 0.4]], blend);
        applyCharSpaceRotations('rightArm', [[WORLD_Z, -0.85], [WORLD_X, -0.45 - flail * 0.4]], blend);
        applyCharSpaceRotations('leftForeArm', [[WORLD_X, -0.5]], blend);
        applyCharSpaceRotations('rightForeArm', [[WORLD_X, -0.5]], blend);
        applyCharSpaceRotations('leftUpLeg', [[WORLD_X, -0.45 - flail * 0.3], [WORLD_Z, 0.18]], blend);
        applyCharSpaceRotations('rightUpLeg', [[WORLD_X, -0.2 + flail * 0.3], [WORLD_Z, -0.18]], blend);
        applyCharSpaceRotations('leftLeg', [[WORLD_X, 0.55]], blend);
        applyCharSpaceRotations('rightLeg', [[WORLD_X, 0.4]], blend);
      }
      return;
    }

    // 2. Modo Entrando / Saindo do Carro (`enterCar` / `exitCar`):
    //    0.00..0.34 -> estica a mão na maçaneta e puxa a porta aberta;
    //    0.34..0.76 -> abaixa a cabeça sob o teto, levanta a perna direita e senta no banco;
    //    0.76..1.00 -> sentado ao volante puxando a porta para fechar!
    if (mode === 'enterCar' || mode === 'exitCar') {
      switchClipAction('idle');
      if (mixer) mixer.update(dt * 0.2);

      const p = mode === 'exitCar' ? (1 - doorProgress) : doorProgress;
      const reach = p < 0.36
        ? Math.sin((p / 0.36) * Math.PI * 0.5)
        : Math.max(0, 1 - (p - 0.36) / 0.25);
      const sitT = Math.max(0, Math.min(1, (p - 0.30) / 0.46));
      const duck = Math.sin(Math.max(0, Math.min(1, (p - 0.24) / 0.52)) * Math.PI);
      const pullClose = p > 0.72 ? Math.sin(((p - 0.72) / 0.28) * Math.PI) : 0;

      holder.rotation.set(0, 0, 0);
      model.position.set(
        baseModelPos.x,
        baseModelPos.y - sitT * 0.44 - duck * 0.12,
        baseModelPos.z
      );

      applyCharSpaceRotations('hips', [[WORLD_Y, (1 - sitT) * 0.08]], blend);
      applyCharSpaceRotations('spine', [[WORLD_X, duck * 0.38 - sitT * 0.08]], blend);
      applyCharSpaceRotations('chest', [[WORLD_X, duck * 0.22]], blend);
      applyCharSpaceRotations('neck', [[WORLD_X, duck * 0.28]], blend);

      // Pernas: passo lateral para dentro da cabine -> posição sentada nos pedais
      const stepLift = Math.sin(sitT * Math.PI);
      applyCharSpaceRotations('rightUpLeg', [
        [WORLD_X, -sitT * 1.32 - stepLift * 0.35],
        [WORLD_Z, -sitT * 0.1]
      ], blend);
      applyCharSpaceRotations('leftUpLeg', [
        [WORLD_X, -sitT * 1.32],
        [WORLD_Z, sitT * 0.1 + pullClose * 0.08]
      ], blend);
      applyCharSpaceRotations('rightLeg', [[WORLD_X, sitT * 1.24 + stepLift * 0.38]], blend);
      applyCharSpaceRotations('leftLeg', [[WORLD_X, sitT * 1.24]], blend);
      applyCharSpaceRotations('leftFoot', [[WORLD_X, -sitT * 0.15]], blend);
      applyCharSpaceRotations('rightFoot', [[WORLD_X, -sitT * 0.15]], blend);

      // Braço esquerdo alcança a maçaneta / puxa a porta ao fechar; braço direito vai ao volante!
      applyCharSpaceRotations('leftArm', [
        [WORLD_X, -(reach * 0.92 + sitT * 0.88 + pullClose * 0.25)],
        [WORLD_Z, pullClose * 0.42 - sitT * 0.16]
      ], blend);
      applyCharSpaceRotations('leftForeArm', [[WORLD_X, -(0.35 + reach * 0.35 + pullClose * 0.3)]], blend);
      applyCharSpaceRotations('rightArm', [
        [WORLD_X, -(reach * 0.45 + sitT * 0.92)],
        [WORLD_Z, sitT * 0.18]
      ], blend);
      applyCharSpaceRotations('rightForeArm', [[WORLD_X, -(0.28 + sitT * 0.38)]], blend);
      return;
    }

    // 3. Modo Montado na Moto (`bike`): tronco inclinado à frente, joelhos abraçando o tanque e mãos no guidão!
    if (mode === 'bike') {
      const hasBikeClip = switchClipAction('bike');
      if (mixer) mixer.update(dt);
      holder.rotation.set(0, 0, steer * 0.22);
      model.position.set(baseModelPos.x, baseModelPos.y - 0.20, baseModelPos.z - 0.12);

      if (!hasBikeClip) {
        const speedLean = Math.min(0.18, Math.abs(speed) * 0.005);
        applyCharSpaceRotations('hips', [], blend);
        applyCharSpaceRotations('spine', [[WORLD_X, 0.38 + speedLean]], blend);
        applyCharSpaceRotations('chest', [[WORLD_X, 0.18], [WORLD_Y, -steer * 0.14]], blend);
        applyCharSpaceRotations('neck', [[WORLD_X, -0.44 - speedLean * 0.5], [WORLD_Y, -steer * 0.1]], blend);
        applyCharSpaceRotations('leftUpLeg', [[WORLD_X, -0.92], [WORLD_Z, 0.34]], blend);
        applyCharSpaceRotations('rightUpLeg', [[WORLD_X, -0.92], [WORLD_Z, -0.34]], blend);
        applyCharSpaceRotations('leftLeg', [[WORLD_X, 1.28]], blend);
        applyCharSpaceRotations('rightLeg', [[WORLD_X, 1.28]], blend);
        applyCharSpaceRotations('leftFoot', [[WORLD_X, 0.15]], blend);
        applyCharSpaceRotations('rightFoot', [[WORLD_X, 0.15]], blend);
        applyCharSpaceRotations('leftArm', [[WORLD_X, -0.92 + steer * 0.1], [WORLD_Z, -0.12]], blend);
        applyCharSpaceRotations('rightArm', [[WORLD_X, -0.92 - steer * 0.1], [WORLD_Z, 0.12]], blend);
        applyCharSpaceRotations('leftForeArm', [[WORLD_X, -0.34]], blend);
        applyCharSpaceRotations('rightForeArm', [[WORLD_X, -0.34]], blend);
      }
      return;
    }

    // 4. Modo A Pé (Idle Natural / Caminhada Fluida / Corrida Atlética / Pulo / Mira)
    const isRunning = speed > 6.2;
    const isWalking = speed > 0.22;
    const desiredClip = mode === 'jump' ? 'jump' : isRunning ? 'run' : isWalking ? 'walk' : aiming ? 'aim' : 'idle';
    const usingDedicatedClip = desiredClip !== 'idle' && switchClipAction(desiredClip);
    if (!usingDedicatedClip) switchClipAction('idle');

    // Congela a pose base simétrica enquanto anda/corre para que o clipe de idle assimétrico não entorte a passada!
    if (mixer) mixer.update(isWalking && !usingDedicatedClip ? 0 : dt);
    if (usingDedicatedClip) {
      holder.rotation.set(0, 0, 0);
      model.position.copy(baseModelPos);
      return;
    }

    if (mode === 'jump') {
      smoothedOffsetY += (0.04 - smoothedOffsetY) * blend;
      model.position.set(baseModelPos.x, baseModelPos.y + smoothedOffsetY, baseModelPos.z);
      holder.rotation.set(0, 0, steer * 0.08);
      applyCharSpaceRotations('spine', [[WORLD_X, 0.14]], blend);
      applyCharSpaceRotations('chest', [[WORLD_X, 0.08]], blend);
      applyCharSpaceRotations('neck', [[WORLD_X, -0.12]], blend);
      applyCharSpaceRotations('leftUpLeg', [[WORLD_X, -0.68]], blend);
      applyCharSpaceRotations('rightUpLeg', [[WORLD_X, 0.24]], blend);
      applyCharSpaceRotations('leftLeg', [[WORLD_X, 0.92]], blend);
      applyCharSpaceRotations('rightLeg', [[WORLD_X, 0.58]], blend);
      applyCharSpaceRotations('leftArm', [[WORLD_X, -0.48], [WORLD_Z, 0.22]], blend);
      applyCharSpaceRotations('rightArm', aiming ? [[WORLD_X, -1.42]] : [[WORLD_X, 0.25], [WORLD_Z, -0.22]], blend);
      applyCharSpaceRotations('leftForeArm', [[WORLD_X, -0.62]], blend);
      applyCharSpaceRotations('rightForeArm', [[WORLD_X, aiming ? -0.12 : -0.52]], blend);
      return;
    }

    if (isWalking) {
      const runFactor = Math.max(0, Math.min(1, (speed - 4.4) / 4.2));
      // Frequência angular calibrada para não deslizar os pés no chão (1 ciclo completo = 2 passos)
      const freq = 3.9 + speed * 0.92;
      stridePhase += dt * freq;

      const s = Math.sin(stridePhase);
      const c = Math.cos(stridePhase);
      const s2 = Math.sin(stridePhase * 2);
      const c2 = Math.cos(stridePhase * 2);

      // Oscilação vertical de marcha real: mais alto na meia-passada, mais baixo na dupla-apoio + fase aérea na corrida
      const verticalBob = (-c2 * (0.019 + runFactor * 0.028)) + (runFactor * 0.014);
      const lateralSway = c * (0.016 * (1 - runFactor * 0.5));
      smoothedOffsetY += (verticalBob - smoothedOffsetY) * blend;
      smoothedOffsetZ += (0 - smoothedOffsetZ) * blend;
      smoothedRoll += ((steer * 0.10) - smoothedRoll) * Math.min(1, dt * 8);

      model.position.set(baseModelPos.x + lateralSway, baseModelPos.y + smoothedOffsetY, baseModelPos.z);
      holder.rotation.set(0, 0, smoothedRoll);

      // Pélvis: rotação axial + leve queda pélvica de Trendelenburg (`WORLD_Z`) para naturalidade orgânica!
      const pelvicYaw = s * (0.075 + runFactor * 0.065);
      const pelvicTilt = s * (0.032 + runFactor * 0.02);
      applyCharSpaceRotations('hips', [[WORLD_Y, pelvicYaw], [WORLD_Z, pelvicTilt]], blend);

      // Tronco: inclinação progressiva à frente na corrida + contra-torção de ombros oposta à pélvis
      const forwardLean = 0.035 + runFactor * 0.17;
      applyCharSpaceRotations('spine', [
        [WORLD_X, forwardLean * 0.6 + s2 * 0.014],
        [WORLD_Y, -pelvicYaw * 0.85]
      ], blend);
      applyCharSpaceRotations('chest', [
        [WORLD_X, forwardLean * 0.45],
        [WORLD_Y, -pelvicYaw * 0.75],
        [WORLD_Z, -pelvicTilt * 0.6]
      ], blend);
      applyCharSpaceRotations('neck', [
        [WORLD_X, -forwardLean * 0.72],
        [WORLD_Y, pelvicYaw * 0.45]
      ], blend);

      // Ciclo assimétrico de coxas e joelhos (2 harmônicos):
      // - Quando `sL > 0` (perna à frente), coxa gira `-WORLD_X`;
      // - Joelho flexiona forte na passagem para frente (`c > 0`, tirando o pé do chão) e estende no toque do calcanhar!
      const thighFwdAmp = 0.36 + runFactor * 0.42;
      const thighBackAmp = 0.28 + runFactor * 0.36;
      const swingL = s >= 0 ? s * thighFwdAmp : s * thighBackAmp;
      const swingR = -s >= 0 ? -s * thighFwdAmp : -s * thighBackAmp;

      // Corrige a leve assimetria da pose estática da perna direita em `standing_man.glb`
      applyCharSpaceRotations('leftUpLeg', [[WORLD_X, -swingL - 0.03]], blend);
      applyCharSpaceRotations('rightUpLeg', [[WORLD_X, -swingR + 0.05], [WORLD_Z, 0.035]], blend);

      const passL = Math.max(0, c * 0.82 - s * 0.22);
      const impactL = Math.max(0, s * 0.28) * (1 - Math.max(0, c));
      const kneeL = 0.06 + (passL * (0.68 + runFactor * 0.62)) + impactL * 0.18;

      const passR = Math.max(0, -c * 0.82 + s * 0.22);
      const impactR = Math.max(0, -s * 0.28) * (1 - Math.max(0, -c));
      const kneeR = 0.06 + (passR * (0.68 + runFactor * 0.62)) + impactR * 0.18;

      applyCharSpaceRotations('leftLeg', [[WORLD_X, kneeL]], blend);
      applyCharSpaceRotations('rightLeg', [[WORLD_X, kneeR]], blend);

      // Tornozelos: dorsiflexão no calcanhar à frente (`-WORLD_X`) e impulsão na ponta do pé atrás (`+WORLD_X`)
      const ankleL = -s * 0.18 + Math.max(0, -s) * (0.18 + runFactor * 0.16);
      const ankleR = s * 0.18 + Math.max(0, s) * (0.18 + runFactor * 0.16);
      applyCharSpaceRotations('leftFoot', [[WORLD_X, ankleL]], blend);
      applyCharSpaceRotations('rightFoot', [[WORLD_X, ankleR]], blend);

      // Braços: postura tática dedicada para Pistola e Fuzil (ou balanço sagital natural desarmado!)
      const armFwd = 0.26 + runFactor * 0.44;
      const armBack = 0.20 + runFactor * 0.30;
      const armSwingL = -s >= 0 ? -s * armFwd : -s * armBack;
      const armSwingR = s >= 0 ? s * armFwd : s * armBack;

      if (weaponGrip === 'rifle') {
        if (aiming) {
          // Fuzil na visada de ombro: coronha firme no ombro direito e mão esquerda sustentando o guarda-mão!
          applyCharSpaceRotations('rightArm', [[WORLD_X, -1.24], [WORLD_Z, 0.16]], blend);
          applyCharSpaceRotations('rightForeArm', [[WORLD_X, -0.58], [WORLD_Y, 0.22]], blend);
          applyCharSpaceRotations('leftArm', [[WORLD_X, -1.28], [WORLD_Y, -0.44], [WORLD_Z, -0.18]], blend);
          applyCharSpaceRotations('leftForeArm', [[WORLD_X, -0.48]], blend);
        } else {
          // Patrulha tática (low-ready): fuzil cruzado junto ao peito com as duas mãos!
          const sway = s * 0.05;
          applyCharSpaceRotations('rightArm', [[WORLD_X, -0.62 + sway], [WORLD_Z, 0.22]], blend);
          applyCharSpaceRotations('rightForeArm', [[WORLD_X, -0.82], [WORLD_Y, 0.32]], blend);
          applyCharSpaceRotations('leftArm', [[WORLD_X, -0.78 - sway], [WORLD_Y, -0.48], [WORLD_Z, -0.22]], blend);
          applyCharSpaceRotations('leftForeArm', [[WORLD_X, -0.58]], blend);
        }
      } else if (weaponGrip === 'pistol') {
        if (aiming) {
          // Pistola Weaver/Isósceles: duas mãos alinhadas à frente na altura dos olhos!
          applyCharSpaceRotations('rightArm', [[WORLD_X, -1.44], [WORLD_Y, 0.12]], blend);
          applyCharSpaceRotations('rightForeArm', [[WORLD_X, -0.10]], blend);
          applyCharSpaceRotations('leftArm', [[WORLD_X, -1.40], [WORLD_Y, -0.28]], blend);
          applyCharSpaceRotations('leftForeArm', [[WORLD_X, -0.18]], blend);
        } else {
          // Correndo/andando com pistola pronta na mão direita
          applyCharSpaceRotations('leftArm', [[WORLD_X, -armSwingL - runFactor * 0.14], [WORLD_Z, -0.03]], blend);
          applyCharSpaceRotations('leftForeArm', [[WORLD_X, -(0.18 + runFactor * 0.72 + Math.max(0, armSwingL) * 0.32)]], blend);
          applyCharSpaceRotations('rightArm', [[WORLD_X, -0.42 - armSwingR * 0.25], [WORLD_Z, 0.08]], blend);
          applyCharSpaceRotations('rightForeArm', [[WORLD_X, -0.65]], blend);
        }
      } else {
        applyCharSpaceRotations('leftArm', [
          [WORLD_X, -armSwingL - runFactor * 0.14],
          [WORLD_Z, -0.03]
        ], blend);
        const elbowL = 0.18 + runFactor * 0.72 + Math.max(0, armSwingL) * 0.32;
        applyCharSpaceRotations('leftForeArm', [[WORLD_X, -elbowL]], blend);

        if (aiming) {
          applyCharSpaceRotations('rightArm', [[WORLD_X, -1.42], [WORLD_Y, 0.08]], blend);
          applyCharSpaceRotations('rightForeArm', [[WORLD_X, -0.14]], blend);
        } else {
          applyCharSpaceRotations('rightArm', [
            [WORLD_X, -armSwingR - runFactor * 0.14],
            [WORLD_Z, 0.03]
          ], blend);
          const elbowR = 0.18 + runFactor * 0.72 + Math.max(0, armSwingR) * 0.32;
          applyCharSpaceRotations('rightForeArm', [[WORLD_X, -elbowR]], blend);
        }
      }
      return;
    }

    // Idle respirando com micro-transferência natural de peso + empunhadura realista de Pistola e Fuzil!
    const breath = Math.sin(breathTime * 1.9);
    const weightShift = Math.sin(breathTime * 0.65);
    smoothedOffsetY += ((breath * 0.006) - smoothedOffsetY) * blend;
    smoothedRoll += (0 - smoothedRoll) * blend;
    model.position.set(baseModelPos.x + weightShift * 0.008, baseModelPos.y + smoothedOffsetY, baseModelPos.z);
    holder.rotation.set(0, 0, smoothedRoll);

    applyCharSpaceRotations('hips', [[WORLD_Z, weightShift * 0.015]], blend);
    applyCharSpaceRotations('spine', [[WORLD_X, breath * 0.014]], blend);
    applyCharSpaceRotations('chest', [[WORLD_X, breath * 0.016], [WORLD_Y, weightShift * 0.025]], blend);
    applyCharSpaceRotations('neck', [[WORLD_Y, -weightShift * 0.035]], blend);
    applyCharSpaceRotations('leftUpLeg', [], blend);
    applyCharSpaceRotations('rightUpLeg', [], blend);
    applyCharSpaceRotations('leftLeg', [], blend);
    applyCharSpaceRotations('rightLeg', [], blend);
    applyCharSpaceRotations('leftFoot', [], blend);
    applyCharSpaceRotations('rightFoot', [], blend);

    if (weaponGrip === 'rifle') {
      if (aiming) {
        applyCharSpaceRotations('rightArm', [[WORLD_X, -1.25], [WORLD_Z, 0.16]], blend);
        applyCharSpaceRotations('rightForeArm', [[WORLD_X, -0.58], [WORLD_Y, 0.22]], blend);
        applyCharSpaceRotations('leftArm', [[WORLD_X, -1.28], [WORLD_Y, -0.44], [WORLD_Z, -0.18]], blend);
        applyCharSpaceRotations('leftForeArm', [[WORLD_X, -0.48]], blend);
      } else {
        applyCharSpaceRotations('rightArm', [[WORLD_X, -0.56 + breath * 0.015], [WORLD_Z, 0.20]], blend);
        applyCharSpaceRotations('rightForeArm', [[WORLD_X, -0.82], [WORLD_Y, 0.30]], blend);
        applyCharSpaceRotations('leftArm', [[WORLD_X, -0.74 + breath * 0.015], [WORLD_Y, -0.46], [WORLD_Z, -0.20]], blend);
        applyCharSpaceRotations('leftForeArm', [[WORLD_X, -0.56]], blend);
      }
    } else if (weaponGrip === 'pistol') {
      if (aiming) {
        applyCharSpaceRotations('rightArm', [[WORLD_X, -1.45], [WORLD_Y, 0.12]], blend);
        applyCharSpaceRotations('rightForeArm', [[WORLD_X, -0.10]], blend);
        applyCharSpaceRotations('leftArm', [[WORLD_X, -1.40], [WORLD_Y, -0.28]], blend);
        applyCharSpaceRotations('leftForeArm', [[WORLD_X, -0.18]], blend);
      } else {
        applyCharSpaceRotations('leftArm', [[WORLD_X, breath * 0.015]], blend);
        applyCharSpaceRotations('leftForeArm', [[WORLD_X, -0.10]], blend);
        applyCharSpaceRotations('rightArm', [[WORLD_X, -0.36 + breath * 0.015], [WORLD_Z, 0.08]], blend);
        applyCharSpaceRotations('rightForeArm', [[WORLD_X, -0.62]], blend);
      }
    } else {
      applyCharSpaceRotations('leftArm', [[WORLD_X, breath * 0.015]], blend);
      applyCharSpaceRotations('leftForeArm', [[WORLD_X, -0.10]], blend);
      if (aiming) {
        applyCharSpaceRotations('rightArm', [[WORLD_X, -1.45], [WORLD_Y, 0.06]], blend);
        applyCharSpaceRotations('rightForeArm', [[WORLD_X, -0.12]], blend);
      } else {
        applyCharSpaceRotations('rightArm', [[WORLD_X, -breath * 0.015]], blend);
        applyCharSpaceRotations('rightForeArm', [[WORLD_X, -0.10]], blend);
      }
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
