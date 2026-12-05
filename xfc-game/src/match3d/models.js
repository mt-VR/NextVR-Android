import {labHairGeometry,labHairMaterial,CAREER_HAIR_ALIAS} from './hair-lab.js';
import {addPlayerAccessories} from './player-accessories.js';
import {classicFaceProfile,classicFaceGeometry,classicHairGeometry,classicHairMaterial,classicMaterial} from './classic-player.js';
import {bombapatchFaceEnabled,paintBombapatchFace} from './bombapatch-face.js';
import {attachLowPolySilhouette} from './low-poly.js';
import {anthemMouth,anthemSway} from './prematch.js';
// Adaptação low poly clássica do Micah CC0; roupa/rig/UVs preservados.
// Cabelos sólidos e variantes faciais locais, sem assets extraídos de PES.
//
// O palco do jogo é um WebView offline: o pacote precisa carregar rápido e não
// pode quebrar se o modelo faltar. Por isso este módulo:
//
//   1. carrega UMA vez o esqueleto + malha (`assets/players/models/footballer.glb`)
//      com o rig e os clipes adaptados offline em tools/rig-footballer.py;
//   2. clona o esqueleto para cada atleta (`SkeletonUtils.clone`);
//   3. pinta o uniforme nas cores do time e liga o mixer com as camadas.
//
// A API de cada atleta é a MESMA do rig procedural (`player.js`): `update`,
// `kick`, `celebrate`, `dive`, `lookAt`, `setDynamicShadow`, `dispose` e
// `animation` (`speed`, `blend`, `trigger`, `applyMask`, `state`). Assim o
// motor (`match.js`) não sabe — nem precisa saber — qual modelo está em campo.

import { runningLegPose, runningArmPose, runningFlight, runningCycle, kickPose } from './football-actions.js';
import { THREE, softShadowTexture } from './engine.js';
import { GLTFLoader } from '../../vendor/GLTFLoader.js';
import {mergeGeometries} from '../../vendor/BufferGeometryUtils.js';
import { clone as cloneSkeleton } from '../../vendor/SkeletonUtils.js';
import { BONE_KEYS, maskBones } from './animation.js';

import { applyCareerSurface, recolorSurface, paintEyelidShadow, smoothSkinGeometry, shirtGeometry, jerseyTexture, bootTexture } from './player-surface.js';
import { bootFor } from '../data/boots.js';
import { ACCESSORY_COLORS } from '../data/player-customization.js';

const MODEL_URL = 'assets/players/models/footballer.glb';
const UPLOADED_MODEL_URLS = Object.freeze({
  'league-soccer': 'assets/players/models/league-soccer-player-mobile.glb',
  openpitchbox: 'assets/players/models/openpitchbox-player-mobile.glb',
  'low-poly-uploaded': 'assets/players/models/low-poly-player-mobile-rigged.glb'
});
/** Nome sem o prefixo do Mixamo (o arquivo pode vir como `mixamorig:Hips`). */
function bareBone(name) {
  return String(name || '').split(':').pop().split('_').pop().replace(/^mixamorig/i, '');
}

/** Máscaras: grupos de ossos do esqueleto Mixamo. */
const MIXAMO_MASKS = Object.freeze({
  lower: ['Hips', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase'],
  legs: ['LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase'],
  upper: ['Spine', 'Spine1', 'Spine2', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand'],
  arms: ['LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand'],
  torso: ['Spine', 'Spine1', 'Spine2'],
  head: ['Neck', 'Head'],
  full: null
});

/** Normaliza `'upper+head'` etc. na lista de ossos Mixamo. */
export function mixamoMask(group) {
  const groups = maskBones(group).length === BONE_KEYS.length
    ? ['full']
    : String(group || 'full').toLowerCase().split(/[+|,/\s]+/).filter(Boolean);
  const bones = new Set();
  for (const raw of groups) {
    const key = raw === 'completo' ? 'full' : raw;
    const list = MIXAMO_MASKS[key] ?? MIXAMO_MASKS.full;
    if (!list) return null; // corpo inteiro
    for (const bone of list) bones.add(bone);
  }
  return bones.size ? bones : null;
}

/** Nome do osso de uma trilha (`mixamorig:Hips.quaternion` → `Hips`). */
function trackBone(trackName) {
  const property = String(trackName).split('.').slice(0, -1).join('.');
  return bareBone(property);
}

const maskedCache = new Map();
/** Recorta um clipe para os ossos da máscara — é assim que a camada é isolada. */
export function maskClip(clip, mask, key = 'full') {
  if (!mask) return clip;
  const cacheKey = `${clip.uuid}|${key}`;
  if (maskedCache.has(cacheKey)) return maskedCache.get(cacheKey);
  const tracks = clip.tracks.filter(track => mask.has(trackBone(track.name)));
  const masked = new THREE.AnimationClip(`${clip.name}#${key}`, clip.duration, tracks);
  maskedCache.set(cacheKey, masked);
  return masked;
}

function materialList(object) {
  if (!object.isMesh) return [];
  return Array.isArray(object.material) ? object.material : [object.material];
}

/** Pacote carregado uma única vez por partida. */
let packPromise = null;
let pack = null;
const uploadedPacks = new Map();

function animationLibrary(gltf) {
  const library = new Map();
  const aliases = {
    idle: 'idle', walk: 'jog', jog: 'jog', run: 'run', sprint: 'sprint',
    dive: 'dive', catch: 'catch', miss: 'miss', 'throw-in': 'throw-in'
  };
  for (const animation of gltf.animations || []) {
    const name = aliases[animation.name.toLowerCase()] || animation.name;
    library.set(name, animation);
  }
  return library;
}

function loadGlb(url) {
  return new Promise((resolve, reject) => {
    const loader = new GLTFLoader();
    loader.load(url, resolve, undefined, reject);
  });
}

/**
 * Carrega a malha com seus clipes embutidos. Exportado para os testes e para o pré-carregamento
 * das telas; chamadas repetidas reaproveitam a mesma promessa.
 */
export function preloadFootballerPack() {
  if (packPromise) return packPromise;
  packPromise = (async () => {
    const gltf = await loadGlb(MODEL_URL);
    const library = animationLibrary(gltf);
    if (!library.size) throw new Error('nenhum clipe do atleta carregou');
    pack = { scene: gltf.scene, clips: library, id: 'xfc-footballer-glb' };

    // Os dois modelos enviados são derivados móveis e rigados offline. Uma
    // falha neles não bloqueia a partida: o Micah já carregado segue como
    // reserva. Esperamos aqui para que a criação síncrona dos 22 atletas possa
    // realmente misturar os dois modelos desde o primeiro apito.
    await Promise.all(Object.entries(UPLOADED_MODEL_URLS).map(async ([id, url]) => {
      try {
        const uploaded = await loadGlb(url);
        const clips = animationLibrary(uploaded);
        if (!clips.size) throw new Error('modelo sem animações');
        uploadedPacks.set(id, { scene: uploaded.scene, clips, id });
      } catch (error) {
        console.warn(`[xfc] variante ${id} indisponível; usando atleta padrão`, error?.message || error);
      }
    }));
    return pack;
  })().catch(error => {
    console.warn('[xfc] modelo glTF indisponível, usando o rig procedural', error?.message || error);
    packPromise = null;
    return null;
  });
  return packPromise;
}

export function footballerPackReady() {
  return Boolean(pack);
}

/**
 * Atletas glTF ligados por padrão: é o corpo humano de verdade do jogo.
 *
 * O rig procedural continua como reserva — se o `.glb` faltar, falhar ou o
 * aparelho pedir o modo leve (`?models=2d|none|procedural` ou
 * `window.__XFC_GLTF = false`), `createGltfPlayer` devolve `null` e a partida
 * usa `createPlayer3D`.
 */
export function gltfPlayersEnabled() {
  if (typeof window === 'undefined') return false;
  if (window.__XFC_GLTF === false) return false;
  if (window.__XFC_GLTF === true) return true;
  return !/(?:^|[?&])models=(?:2d|none|procedural)(?:&|$)/.test(String(window.location?.search || ''));
}

/** Caixa do modelo na pose de bind (o Box3 do SkinnedMesh não serve). */
function bindPoseBounds(object) {
  const box = new THREE.Box3();
  const point = new THREE.Vector3();
  object.updateMatrixWorld(true);
  object.traverse(mesh => {
    if (!mesh.isMesh || !mesh.geometry?.attributes?.position) return;
    const position = mesh.geometry.attributes.position;
    const skinned = mesh.isSkinnedMesh && typeof mesh.applyBoneTransform === 'function';
    for (let index = 0; index < position.count; index += 1) {
      point.fromBufferAttribute(position, index);
      // `applyBoneTransform` devolve o vértice já na pose de bind com os pesos
      // das juntas — é o único jeito de medir modelos cujo bind embute escala
      // (Michelle/MakeHuman vem em centímetros e com bindMatrix escalado).
      if (skinned) mesh.applyBoneTransform(index, point);
      point.applyMatrix4(mesh.matrixWorld);
      box.expandByPoint(point);
    }
  });
  return box;
}

const BONE_ALIASES = Object.freeze({
  Hips: ['pelvis', 'body'], Spine: ['spine_01', 'middle'], Spine1: ['spine_02', 'middle'], Spine2: ['spine_03', 'middle'],
  Neck: ['neck_01', 'neck'], Head: ['Head', 'neck'],
  LeftArm: ['upperarm_l', 'left_shoulder'], LeftForeArm: ['lowerarm_l', 'left_elbow'], LeftHand: ['hand_l', 'left_elbow'],
  RightArm: ['upperarm_r', 'right_shoulder'], RightForeArm: ['lowerarm_r', 'right_elbow'], RightHand: ['hand_r', 'right_elbow'],
  LeftUpLeg: ['thigh_l', 'left_thigh'], LeftLeg: ['calf_l', 'left_knee'], LeftFoot: ['foot_l', 'left_ankle'],
  RightUpLeg: ['thigh_r', 'right_thigh'], RightLeg: ['calf_r', 'right_knee'], RightFoot: ['foot_r', 'right_ankle']
});
function findBone(root, name) {
  let found = null;
  const aliases = BONE_ALIASES[name] || [];
  root.traverse(object => {
    if (!found && object.isBone && (bareBone(object.name) === name || aliases.includes(object.name))) found = object;
  });
  return found;
}

// Ajuste visual do atleta: mesmo Micah, rig/topologia/UV intactos.
// Volume radial discreto em braços e pernas, calculado UMA vez por malha,
// sem alterar o comprimento dos ossos nem inflar cabeça, mãos ou tronco.
const athleticGeometryCache=new WeakMap();
function applyOpenPitchboxKit(model, colors) {
  const shirt = new THREE.Color(colors.primary);
  const shorts = new THREE.Color(colors.secondary);
  const socks = new THREE.Color(colors.socks || colors.primary);
  const skin = new THREE.Color(colors.skin || '#b98262');
  model.traverse(mesh => {
    if (!mesh.isSkinnedMesh || mesh.name !== 'SuperHero_Male') return;
    for (const material of materialList(mesh)) {
      material.onBeforeCompile = shader => {
        shader.uniforms.xfcShirt = { value: shirt };
        shader.uniforms.xfcShorts = { value: shorts };
        shader.uniforms.xfcSocks = { value: socks };
        shader.uniforms.xfcSkin = { value: skin };
        shader.vertexShader = `varying vec2 vXfcBind;\n${shader.vertexShader}`
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvXfcBind = vec2(position.y, abs(position.x));');
        shader.fragmentShader = `uniform vec3 xfcShirt; uniform vec3 xfcShorts; uniform vec3 xfcSocks; uniform vec3 xfcSkin; varying vec2 vXfcBind;\n${shader.fragmentShader}`
          .replace('#include <map_fragment>', `#include <map_fragment>
            float y = vXfcBind.x, ax = vXfcBind.y;
            vec3 regionColor = xfcSkin;
            if (y < 0.085) regionColor = vec3(0.035);
            else if (y < 0.46) regionColor = xfcSocks;
            else if (y < 0.66) regionColor = xfcSkin;
            else if (y < 0.98 && ax < 0.30) regionColor = xfcShorts;
            else if (y < 1.50 && ax < 0.47) regionColor = xfcShirt;
            float shade = clamp(dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114)) / 0.28, 0.62, 1.32);
            diffuseColor.rgb = regionColor * shade;`);
      };
      material.customProgramCacheKey = () => 'xfc-openpitchbox-team-kit-v1';
      material.roughness = .82;
      material.metalness = 0;
      material.needsUpdate = true;
    }
  });
}

function applyLeagueSoccerKit(model, colors) {
  const primary = new THREE.Color(colors.primary);
  const shorts = new THREE.Color(colors.secondary);
  const socks = new THREE.Color(colors.socks || colors.primary);
  model.traverse(mesh => {
    if (!mesh.isMesh) return;
    const part = String(mesh.name).toLowerCase();
    for (const material of materialList(mesh)) {
      if (colors.isKeeper && part.endsWith('-hand')) {
        material.map = null;
        material.color.set('#f4f4ec');
        material.roughness = .9;
        material.needsUpdate = true;
      }
      // O ASE separa mangas/calção/meião, mas chama o torso simplesmente de
      // `trunk` e o export original o marcava como pele. Trate-o como camisa:
      // isso fecha o uniforme no peito em vez de deixar o atleta sem camisa.
      const torso = part === 'middle-trunk';
      const waist = part === 'body-pelvis';
      if (material.name === 'league-skin' && !torso && !waist) {
        // A textura original é um quadrado marrom uniforme. Usar a cor de pele
        // do elenco dá diversidade real sem tingir cabelo, chuteira ou roupa.
        material.map = null;
        material.color.set(colors.skin || '#ad7955');
        material.roughness = .92;
        material.metalness = 0;
        material.needsUpdate = true;
        continue;
      }
      if (material.name !== 'league-kit' && !torso && !waist) continue;
      // kit_template.png é uma grade verde de depuração do League-Soccer.
      // Nunca deve multiplicar as cores reais do clube no jogo.
      material.map = null;
      material.color.copy(torso || part.includes('shirt')
        ? primary : waist || part.includes('trunks') ? shorts : part.includes('sock') ? socks : primary);
      material.roughness = .86;
      material.metalness = 0;
      material.needsUpdate = true;
    }
  });
}

function leagueReferenceHair(head,style,color,materials,geometries){
 const tips={'lab-ronaldo-2018':'#d7b56d','lab-messi-2018':'#b98a52','lab-neymar-ragnarok-2018':'#eadb9a'};
 if(!tips[style])return false;
 const center=new THREE.Vector3(0,.158,-.024),pieces=[];
 const surface=(a,p,offset=0)=>{
  const point=new THREE.Vector3(.089*Math.sin(p)*Math.sin(a),.158+.132*Math.cos(p),-.024-.107*Math.sin(p)*Math.cos(a));
  return point.addScaledVector(point.clone().sub(center).normalize(),offset);
 };
 // Cobertura rente ao crânio. Ela só fecha o couro entre as mechas e não muda
 // a silhueta da cabeça; o formato do corte vem das lâminas abaixo.
 {
  const segments=30,rings=10,pos=[],uv=[],coverage=[],idx=[];
  for(let r=0;r<=rings;r++)for(let s=0;s<=segments;s++){
   const a=-Math.PI+(s/segments)*Math.PI*2,p=(r/rings)*1.23,q=surface(a,p,.0015);
   pos.push(q.x,q.y,q.z);uv.push(s/segments,0);coverage.push(.78);
   if(r<rings&&s<segments){const i=r*(segments+1)+s;idx.push(i,i+segments+1,i+1,i+1,i+segments+1,i+segments+2);}
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('coverage',new THREE.Float32BufferAttribute(coverage,1));g.setIndex(idx);g.computeVertexNormals();pieces.push(g);
 }
 const ribbon=(points,width,thickness=.0022)=>{
  const pos=[],uv=[],coverage=[],idx=[],outward=new THREE.Vector3(),tangent=new THREE.Vector3(),side=new THREE.Vector3();
  for(let i=0;i<points.length;i++){
   tangent.copy(points[Math.min(points.length-1,i+1)]).sub(points[Math.max(0,i-1)]).normalize();outward.copy(points[i]).sub(center).normalize();side.crossVectors(tangent,outward).normalize();
   if(side.lengthSq()<.1)side.set(1,0,0);
   const f=i===points.length-1?.18:i===0?.72:1;
   for(const [sw,ow]of [[-1,-1],[1,-1],[1,1],[-1,1]]){const q=points[i].clone().addScaledVector(side,sw*width*f).addScaledVector(outward,ow*thickness*f);pos.push(q.x,q.y,q.z);uv.push((sw+1)/2,i/(points.length-1));coverage.push(1);}
   if(i){const a=(i-1)*4,b=i*4;for(const [x,y]of [[0,1],[1,2],[2,3],[3,0]])idx.push(a+x,a+y,b+x,b+x,a+y,b+y);}
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('coverage',new THREE.Float32BufferAttribute(coverage,1));g.setIndex(idx);g.computeVertexNormals();return g;
 };
 if(style==='lab-ronaldo-2018'){
  // High-and-tight: mechas curtas e compactas avançam para a testa. Uma faixa
  // sem lâminas no lado direito forma a risca alta, sem criar outro capacete.
  for(let row=0;row<4;row++)for(let i=0;i<12;i++){
   const a=-.82+i*.145;if(a>.54&&a<.69)continue;const p=.18+row*.19,root=surface(a,p,.003),mid=surface(a*.94,Math.max(.05,p-.09),.011),tip=surface(a*.80,Math.max(.03,p-.19),.015);tip.z-=.010;pieces.push(ribbon([root,mid,tip],.0085));
  }
 }else if(style==='lab-messi-2018'){
  // Taper 2018: topo deitado em diagonal para a esquerda, com laterais baixas.
  for(let row=0;row<5;row++)for(let i=0;i<11;i++){
   const a=-.78+i*.156,p=.16+row*.17,root=surface(a,p,.003),mid=surface(a-.12,Math.max(.05,p-.08),.014),tip=surface(a-.28,Math.max(.03,p-.15),.016);tip.x-=.018;pieces.push(ribbon([root,mid,tip],.0095));
  }
 }else{
  // Ragnarok 2017/18: undercut rente e topo longo, quebrado e puxado para
  // trás. Comprimento, direção e irregularidade não existem nos dois cortes.
  for(let row=0;row<5;row++)for(let i=0;i<12;i++){
   const a=-.88+i*.16,p=.16+row*.17,root=surface(a,p,.003),mid=surface(a*.95,p+.06,.025+row*.002),tip=surface(a*.84,p+.22,.034+row*.004);tip.y+=.012+.010*Math.sin(i*2.1+row);tip.z+=.018;tip.x+=.008*Math.sin(i*1.7);pieces.push(ribbon([root,mid,tip],.0115,.0025));
  }
 }
 const flat=pieces.map(g=>g.index?g.toNonIndexed():g),geometry=mergeGeometries(flat,false);for(const g of new Set([...pieces,...flat]))g.dispose();
 geometry.computeBoundingBox();geometry.computeBoundingSphere();geometry.userData={leagueReferenceHair:style,pieces:pieces.length};
 const material=labHairMaterial(color,tips[style]),hair=new THREE.Mesh(geometry,material);hair.name=`xfc-league-reference-hair-${style}`;hair.castShadow=true;hair.frustumCulled=false;hair.userData.hairStyle=style;head.add(hair);materials.push(material);geometries.push(geometry);return true;
}

/**
 * Cabelo contínuo no estilo das versões clássicas do XFC. A malha acompanha
 * testa, têmporas, topo e nuca; a textura dá direção aos fios. Não usa esfera,
 * cones, espinhos nem deixa buracos de couro cabeludo entre peças.
 */
function applyLeagueSoccerHair(model, style = 'short', color = '#251a12', skinTone = '#ad7955', materials = [], geometries = []) {
  const normalized = String(style || 'short').replace(/^lab-/, '');
  const aliases = {
    'low-fade':'fade', 'mid-fade':'fade', 'high-fade':'fade', american:'short',
    straight:'side', medium:'long', bob:'long', wavy:'curly', quiff:'neymar',
    design:'fade', shaved:'bald', none:'bald', ragnarok:'neymar', 'reference-mohawk':'mohawk'
  };
  const selected = aliases[normalized] || normalized;
  model.traverse(mesh => { if (mesh.isMesh && mesh.name === 'neck-hair') mesh.visible = false; });
  if (selected === 'bald') return;
  const head = findBone(model, 'Head');
  if (!head) return;
  if(leagueReferenceHair(head,String(style),color,materials,geometries))return;

  const segments=32,rings=13,positions=[],uvs=[],indices=[];
  const centerY=.158,centerZ=-.024;
  const volumeByStyle={short:.012,fade:.006,curly:.026,afro:.060,mohawk:.014,side:.023,long:.033,neymar:.030,braids:.017,dreads:.034};
  for(let ring=0;ring<=rings;ring++)for(let segment=0;segment<=segments;segment++){
    const u=segment/segments,a=u*Math.PI*2,t=ring/rings;
    // z negativo é a frente do rosto. A linha frontal termina acima da testa;
    // atrás e nas laterais desce até a nuca para não revelar o couro cabeludo.
    const front=Math.max(0,-Math.sin(a)),back=Math.max(0,Math.sin(a)),side=Math.abs(Math.cos(a));
    let rim=1.18+side*.20+back*.30;
    if(selected==='long'||selected==='dreads')rim+=back*.22+side*.10;
    const theta=t*rim,top=Math.pow(Math.max(0,Math.cos(theta*.72)),.8);
    let volume=(volumeByStyle[selected]??volumeByStyle.short)*top;
    if(selected==='afro')volume=(.038+.018*top)*(1-.55*Math.pow(t,7));
    if(selected==='curly'||selected==='afro')volume+=(selected==='curly'?.007:.010)*Math.sin(a*9+theta*5)*Math.sin(theta*11)*Math.sin(theta);
    if(selected==='mohawk')volume+=.055*Math.exp(-Math.pow(Math.cos(a)*Math.sin(theta)/.22,2))*Math.pow(1-t*.72,2);
    if(selected==='side')volume+=.011*Math.cos(a)*top*Math.sin(theta);
    if(selected==='neymar')volume+=.020*Math.max(0,-Math.sin(a))*top+.012*Math.cos(a)*top;
    if(selected==='braids'||selected==='dreads')volume+=Math.max(0,Math.cos(a*(selected==='braids'?12:9)))*.008*Math.sin(theta);
    const rx=.089+volume,ry=.132+volume*.72,rz=.107+volume;
    const x=rx*Math.sin(theta)*Math.cos(a);
    const y=centerY+ry*Math.cos(theta);
    const z=centerZ+rz*Math.sin(theta)*Math.sin(a);
    positions.push(x,y,z);uvs.push(u,1-t);
    if(ring<rings&&segment<segments){const i=ring*(segments+1)+segment;indices.push(i,i+segments+1,i+1,i+1,i+segments+1,i+segments+2);}
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
  geometry.setIndex(indices);geometry.computeVertexNormals();geometry.computeBoundingBox();geometry.computeBoundingSphere();
  geometry.userData.classicHair=selected;
  const material=classicHairMaterial(selected,color,skinTone);
  const hair=new THREE.Mesh(geometry,material);
  hair.name=`xfc-league-classic-hair-${selected}`;hair.castShadow=true;hair.frustumCulled=false;hair.userData.hairStyle=selected;
  head.add(hair);materials.push(material);geometries.push(geometry);
}

function addLeagueSoccerKitDetails(bones, options, materials, geometries, textures) {
  const torso = bones.spine2 || bones.spine;
  if (!torso || typeof document === 'undefined') return;
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 256;
  const context = canvas.getContext('2d');
  context.clearRect(0, 0, 256, 256);
  context.fillStyle = '#ffffff';
  context.strokeStyle = '#10151c';
  context.lineWidth = 10;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.font = '900 150px Arial, sans-serif';
  const number = String(options.number ?? 10);
  context.strokeText(number, 128, 143);
  context.fillText(number, 128, 143);
  const surname = String(options.name || '').trim().split(/\s+/).at(-1)?.slice(0, 13).toUpperCase();
  if (surname) {
    context.font = '700 30px Arial, sans-serif';
    context.lineWidth = 5;
    context.strokeText(surname, 128, 34);
    context.fillText(surname, 128, 34);
  }
  const numberMap = new THREE.CanvasTexture(canvas);
  numberMap.colorSpace = THREE.SRGBColorSpace;
  textures.push(numberMap);
  const numberMaterial = new THREE.MeshBasicMaterial({ map:numberMap, transparent:true, side:THREE.DoubleSide, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2 });
  const numberGeometry = new THREE.PlaneGeometry(.18, .20);
  const back = new THREE.Mesh(numberGeometry, numberMaterial);
  back.name = 'xfc-league-kit-back-number';
  back.position.set(0, .29, .135);
  back.rotation.y = Math.PI;
  back.renderOrder = 2;
  torso.add(back);
  materials.push(numberMaterial); geometries.push(numberGeometry);

  if (options.crest) {
    const crestMap = new THREE.TextureLoader().load(options.crest);
    crestMap.colorSpace = THREE.SRGBColorSpace;
    textures.push(crestMap);
    const crestMaterial = new THREE.MeshBasicMaterial({ map:crestMap, transparent:true, side:THREE.DoubleSide, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2 });
    const crestGeometry = new THREE.PlaneGeometry(.065, .075);
    const crest = new THREE.Mesh(crestGeometry, crestMaterial);
    crest.name = 'xfc-league-kit-crest';
    crest.position.set(.055, .315, -.137);
    crest.renderOrder = 2;
    torso.add(crest);
    materials.push(crestMaterial); geometries.push(crestGeometry);
  }
}

function addLeagueSoccerAccessories(root, bones, options, materials, geometries) {
  if (options.wristband && options.wristband !== 'none') {
    const sides = options.wristbandSide === 'both' ? ['left', 'right']
      : options.wristbandSide === 'right' ? ['right'] : ['left'];
    for (const side of sides) {
      const forearm = bones[`${side}ForeArm`];
      if (!forearm) continue;
      const geometry = new THREE.CylinderGeometry(.042, .042, .025, 14, 1, true);
      const material = new THREE.MeshStandardMaterial({ color: ACCESSORY_COLORS[options.wristband] || '#eeeede', roughness: 1 });
      const band = new THREE.Mesh(geometry, material);
      band.name = side === 'left' ? 'xfc-career-wristband' : 'xfc-career-wristband-right';
      band.position.y = -.29;
      forearm.add(band);
      materials.push(material);
      geometries.push(geometry);
    }
  }
}

function applyUploadedTeamKit(model, colors) {
  const primary = new THREE.Color(colors.primary);
  model.traverse(mesh => {
    if (!mesh.isSkinnedMesh) return;
    const geometry = mesh.geometry;
    if (!geometry.getAttribute('xfcKitZone')) {
      const position = geometry.getAttribute('position');
      const skinIndex = geometry.getAttribute('skinIndex');
      const skinWeight = geometry.getAttribute('skinWeight');
      const zones = new Float32Array(position.count);
      for (let index = 0; index < position.count; index += 1) {
        let torso = 0, shorts = 0, lowerLeg = 0;
        for (let slot = 0; slot < 4; slot += 1) {
          const weight = skinWeight.getComponent(index, slot);
          const bone = bareBone(mesh.skeleton.bones[skinIndex.getComponent(index, slot)]?.name);
          if (/^(Hips|Spine|Spine1|Spine2)$/.test(bone)) torso += weight;
          if (/^(Hips|LeftUpLeg|RightUpLeg)$/.test(bone)) shorts += weight;
          if (/^(LeftLeg|RightLeg|LeftFoot|RightFoot)$/.test(bone)) lowerLeg += weight;
        }
        const y = position.getY(index);
        if (y > 1.04 && y < 1.57 && torso > .28) zones[index] = 1;
        else if (y > .72 && y <= 1.08 && shorts > .3) zones[index] = 2;
        else if (y > .08 && y < .58 && lowerLeg > .45) zones[index] = 3;
      }
      geometry.setAttribute('xfcKitZone', new THREE.Float32BufferAttribute(zones, 1));
    }
    for (const material of materialList(mesh)) {
      material.onBeforeCompile = shader => {
        shader.uniforms.xfcPrimary = { value: primary };
        shader.vertexShader = `attribute float xfcKitZone; varying float vXfcKitZone;\n${shader.vertexShader}`
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvXfcKitZone = xfcKitZone;');
        shader.fragmentShader = `uniform vec3 xfcPrimary; varying float vXfcKitZone;\n${shader.fragmentShader}`
          .replace('#include <map_fragment>', `#include <map_fragment>
            if (vXfcKitZone > 0.25) {
              // Só substitui os pixels vermelhos do uniforme original. Pele,
              // cabelo, logos, número, costura dourada e tecido preto ficam intactos.
              float sourceRed = diffuseColor.r - max(diffuseColor.g, diffuseColor.b);
              float originalCloth = smoothstep(0.035, 0.18, sourceRed) * smoothstep(0.10, 0.32, diffuseColor.r);
              float clothLight = clamp(dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114)) * 1.28, 0.34, 1.08);
              diffuseColor.rgb = mix(diffuseColor.rgb, xfcPrimary * clothLight, originalCloth * 0.92);
            }`);
      };
      material.customProgramCacheKey = () => 'xfc-original-low-poly-kit-recolor-v2';
      material.needsUpdate = true;
    }
  });
}

function athleticLimbs(model){
  model.updateMatrixWorld(true);
  model.traverse(mesh=>{
    if(!mesh.isSkinnedMesh)return;
    const source=mesh.geometry;
    if(athleticGeometryCache.has(source)){mesh.geometry=athleticGeometryCache.get(source);return;}
    const geometry=source.clone(),position=geometry.attributes.position;
    const indices=geometry.attributes.skinIndex,weights=geometry.attributes.skinWeight;
    const inverse=mesh.matrixWorld.clone().invert();
    const axes=mesh.skeleton.bones.map(bone=>{
      const name=bareBone(bone.name);
      if(!/^(Left|Right)(Arm|ForeArm|UpLeg|Leg)$/.test(name))return null;
      const child=bone.children.find(b=>b.isBone);if(!child)return null;
      const origin=bone.getWorldPosition(new THREE.Vector3()).applyMatrix4(inverse);
      const end=child.getWorldPosition(new THREE.Vector3()).applyMatrix4(inverse);
      return {origin,axis:end.sub(origin).normalize(),gain:/Leg$/.test(name)?.16:.09};
    });
    const v=new THREE.Vector3(),radial=new THREE.Vector3(),delta=new THREE.Vector3();
    for(let i=0;i<position.count;i++){
      v.fromBufferAttribute(position,i);delta.set(0,0,0);
      for(let j=0;j<4;j++){
        const a=axes[indices.getComponent(i,j)],w=weights.getComponent(i,j);if(!a||!w)continue;
        radial.copy(v).sub(a.origin);radial.addScaledVector(a.axis,-radial.dot(a.axis));
        delta.addScaledVector(radial,a.gain*w);
      }
      v.add(delta);position.setXYZ(i,v.x,v.y,v.z);
    }
    geometry.computeVertexNormals();geometry.computeBoundingBox();geometry.computeBoundingSphere();
    athleticGeometryCache.set(source,geometry);mesh.geometry=geometry;
  });
}

export function createGltfPlayer(options = {}) {
  if (!pack) return null;
  const playerPack = uploadedPacks.get(options.modelVariant) || pack;
  const {
    kit = { primary: '#2ef0a8', secondary: '#0b2b3a', accent: '#ffffff' },
    number = 10,
    isKeeper = false,
    simplified = false,
    preferredFoot = 'Right',
    skinTone, hairColor = '#251a12', hairStyle = 'short', bootColor = null
  } = options;

  // Estilo do modelo: 'modern' (malha cheia) ou 'low-poly' (PES 2013 de PSP:
  // menos triângulos, normais facetadas e tudo fosco). O estilo também pode vir
  // do perfil (`graphicsQuality === 'psp'`) pela opção `lowPoly`.
  const lowPoly = options.lowPoly === true || options.visualStyle === 'low-poly'
    || String(options.look||options.visualStyle||'').includes('low-poly')
    || options.playerStyle === 'low-poly-psp' || options.playerStyle === 'psp';

  const renderHair=options.careerHair?(CAREER_HAIR_ALIAS[hairStyle]||hairStyle):hairStyle;
  const root = new THREE.Group();
  root.name = playerPack.id === 'xfc-footballer-glb' ? 'xfc-footballer-glb' : `xfc-${playerPack.id}`;
  root.userData.modelId = playerPack.id;
  root.userData.detailLevel = simplified ? 'mobile' : 'full';
  root.userData.visualStyle=lowPoly?'low-poly-psp':'classic-ps2';
  const identity=classicFaceProfile(options.name);root.userData.faceVariant=identity;
  root.userData.faceReference=identity==='vinicius-junior'?'assets/players/vinicius-junior.jpg':null;
  root.userData.facePrototype=identity==='vinicius-junior'?'integrated-mesh-profile-and-subtle-facial-pigment':null;

  const model = cloneSkeleton(playerPack.scene);
  model.name = 'xfc-footballer-glb-body';
  // Verified on the imported mesh: eyes and boot toes face +Z already.
  // Root yaw = atan2(vx, vz). A blind PI rotation reverses every runner.
  model.rotation.y = 0;
  root.userData.frontAxis = '+Z';
  root.add(model);
  // O Micah original recebe volume atlético. O Low Poly já tem proporções
  // próprias: inflá-lo novamente engrossava e esticava as pernas na corrida.
  if (playerPack === pack) athleticLimbs(model);

  // Normaliza a altura: o arquivo importado usa metros, mas cada arquivo pode
  // variar. A escala final precisa ser 1,75 m para o campo continuar correto.
  // Alguns exports vêm com Z para cima (3ds Max/Mixamo antigos). Detecta pela
  // caixa da pose de bind e gira para o Y do jogo antes de medir a altura.
  let box = bindPoseBounds(model);
  let size = box.getSize(new THREE.Vector3());
  if (size.z > size.y * 1.25) {
    model.rotation.x = -Math.PI / 2;
    model.updateMatrixWorld(true);
    box = bindPoseBounds(model);
    size = box.getSize(new THREE.Vector3());
  }
  // v0.5.57: atletas maiores em campo (o usuário pediu "jogadores maiores").
  // A faixa de estatura real continua valendo: 1,70 a 2,05 m, com 1,88 m como
  // padrão. Antes o padrão era 1,75 m e o teto 2,00 m — em campo eles pareciam
  // franzinos ao lado das traves e do círculo central.
  // v0.5.60: em partida os atletas ficam maiores na tela (pedido: tamanho
  // do print DFL). Fora do jogo (laboratório/testes) a estatura 1,88 m segue.
  const presence = Number(options.pitchPresence) > 0 ? Number(options.pitchPresence) : 1;
  const bodyHeight = options.height ? Math.max(1.70,Math.min(2.05,options.height/100)) : (lowPoly ? 1.90 : 1.88);
  root.userData.targetHeight=bodyHeight;
  root.userData.pitchPresence=presence;
  root.userData.visualHeight=bodyHeight*presence;
  root.userData.limbRadialGain=playerPack===pack?{arms:1.09,legs:1.16}:{arms:1,legs:1};
  const scale = size.y > 0.01 ? (bodyHeight * presence) / size.y : 1;
  model.scale.setScalar(scale);
  if(options.body){const width=({lean:.96,normal:1,strong:1.04}[options.body]||1)*Math.max(.95,Math.min(1.07,1+((options.weight||68)-68)*.002));model.scale.x*=width;model.scale.z*=width;}
  model.position.y = -box.min.y * scale;

  const primary = new THREE.Color(isKeeper ? (kit.keeperPrimary || '#f5c518') : kit.primary);
  const secondary = new THREE.Color(isKeeper ? (kit.keeperSecondary || '#1a1a1a') : kit.secondary);  // Modelo de chuteira resolvido uma vez (id novo, cor antiga ou padrão).
  const bootModel = bootFor(options.boot || options.bootId || bootColor);
  // `boot` (modelo do catálogo) entra no userData junto com `bootColor`: o
  // editor e os testes leem daqui a aparência que realmente está no pé.
  root.userData.appearance = { skinTone, hairColor, hairStyle, bootColor, boot: bootModel.id, source: options.appearanceSource, ...Object.fromEntries(['height','weight','body','face','beard','moustache','brows','socks','gloves','gloveModel','wristband','wristbandSide','celebration','tattoo','faceMask'].map(k=>[k,options[k]])) };
  const ownedTextures = [];
  const shadowMeshes = [];
  const materials = [];
  let scalpBody;model.traverse(o=>{if(o.isMesh&&materialList(o).some(m=>m.name==='Micah | anatomical body.body'))scalpBody=o;});
  model.traverse(object => {
    if (!object.isMesh) return;
    object.castShadow = true;
    object.receiveShadow=Boolean(options.graphics?.shadows);
    object.frustumCulled = false;
    shadowMeshes.push(object);
    if (materialList(object).some(m=>m.name==='Micah | anatomical body.body'))object.geometry=smoothSkinGeometry({geometry:classicFaceGeometry({geometry:smoothSkinGeometry(object)},identity)});
    if (object.name === 'short01') {object.geometry=labHairGeometry(object,renderHair,scalpBody)||classicHairGeometry(object,hairStyle);object.userData.classicHair=hairStyle;object.visible=hairStyle!=='lab-none';}
    // A camisa do preview de uniformes não tem escudo nem nome: sem a geometria
    // de camisa o material "top" ficava branco nos dois lados da prévia.
    if (materialList(object).some(m => m.name === 'Micah | top') && (options.crest || options.name || options.simplified)) object.geometry = shirtGeometry(object);
    const list = materialList(object).map(material => {
      // Cada corte de referência tem sua própria intensidade de luz nas pontas;
      // a raiz continua obedecendo à cor escolhida pelo jogador.
      const referenceTips={
        'lab-reference-mohawk':'#c9a86a',
        'lab-ronaldo-2018':'#d7b56d',
        'lab-messi-2018':'#b98a52',
        'lab-neymar-ragnarok-2018':'#eadb9a'
      };
      const hairTip=referenceTips[renderHair]?(options.hairTip||referenceTips[renderHair]):null;
      const clone = object.name==='short01'?(renderHair.startsWith('lab-')?labHairMaterial(hairColor,hairTip):classicHairMaterial(hairStyle==='lab-shaved'?'bald':hairStyle.startsWith('lab-')?hairStyle.slice(4):hairStyle,hairColor,skinTone)):material.clone();
      const name = String(material.name || '');
      // Recolour only the existing cloth materials. Never tint skin/face/hair.
      if (name === 'Micah | top') {
        clone.color.copy(primary);
        if(options.crest || options.name || options.simplified){
          clone.map = jerseyTexture({...options, kit:{...kit,primary:'#'+primary.getHexString()},number});
          clone.color.set('#ffffff');clone.normalMap=null;ownedTextures.push(clone.map);
        }
      }
      if(name === 'Micah | anatomical body.body'){
        // Rosto Bomba Patch: pinta o diffuse no retângulo de UV do rosto e
        // passa o resultado pela MESMA recoloração de tom de pele. Sem o portão
        // (`bombapatchFaceEnabled`), nada muda — é o pipeline de sempre.
        const paint = bombapatchFaceEnabled(options, identity);
        const faceMap = paint
          ? paintBombapatchFace(material.map, { identity, name: options.name, beard: options.beard, moustache: options.moustache, brows: options.brows })
          : material.map;
        clone.map = skinTone ? recolorSurface(faceMap, skinTone) : faceMap;
      }

      if(name === 'Micah | anatomical body.low-poly') clone.map=paintEyelidShadow(material.map,skinTone);
      if(name === 'Micah | anatomical body.shoes06'){
        // Chuteira: modelo do catálogo (cabedal, faixa, sola, marca) em vez de
        // um recolor de cor única. `boot` também chega pelo editor de carreira
        // como id ('gold-elite'); `bootColor` é o campo antigo do save.
        const boot=bootModel;
        const texture=bootTexture(boot);
        if(texture){clone.map=texture;clone.color.set('#ffffff');ownedTextures.push(texture);}
        else if(bootColor) clone.map=recolorSurface(material.map,bootColor,.08);
        clone.roughness=.62;clone.metalness=boot.plate==='control'?.12:.05;
      }
      if(name === 'Athletic socks | ribbed white knit' && kit.socks) clone.color.set(kit.socks);
      if (name === 'Micah | bottom') clone.color.set(kit.shorts || secondary);
      const careerLook = bombapatchFaceEnabled(options, identity)
        ? { ...options, beard: 'none', moustache: 'none', brows: 'natural' }
        : options;
      applyCareerSurface(clone, careerLook);
      classicMaterial(clone);
      if(lowPoly){
        // Facetado de propósito: sem normal map, sem bump, rugosidade alta.
        clone.normalMap=null;
        clone.roughness=Math.max(clone.roughness??1,.92);
        clone.metalness=0;
        clone.flatShading=true;
        clone.needsUpdate=true;
      }
      materials.push(clone);
      return clone;
    });
    object.material = Array.isArray(object.material) ? list : list[0];
  });
  if (playerPack.id === 'league-soccer') {
    applyLeagueSoccerKit(model, {
      primary: `#${primary.getHexString()}`,
      secondary: kit.shorts || `#${secondary.getHexString()}`,
      socks: kit.socks || `#${primary.getHexString()}`,
      skin: skinTone || '#ad7955',
      isKeeper
    });
    root.userData.teamKitApplied = true;
    root.userData.hairStyleApplied = hairStyle;
    root.userData.sourceProject = 'League-Soccer';
  } else if (playerPack.id === 'openpitchbox') {
    applyOpenPitchboxKit(model, {
      primary: `#${primary.getHexString()}`,
      secondary: kit.shorts || `#${secondary.getHexString()}`,
      socks: kit.socks || `#${primary.getHexString()}`,
      skin: skinTone || '#b98262'
    });
    root.userData.teamKitApplied = true;
    root.userData.sourceProject = 'OpenPitchbox';
  } else if (playerPack !== pack) {
    applyUploadedTeamKit(model, { primary: `#${primary.getHexString()}` });
    root.userData.teamKitApplied = true;
  }

  // Sombra de contato (a mesma do rig procedural): barata e sempre presente.
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.92, 0.72),
    new THREE.MeshBasicMaterial({
      map: softShadowTexture(),
      color:0x07110a,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      toneMapped: false
    })
  );
  shadow.name = 'xfc-player-shadow';
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.012;
  shadow.castShadow = false;
  root.add(shadow);

  const bones = {
    hips: findBone(model, 'Hips'),
    spine: findBone(model, 'Spine'),
    spine2: findBone(model, 'Spine2'),
    neck: findBone(model, 'Neck'),
    head: findBone(model, 'Head'),
    leftArm: findBone(model, 'LeftArm'),
    leftForeArm: findBone(model, 'LeftForeArm'),
    leftHand: findBone(model, 'LeftHand'),
    rightArm: findBone(model, 'RightArm'),
    rightForeArm: findBone(model, 'RightForeArm'),
    rightHand: findBone(model, 'RightHand'),
    leftUpLeg: findBone(model, 'LeftUpLeg'),
    leftLeg: findBone(model, 'LeftLeg'),
    leftFoot: findBone(model, 'LeftFoot'),
    rightUpLeg: findBone(model, 'RightUpLeg'),
    rightLeg: findBone(model, 'RightLeg'),
    rightFoot: findBone(model, 'RightFoot')
  };

  // Estilo PSP (PES 2013 / Bomba Patch): silhueta própria de pouquíssimos
  // polígonos presa aos mesmos ossos, com a malha densa escondida.
  if (lowPoly) {
    const silhouette = attachLowPolySilhouette(root, bones, {
      kit, skinTone, hairColor, bootColor: bootModel.color
    });
    root.userData.lowPoly = { triangles: silhouette.triangles, materials: silhouette.materials.length };
  }

  // ------------------------------------------------------------- boca do hino --
  // O esqueleto Mixamo não tem mandíbula: em vez de girar um osso que não
  // existe, a boca é UMA peça escura presa à cabeça (orçamento: +1 malha). Fica
  // escondida o jogo inteiro e só no hino abre na vertical, entre os lábios que
  // o modelo já tem esculpidos.
  const mouthRig = bones.head ? (() => {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(1, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0x3a1412 })
    );
    mesh.name = 'xfc-glb-mouth';
    // Medido na malha: a superfície dos lábios está em z ≈ 0,179 na altura
    // 1,533. A peça entra rasa (frente só 0,4 mm à frente) para não virar bola.
    const anchor = new THREE.Vector3(0, 1.5335, 0.1762);
    root.updateMatrixWorld(true);
    bones.head.worldToLocal(anchor);
    mesh.position.copy(anchor);
    mesh.scale.set(0.0146, 0.0007, 0.0038);
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    mesh.visible = false;
    bones.head.add(mesh);
    return { mesh, baseScale: mesh.scale.clone() };
  })() : null;
  const faceWidth=({slim:.95,broad:1.05,natural:1}[options.face]||1);
  if(bones.head&&options.face)bones.head.scale.x=faceWidth;
  const gloveGeometries=[];
  addPlayerAccessories(model,{...options,isKeeper},materials,gloveGeometries);
  if (playerPack.id === 'league-soccer') {
    applyLeagueSoccerHair(model, renderHair, hairColor, skinTone || '#ad7955', materials, gloveGeometries);
    addLeagueSoccerAccessories(root, bones, options, materials, gloveGeometries);
    addLeagueSoccerKitDetails(bones, { ...options, number }, materials, gloveGeometries, ownedTextures);
  }
  const mixer = new THREE.AnimationMixer(model);
  mixer.timeScale = 1;

  // ---------------------------------------------------------------------
  // Gestos por bone (camada aditiva)
  //
  // Os clipes de futebol do repositório foram exportados com outro repouso e
  // torcem os braços deste esqueleto. Em vez de depender deles para os gestos,
  // o gesto é escrito direto nos ossos (rotações locais somadas à pose do
  // mixer), com entrada/saída suaves. A passada e o contrabalanço substituem
  // as curvas de locomoção antigas; gestos permanecem sobre essa base.
  // ---------------------------------------------------------------------
  const rigBones = [];
  model.traverse(object => { if (object.isBone) rigBones.push(object); });
  const nativeLocomotion = playerPack.id === 'openpitchbox' || playerPack.id === 'league-soccer';
  // O esqueleto Quaternius não usa rotações locais identidade como repouso.
  // Guardar a pose importada evita que o mixer interpole contra uma pose
  // zerada (que gira o corpo 90° e alterna entre atleta em pé/deitado).
  const nativeBindPose = nativeLocomotion
    ? new Map(rigBones.map(bone => [bone, {
      position: bone.position.clone(),
      quaternion: bone.quaternion.clone(),
      scale: bone.scale.clone()
    }]))
    : null;
  const bindHipY = bones.hips.position.y;
  // Tipo de queda em curso: 'face' protege o rosto com a mão, 'body' cai de costas.
  let downKind = 'body';
  const floorJoints = rigBones.filter(bone => /Foot|ToeBase|Hand|Leg$/.test(bone.name));
  const floorPoint = new THREE.Vector3();
  const gesture = { name: null, time: 0, duration: 0, dir: 1, mask: null, maskName: 'full', weight: 1 };
  let applyingGesture = false;
  const gEuler = new THREE.Euler();
  const gQuat = new THREE.Quaternion();
  const gBlend = new THREE.Quaternion();

  function addBoneRotation(bone, x, y, z, weight) {
    if (!bone || weight <= 0.001) return;
    if (applyingGesture) {
      if (gesture.mask && !gesture.mask.has(bareBone(bone.name))) return;
      weight *= gesture.weight;
    }
    gQuat.setFromEuler(gEuler.set(x, y, z, 'XYZ'));
    gBlend.identity().slerp(gQuat, Math.min(1, weight));
    bone.quaternion.multiply(gBlend);
  }

  function poseBoneRotation(bone,x,y,z,weight){
    if(!bone || (gesture.mask&&!gesture.mask.has(bareBone(bone.name))))return;
    gQuat.setFromEuler(gEuler.set(x,y,z,'XYZ'));
    bone.quaternion.slerp(gQuat,Math.min(1,weight*gesture.weight));
  }

  const NATIVE_LEAGUE_GESTURES = playerPack.id === 'league-soccer' ? {
    kick: 'shot', pass: 'pass', volley: 'shot', header: 'header',
    celebrate: 'celebrate', dive: 'dive', tackle: 'slide', fall: 'fall',
    'throw-in': 'throwIn', catch: 'catch', miss: 'miss'
  } : null;
  const GESTURES = {
    pass: 0.42,
    kick: 0.46,
    receive:.46,
    volley:.6,
    header: 0.5,
    celebrate: 2.2,
    dive: 1.35,
    tackle: 0.8,
    react: 0.55,
    ejected: 1,
    fall: 0.95,
    // Queda real: fica no chão até o tempo acabar (não é pulso).
    down: 2.6,
    signal: 0.9,
    'throw-in': 1.0,
    'carry-ball': .8,
    'place-ball': .9,
    'pick-ball': .9,
    stepover: .62,
    rainbow: .58,
    elastico: .55,
    roulette: .7,
    catch: .8,
    miss: 1.07
  };

  function startGesture(name, duration, opts = {}) {
    if (!GESTURES[name]) return null;
    if (gesture.clip && gesture.clipName) fadeAction(gesture.clipName, 0, { fade: 0.08, mask: 'full' });
    gesture.name = name;
    gesture.maskName = opts.mask || 'full';
    gesture.mask = mixamoMask(gesture.maskName);
    gesture.weight = Math.max(0, Math.min(1, opts.weight ?? 1));
    gesture.time = 0;
    gesture.duration = Number.isFinite(duration) ? duration : GESTURES[name];
    const nativeClip = NATIVE_LEAGUE_GESTURES?.[name];
    // Nesse rig nunca aplique as rotações procedurais Mixamo: quando não há
    // um .anim equivalente, mantenha a locomoção/idle nativa sem torcer membros.
    gesture.clip = Boolean(NATIVE_LEAGUE_GESTURES);
    gesture.clipName = nativeClip && playerPack.clips.has(nativeClip) ? nativeClip : null;
    if (gesture.clipName) {
      const action = fadeAction(gesture.clipName, gesture.weight, { once: true, fade: 0.08, mask: 'full' });
      // Respeita o tempo real do .anim; a chamada do gameplay continua podendo
      // encurtar apenas a janela de controle sem deformar a pose.
      if (action) gesture.duration = Math.max(gesture.duration, action.getClip().duration);
    }
    return name;
  }

  /** Peso da camada de gesto: entra rápido, segura e sai antes do fim. */
  function gestureEnvelope() {
    const t = gesture.time;
    const total = gesture.duration;
    const fadeIn = Math.min(0.1, total * 0.25);
    // Quem está caído no gramado não "volta" suavemente: fica deitado até o
    // fim e só então levanta. Sem fade-out para o gesto 'down'.
    const fadeOut = gesture.name === 'down' ? 0 : Math.min(0.18, total * 0.3);
    const rise = fadeIn > 0 ? Math.min(1, t / fadeIn) : 1;
    const fall = fadeOut > 0 ? Math.min(1, Math.max(0, (total - t) / fadeOut))
      : (gesture.name === 'down' ? Math.min(1, Math.max(0, (total - t) / 0.3)) : 1);
    const smooth = value => value * value * (3 - 2 * value);
    return smooth(Math.min(rise, fall));
  }

  function applyGesture(step) {
    if (!gesture.name) return;
    gesture.time += step;
    if (gesture.time >= gesture.duration) {
      if (gesture.clip && gesture.clipName) fadeAction(gesture.clipName, 0, { fade: 0.12, mask: 'full' });
      gesture.name = null;
      gesture.clip = false;
      gesture.clipName = null;
      return;
    }
    applyingGesture = true;
    if (gesture.clip) {
      applyingGesture = false;
      return;
    }
    const p = gesture.time / gesture.duration;
    const w = gestureEnvelope();
    const dir = gesture.dir >= 0 ? 1 : -1;
    const wave = Math.sin(Math.PI * p);
    const ease=(a,b)=>{const t=Math.max(0,Math.min(1,(p-a)/(b-a)));return t*t*(3-2*t);};
    switch (gesture.name) {
      case 'catch': {
        for(const side of ['left','right']){
          addBoneRotation(bones[side+'Arm'],-.95*wave,0,0,w);
          addBoneRotation(bones[side+'ForeArm'],-.8*wave,0,0,w);
          addBoneRotation(bones[side+'UpLeg'],-.18*wave,0,0,w);
          addBoneRotation(bones[side+'Leg'],.3*wave,0,0,w);
        }
        break;
      }
      case 'carry-ball': {
        for(const [side,sign] of [['left',1],['right',-1]]){
          poseBoneRotation(bones[side+'Arm'],-.65,0,-.5*sign,w);
          poseBoneRotation(bones[side+'ForeArm'],-.7,0,-.22*sign,w);
        }
        break;
      }
      case 'pick-ball':
      case 'place-ball': {
        const bend=Math.sin(Math.PI*p);
        bones.hips.position.y-=.45*bend*w;
        addBoneRotation(bones.spine,.9*bend,0,0,w);
        addBoneRotation(bones.spine2,.65*bend,0,0,w);
        for(const side of ['left','right']){
          addBoneRotation(bones[side+'UpLeg'],-1.15*bend,0,0,w);
          addBoneRotation(bones[side+'Leg'],2.15*bend,0,0,w);
          poseBoneRotation(bones[side+'Arm'],-.65-.55*bend,0,side==='left'?-.5:.5,w);
          poseBoneRotation(bones[side+'ForeArm'],-.7*(1-bend),0,side==='left'?-.22:.22,w);
        }
        break;
      }
      case 'stepover': {
        const circle=p*Math.PI*5;
        addBoneRotation(bones.rightUpLeg,-.62*Math.sin(Math.PI*p),.48*Math.sin(circle),.42*Math.cos(circle)*wave,w);
        addBoneRotation(bones.rightLeg,.62*wave,0,0,w);
        addBoneRotation(bones.leftUpLeg,-.12*wave,0,0,w);
        addBoneRotation(bones.spine2,.06*wave,.18*Math.sin(circle),-.16*Math.sin(circle),w);
        addBoneRotation(bones.leftArm,-.2*wave,0,.25*wave,w);
        addBoneRotation(bones.rightArm,-.15*wave,0,-.2*wave,w);
        break;
      }
      case 'elastico': {
        const whip=Math.sin(p*Math.PI*2);
        addBoneRotation(bones.rightUpLeg,-.5*wave,.62*whip,.3*wave,w);
        addBoneRotation(bones.rightLeg,.58*wave,0,0,w);
        addBoneRotation(bones.spine2,0,.28*whip,-.2*whip,w);
        addBoneRotation(bones.leftArm,-.18*wave,0,.22*wave,w);
        break;
      }
      case 'roulette': {
        addBoneRotation(bones.hips,0,p*Math.PI*2,0,w);
        addBoneRotation(bones.rightUpLeg,-.38*wave,.42*wave,0,w);
        addBoneRotation(bones.leftUpLeg,-.22*wave,-.28*wave,0,w);
        addBoneRotation(bones.spine2,.1*wave,0,0,w);
        addBoneRotation(bones.leftArm,-.28*wave,0,.35*wave,w);
        addBoneRotation(bones.rightArm,-.22*wave,0,-.3*wave,w);
        break;
      }
      case 'rainbow': {
        addBoneRotation(bones.rightUpLeg,-1.05*wave,0,.18*wave,w);
        addBoneRotation(bones.rightLeg,.95*wave,0,0,w);
        addBoneRotation(bones.leftUpLeg,.22*wave,0,0,w);
        addBoneRotation(bones.spine2,-.12*wave,0,0,w);
        bones.hips.position.y+=.04*wave*w;
        break;
      }
      case 'receive': {
        const side=preferredFoot==='Left'?'left':'right',sign=side==='left'?1:-1;
        poseBoneRotation(bones[side+'UpLeg'],-.22*wave,sign*.28*wave,0,w);
        poseBoneRotation(bones[side+'Leg'],.38*wave,0,0,w);
        poseBoneRotation(bones[side+'Foot'],-.1*wave,sign*.24*wave,0,w);
        addBoneRotation(bones.spine2,.07*wave,-sign*.06*wave,0,w);
        break;
      }
      case 'volley': {
        const side=preferredFoot==='Left'?'left':'right';
        poseBoneRotation(bones[side+'UpLeg'],-1.15*wave,0,.08*wave,w);
        poseBoneRotation(bones[side+'Leg'],.6*(1-wave),0,0,w);
        addBoneRotation(bones.spine2,-.13*wave,.14*wave,0,w);
        addBoneRotation(bones.leftArm,-.3*wave,0,.55*wave,w);
        addBoneRotation(bones.rightArm,-.2*wave,0,-.55*wave,w);
        break;
      }
      case 'kick': {
        // Chute em quatro tempos: armada (a perna vai atrás), contato (a perna
        // passa pelo corpo), acompanhamento (a perna cruza à frente) e apoio
        // (o pé de apoio planta e o tronco se inclina, senão o boneco parece
        // chutar flutuando). O corpo gira em torno do pé de apoio.
        const pose=kickPose(p,gesture.kind),side=preferredFoot==='Left'?'left':'right',other=side==='left'?'right':'left',sign=side==='left'?1:-1;
        const contact=Math.min(1,Math.max(0,(p-0.24)/0.16));          // 0→1 no contato
        const follow=Math.min(1,Math.max(0,(p-0.46)/0.4));            // 0→1 no acompanhamento
        const plant=Math.min(1,Math.max(0,p/0.3));                    // apoio se firma
        poseBoneRotation(bones[side+'UpLeg'],pose.hip,sign*pose.opening,0,w);
        poseBoneRotation(bones[side+'Leg'],pose.knee,0,0,w);
        // O pé ganha o "chicote" no contato: antes e depois ele fica relaxado.
        poseBoneRotation(bones[side+'Foot'],-.12-.34*contact*(1-follow),sign*pose.opening,0,w);
        // Pé de apoio: joelho flexiona para absorver e a perna acompanha o giro.
        addBoneRotation(bones[other+'UpLeg'],(.12+.1*contact)*wave,0,0,w);
        addBoneRotation(bones[other+'Leg'],(-.16-.22*contact)*wave,0,0,w);
        addBoneRotation(bones[other+'Foot'],.1*plant*wave,0,0,w);
        // Tronco: inclina sobre a bola no contato e gira com o quadril.
        addBoneRotation(bones.spine2,pose.torso+.22*contact*(1-follow)*wave,-sign*(.16*wave+.2*follow),0,w);
        addBoneRotation(bones.hips,0,0,sign*.12*follow,wave);
        // Braços abrem para o equilíbrio: contrários à perna que chuta.
        const balance=.45*wave+.25*contact;
        addBoneRotation(bones.leftArm,-.15*wave,0,balance*(side==='left'?-.9:.9),w);
        addBoneRotation(bones.rightArm,-.1*wave,0,balance*(side==='left'?.9:-.9),w);
        addBoneRotation(bones.leftForearm,-.35*contact*wave,0,0,w);
        addBoneRotation(bones.rightForearm,-.35*contact*wave,0,0,w);
        break;
      }
      case 'header': {
        addBoneRotation(bones.spine2, 0.35 * wave, 0, 0, w);
        addBoneRotation(bones.neck, -0.5 * wave, 0, 0, w);
        addBoneRotation(bones.head, -0.4 * wave, 0, 0, w);
        addBoneRotation(bones.leftUpLeg, -0.25 * wave, 0, 0, w);
        addBoneRotation(bones.rightUpLeg, 0.25 * wave, 0, 0, w);
        break;
      }
      case 'celebrate': {
        const lift=Math.sin(Math.PI*Math.min(1,p*1.25)),style=({arms:0,fist:1,wide:2}[options.celebration]??Number(number)%3);
        addBoneRotation(bones.leftArm,style===1?-.5*lift:-1.9*lift,0,style===2?.85*lift:0,w);
        addBoneRotation(bones.rightArm,-1.9*lift,0,style===2?-.85*lift:0,w);
        addBoneRotation(bones.leftForeArm,-.45*lift,0,0,w);
        addBoneRotation(bones.rightForeArm,style===1?-1.0*lift:-.3*lift,0,0,w);
        addBoneRotation(bones.spine2,-.07*lift,.05*Math.sin(p*Math.PI*2),0,w);
        addBoneRotation(bones.head,-.13*lift,0,0,w);break;
      }
      case 'dive': {
        // Carrega a perna de apoio → impulsão → voo → contato lateral → levanta.
        // Arco do quadril acompanha o deslocamento horizontal do goleiro.
        const push=ease(.09,.30), land=ease(.42,.64), recover=ease(.78,1);
        const extension=push*(1-recover), grounded=land*(1-recover);
        const preload=ease(0,.08)*(1-ease(.12,.28));
        const crouch=Math.sin(Math.PI*Math.min(1,p/.24))*.12;
        const flight=.25*Math.sin(Math.PI*Math.max(0,Math.min(1,(p-.09)/.50)));
        bones.hips.position.y=bindHipY+(flight-crouch-.18*extension-.46*grounded)*w;
        addBoneRotation(bones.hips,.08*extension,0,-1.35*extension*dir,w);
        addBoneRotation(bones.spine2,.16*grounded,0,.10*grounded*dir,w);
        for(const [side,sign] of [['left',1],['right',-1]]){
          const leading=sign===dir;
          poseBoneRotation(bones[side+'Arm'],-(leading?3.02:2.92)*extension+.5*grounded,0,-sign*.16*extension,w);
          poseBoneRotation(bones[side+'ForeArm'],-(leading?.05:.12)*extension-.45*grounded,0,0,w);
          addBoneRotation(bones[side+'UpLeg'],-(leading?.18:.42)*extension-.28*preload,0,sign*.13*extension,w);
          addBoneRotation(bones[side+'Leg'],(leading?.28:.75)*extension+.20*grounded+.55*preload,0,0,w);
        }
        break;
      }
      case 'tackle': {
        // Uma perna estendida, outra recolhida. Segura o contato até o fim
        // do deslizamento, depois apoia o braço e recupera sem levantar cedo.
        const enter=ease(0,.22),recover=ease(.65,1),slide=enter*(1-recover);
        const push=ease(.58,.78)*(1-ease(.78,1));
        bones.hips.position.y=bindHipY-(gesture.mask&&!gesture.mask.has('Hips')?0:gesture.weight)*.72*slide*w;
        addBoneRotation(bones.hips,-.18*slide,0,-.23*slide*dir,w);
        addBoneRotation(bones.leftUpLeg,-1.48*slide,0,.12*slide,w);
        addBoneRotation(bones.leftLeg,.13*slide+.45*push,0,0,w);
        addBoneRotation(bones.leftFoot,.2*slide,0,0,w);
        addBoneRotation(bones.rightUpLeg,-1.8*slide,0,-.18*slide,w);
        addBoneRotation(bones.rightLeg,2.6*slide,0,0,w);
        addBoneRotation(bones.rightFoot,-.65*slide,0,0,w);
        addBoneRotation(bones.spine2,.32*slide+.2*push,0,0,w);
        addBoneRotation(bones.leftArm,.35*slide,0,.7*slide,w);
        addBoneRotation(bones.rightArm,.2*slide,0,-.65*slide,w);
        break;
      }
      case 'fall': {
        // Queda em três tempos, como o corpo cai de verdade:
        //  1) desequilíbrio (0–28%): o tronco vai para trás, os braços procuram
        //     o chão e os joelhos começam a ceder;
        //  2) colapso (28–72%): o quadril desce e o corpo gira até o gramado;
        //  3) impacto (72–100%): pequeno ricochete e o corpo relaxa — antes a
        //     queda ia direto para o chão e parecia um boneco de pau.
        const fade = Math.min(1, Math.max(0, (gesture.mask && !gesture.mask.has('Hips') ? 0 : gesture.weight)));
        const impact = 1 - wave; // 0 no começo do pulso, 1 no fim
        const settle = Math.min(1, Math.max(0, (impact - 0.7) / 0.3));
        const rebound = Math.sin(settle * Math.PI) * 0.06;
        // 1) desequilíbrio: tronco atrás, braços abrindo.
        addBoneRotation(bones.spine2, -0.22 * fade * w, 0, 0.06 * fade * dir, w);
        addBoneRotation(bones.neck, -0.14 * fade * w, 0, 0, w);
        // 2) colapso: quadril desce com amortecedor (o `rebound` dá o quique).
        bones.hips.position.y = bindHipY - fade * (0.64 * wave - rebound);
        addBoneRotation(bones.hips, (0.55 * fade + 0.6 * fade * wave) * w, 0, 0.25 * wave * dir, w);
        // Joelhos flexionam em ordem (a perna de apoio cede primeiro).
        addBoneRotation(bones.leftUpLeg, (-0.25 - 0.35 * wave) * fade, 0, 0, w);
        addBoneRotation(bones.leftLeg, (-0.3 - 0.45 * wave) * fade, 0, 0, w);
        addBoneRotation(bones.rightUpLeg, (0.35 + 0.4 * wave) * fade, 0, 0, w);
        addBoneRotation(bones.rightLeg, (0.5 + 0.55 * wave) * fade, 0, 0, w);
        // 3) impacto: os braços amortecem a queda e depois relaxam no chão.
        addBoneRotation(bones.leftArm, (-0.9 - 0.5 * wave) * fade, 0, (0.35 + 0.3 * wave) * fade, w);
        addBoneRotation(bones.rightArm, (-0.9 - 0.5 * wave) * fade, 0, -(0.35 + 0.3 * wave) * fade, w);
        addBoneRotation(bones.leftForearm, (-0.5 - 0.3 * settle) * fade, 0, 0, w);
        addBoneRotation(bones.rightForearm, (-0.5 - 0.3 * settle) * fade, 0, 0, w);
        break;
      }
      case 'down': {
        // Deitado no gramado. `lie` sobe rápido (cai em ~0,3 s) e desce só no
        // final, quando o atleta se levanta. `wave` é o pulso do envelope,
        // que aqui não é usado: a pose é estável, com um leve contorcer.
        const t = gesture.time, total = gesture.duration;
        const lie = Math.min(1, t / 0.3) * Math.min(1, Math.max(0, (total - t) / 0.42));
        const writhe = Math.sin(t * 5.2) * 0.06 * lie;
        // Quadril desce quase meio metro: o corpo fica na altura do gramado.
        bones.hips.position.y = bindHipY - 0.52 * lie;
        // Deitado de costas, girado em torno do eixo do corpo.
        addBoneRotation(bones.hips, -1.45 * lie + writhe, 0, 0.12 * lie, lie);
        // Pernas dobradas, joelhos para cima.
        addBoneRotation(bones.leftUpLeg, 0.62 * lie + writhe, 0, 0.16 * lie, lie);
        addBoneRotation(bones.rightUpLeg, 0.92 * lie - writhe, 0, -0.2 * lie, lie);
        addBoneRotation(bones.leftLeg, -0.95 * lie, 0, 0, lie);
        addBoneRotation(bones.rightLeg, -0.68 * lie, 0, 0, lie);
        addBoneRotation(bones.leftFoot, -0.2 * lie, 0, 0, lie);
        addBoneRotation(bones.rightFoot, -0.26 * lie, 0, 0, lie);
        if (downKind === 'face') {
          // Mão no rosto: o braço sobe e cobre a cara.
          addBoneRotation(bones.rightArm, -0.35 * lie, 0.55 * lie, -1.05 * lie, lie);
          addBoneRotation(bones.rightForeArm, -1.9 * lie, 0, 0, lie);
          addBoneRotation(bones.leftArm, -0.2 * lie, 0, 0.62 * lie, lie);
          addBoneRotation(bones.leftForeArm, -0.5 * lie, 0, 0, lie);
          addBoneRotation(bones.head, -0.16 * lie, 0.2 * lie, 0, lie);
          addBoneRotation(bones.spine2, 0.1 * lie, 0, 0, lie);
        } else {
          addBoneRotation(bones.leftArm, -0.3 * lie, 0, 0.78 * lie, lie);
          addBoneRotation(bones.rightArm, -0.26 * lie, 0, -0.72 * lie, lie);
          addBoneRotation(bones.leftForeArm, -0.42 * lie, 0, 0, lie);
          addBoneRotation(bones.rightForeArm, -0.4 * lie, 0, 0, lie);
          addBoneRotation(bones.head, -0.24 * lie, 0, 0, lie);
        }
        break;
      }
      case 'react': {
        addBoneRotation(bones.spine2, 0.25 * wave, 0, 0, w);
        addBoneRotation(bones.leftArm, 0, 0, 1.1 * wave, w);
        addBoneRotation(bones.rightArm, 0, 0, -1.1 * wave, w);
        break;
      }
      case 'ejected': {
        // Sem protesto ou braços abertos: a locomoção abaixo mantém o balanço
        // curto e natural dos braços durante a caminhada até o túnel.
        break;
      }
      case 'throw-in': {
        // Arremesso de lateral: as duas mãos vão para trás da cabeça e o
        // tronco arqueia para trás; na saída, o corpo acompanha o lance para
        // a frente. `wave` é o envelope do gesto (0→1→0).
        const arch = Math.sin(Math.PI * Math.min(1, gesture.time / gesture.duration));
        addBoneRotation(bones.leftArm, -2.35 * arch, 0, 0.55 * arch, w);
        addBoneRotation(bones.rightArm, -2.35 * arch, 0, -0.55 * arch, w);
        addBoneRotation(bones.leftForeArm, -1.15 * arch, 0, 0, w);
        addBoneRotation(bones.rightForeArm, -1.15 * arch, 0, 0, w);
        addBoneRotation(bones.spine2, -0.32 * arch, 0, 0, w);
        addBoneRotation(bones.spine, -0.16 * arch, 0, 0, w);
        addBoneRotation(bones.head, 0.18 * arch, 0, 0, w);
        break;
      }
      case 'signal': {
        addBoneRotation(bones.rightArm, 0, 0, -2.2 * wave, w);
        addBoneRotation(bones.rightForeArm, 0, 0, -0.4 * wave, w);
        addBoneRotation(bones.spine2, 0, 0.2 * wave, 0, w);
        break;
      }
      default:
        break;
    }
    applyingGesture = false;
  }

  /** Ações vivas por clipe+máscara. */
  const actions = new Map();
  const gestureTimers = [];

  function actionFor(clipName, mask, key) {
    const source = playerPack.clips.get(clipName) || null;
    if (!source) return null;
    const cacheKey = `${clipName}|${key}`;
    if (actions.has(cacheKey)) return actions.get(cacheKey);
    const clip = maskClip(source, mask, key);
    if (!clip.tracks.length) return null;
    const action = mixer.clipAction(clip);
    action.setLoop(THREE.LoopRepeat, Infinity);
    action.enabled = true;
    action.setEffectiveWeight(0);
    action.play();
    actions.set(cacheKey, action);
    return action;
  }

  const state = {
    speed: 1,
    mask: 'full',
    locomotion: 'idle',
    gaitActive: false,
    locomotionWeights: { idle: 1, jog: 0, run: 0, sprint: 0 },
    gestures: new Map(),
    lastDistance: 0,
    shadowEnabled: true
  };

  function fadeAction(clipName, weight, opts = {}) {
    const mask = mixamoMask(opts.mask || state.mask);
    const key = opts.mask || state.mask || 'full';
    const action = actionFor(clipName, mask, key);
    if (!action) return null;
    const fade = Number.isFinite(opts.fade) ? Math.max(0.02, opts.fade) : 0.18;
    const target = Math.max(0, Math.min(1, weight));
    action.setEffectiveWeight(target);
    if (target <= 0.001) action.stop();
    if (opts.once) {
      action.setLoop(THREE.LoopOnce, 1);
      action.clampWhenFinished = true;
      action.reset();
      action.setEffectiveWeight(target);
      action.play();
    }
    action.userData = { fade, target };
    return action;
  }

  /** Locomoção: mistura idle/jog/run pela velocidade (blend tree). */
  let gaitPhase=0;
  let gaitGroundOffset=0,previousX=null,previousZ=null,previousSpeed=0,gaitAcceleration=0;
  let gaitStride=.65,shieldWeight=0,dribbleWeight=0,breathing=0,effort=0;
  function updateLocomotion(speed, dt, movement) {
    const measured = Math.max(0, Number(speed) || 0);
    // Histerese: microcorreções da IA e restos de velocidade depois do apito
    // não podem ligar/desligar o ciclo de passada e fazer uma perna mexer só.
    if (state.gaitActive ? measured < .42 : measured > .82) state.gaitActive = !state.gaitActive;
    const value = state.gaitActive ? measured : 0;
    let idle = 0;
    let jog = 0;
    let run = 0;
    if (value < 0.35) {
      idle = 1;
    } else if (value < 2.6) {
      const t = (value - 0.35) / 2.25;
      idle = 1 - t;
      jog = t;
    } else {
      const t = Math.min(1, (value - 2.6) / 3.4);
      jog = 1 - t;
      run = t;
    }
    // Ao ficar realmente parado, corta a locomoção no mesmo quadro. Fazer o
    // blend de jog/run continuar decaindo produzia passadas sem deslocamento,
    // sobretudo nas microcorreções de IA e dos goleiros.
    const blend=value===0?1:1-Math.exp(-dt*12);
    const targets={idle,jog,run};
    const lowPose=(Boolean(gesture.clipName) || ['dive','tackle','fall','miss','catch','throw-in'].includes(gesture.name)) && gesture.maskName==='full';
    const locomotionGain=lowPose?1-gestureEnvelope()*gesture.weight:1;
    // Fase compartilhada evita pernas opostas ao misturar trote e corrida.
    const cycle=runningCycle(state.locomotionWeights.run,model.scale.y,number);
    const strideScale=Math.max(.3,Math.min(1,Number(movement.strideScale)||1));
    gaitStride=cycle.stride*strideScale;
    cycle.distance*=strideScale;
    let travel=value*dt;
    if(Number.isFinite(movement.x)&&Number.isFinite(movement.z)){
      travel=previousX===null?0:Math.hypot(movement.x-previousX,movement.z-previousZ);
      previousX=movement.x;previousZ=movement.z;
      if(travel>Math.max(1.5,value*dt*3))travel=0; // reposições/teleportes não animam passos
    }
    gaitPhase=(gaitPhase+travel/cycle.distance*state.speed)%1;
    const acceleration=dt>0?(value-previousSpeed)/dt:0;
    gaitAcceleration+=(Math.max(-4,Math.min(8,acceleration))-gaitAcceleration)*(1-Math.exp(-dt*6));
    previousSpeed=value;
    for(const name of ['idle','jog','run']) {
      const weight=state.locomotionWeights[name]+(targets[name]-state.locomotionWeights[name])*blend;
      state.locomotionWeights[name]=weight;
      const action=actionFor(name,null,'full');if(!action)continue;
      action.setLoop(THREE.LoopRepeat,Infinity);
      action.setEffectiveWeight(weight*locomotionGain);
      // Não parar/resetar a cada transição: preserva a continuidade dos pés.
      if(!action.isRunning())action.play();
      if(name!=='idle'){
        action.setEffectiveTimeScale(0);
        action.time=gaitPhase*action.getClip().duration;
      }
    }
  }

  // ------------------------------------------------------------- canto do hino --
  // Estado contínuo: quem canta tem a boca abrindo/fechando e o corpo balançando
  // no ritmo. Fica desligado o resto do jogo (nada de boca mexendo à toa).
  const anthem = { timer: 0, elapsed: 0, seed: 0, intensity: 0 };
  function setMouthOpen(openness) {
    if (!mouthRig) return;
    const open = Math.max(0, Math.min(1, openness));
    const visible = open > 0.02;
    mouthRig.mesh.visible = visible;
    if (!visible) {
      mouthRig.mesh.scale.copy(mouthRig.baseScale);
      return;
    }
    // Fechada: um traço. Aberta: elipse de ~1 cm de altura com o lábio
    // esticando um pouco para os lados, como numa vogal cantada.
    mouthRig.mesh.scale.set(
      mouthRig.baseScale.x * (0.9 + open * 0.2),
      mouthRig.baseScale.y + open * 0.0092,
      mouthRig.baseScale.z
    );
  }
  function applyAnthemLayer(step) {
    if (!anthem.timer) return;
    anthem.elapsed += step;
    anthem.timer = Math.max(0, anthem.timer - step);
    if (anthem.timer <= 0 || anthem.intensity <= 0.001) {
      anthem.timer = 0;
      setMouthOpen(0);
      return;
    }
    setMouthOpen(anthemMouth(anthem.elapsed, anthem.seed) * anthem.intensity);
    if (nativeLocomotion) return;
    const sway = anthemSway(anthem.elapsed, anthem.seed);
    if (bones.spine2) {
      bones.spine2.rotation.z += sway.side * 0.5 * anthem.intensity;
      bones.spine2.rotation.x += Math.abs(sway.side) * 0.2 * anthem.intensity;
    }
    if (bones.head) {
      bones.head.rotation.x -= sway.nod * 0.8 * anthem.intensity;
      bones.head.rotation.y += sway.side * 1.4 * anthem.intensity;
    }
    for (const side of ['left', 'right']) {
      if (bones[side + 'Arm']) bones[side + 'Arm'].rotation.x -= 0.08 * anthem.intensity;
    }
  }

  const api = {
    root,
    body: model,
    head: bones.head,
    bones,
    arms: [
      { shoulder: bones.leftArm, forearm: bones.leftForeArm },
      { shoulder: bones.rightArm, forearm: bones.rightForeArm }
    ],
    legs: [
      { hip: bones.leftUpLeg, knee: bones.leftLeg, foot: bones.leftFoot },
      { hip: bones.rightUpLeg, knee: bones.rightLeg, foot: bones.rightFoot }
    ],
    mixer,
    isGltf: true,

    catchBall(){return startGesture('catch');},
    carryBall(duration=.8){return startGesture('carry-ball',duration,{mask:'upper'});},
    pickBall(duration=.9){return startGesture('pick-ball',duration);},
    placeBall(duration=.9){return startGesture('place-ball',duration);},
    skill(name='stepover'){
      const known=name==='rainbow'||name==='elastico'||name==='roulette'||name==='stepover';
      return startGesture(known?name:'stepover');
    },
    kick(type = 'shot') {
      gesture.kind=type;
      const result=startGesture(type==='volley'?'volley':'kick');
      // A física solta a bola no comando: o contato visual começa aqui também.
      if(type!=='volley' && !NATIVE_LEAGUE_GESTURES)gesture.time=gesture.duration*.32;
      return result;
    },
    pass(kind = 'pass') {
      return NATIVE_LEAGUE_GESTURES ? startGesture('pass', kind === 'cross' ? .58 : .42) : api.kick(kind);
    },
    header(duration = 0.4) {
      return startGesture('header', duration);
    },
    /**
     * Lateral com as mãos: a bola sai de trás da cabeça. Sem esta função o
     * `throwInTo` estourava (`model.throwIn is not a function`) e a partida
     * travava no meio do `tick` — era o lateral do rival que "não batia".
     */
    throwIn(duration = 0.72) {
      return startGesture('throw-in', duration);
    },
    celebrate(duration = 2.6) {
      return startGesture('celebrate', duration);
    },
    receive() {
      return startGesture('receive', .46);
    },
    dive(dir = 1) {
      gesture.dir = dir;
      return startGesture('dive');
    },
    slideTackle(dir = 1, duration = 0.82) {
      gesture.dir = dir;
      return startGesture('tackle', duration);
    },
    react(kind = 'bump', duration, opts = {}) {
      // `down` = vítima de falta: fica caída no gramado, mão no rosto quando
      // a entrada é dura. Os demais continuam sendo cambaleio curto.
      if (kind === 'down') {
        downKind = opts.handOnFace ? 'face' : 'body';
        return startGesture('down', duration ?? 2.6, { weight: 1 });
      }
      if (kind === 'ejected') return startGesture('ejected', duration);
      return startGesture(kind === 'fall' ? 'fall' : 'react', duration);
    },
    signal(duration = 1.1) {
      return startGesture('signal', duration);
    },
    /** Canto do hino: abre a boca nas sílabas e balança o corpo. */
    anthem(duration = 5, intensity = 1) {
      anthem.timer = Math.max(0.2, Number(duration) || 5);
      anthem.elapsed = 0;
      anthem.seed = ((number % 7) / 7) + ((String(options.name || '').length % 5) / 5);
      anthem.intensity = Math.max(0, Math.min(1, Number(intensity ?? 1)));
      return true;
    },
    stopAnthem() {
      anthem.timer = 0;
      anthem.intensity = 0;
      setMouthOpen(0);
    },
    /** Abre/fecha a boca à mão (testes e capturas; o jogo usa `anthem`). */
    setMouthOpen(openness) {
      setMouthOpen(openness);
    },
    get singing() {
      return anthem.timer > 0;
    },
    /** Ponto da boca no espaço do mundo (a câmera do hino enquadra nele). */
    mouthPoint(target) {
      if (!mouthRig) return null;
      const point = target?.isVector3 ? target : new THREE.Vector3();
      mouthRig.group.getWorldPosition(point);
      return point;
    },
    prepareCard() {},
    showCard() {},
    lookAt(target) {
      if (!target || !bones.head) return;
      const dx = target.x - root.position.x;
      const dz = target.z - root.position.z;
      const delta = Math.atan2(dx, dz) - root.rotation.y;
      const angle = Math.atan2(Math.sin(delta),Math.cos(delta));
      const yaw = Math.max(-0.7, Math.min(0.7, angle));
      if (bones.neck) bones.neck.rotation.y = yaw * 0.22;
      bones.head.rotation.y = yaw * 0.48;
      const pitch = Math.max(-0.28, Math.min(0.28, -(target.y || 0) * 0.08));
      bones.head.rotation.x += pitch;
    },

    setDynamicShadow(enabled) {
      const next = Boolean(enabled);
      if (next === state.shadowEnabled) return next;
      state.shadowEnabled = next;
      for (const mesh of shadowMeshes) mesh.castShadow = next;
      return next;
    },
    get castsDynamicShadow() {
      return state.shadowEnabled;
    },

    update(dt, movement = {}) {
      const step = Number.isFinite(dt) ? Math.min(0.1, Math.max(0, dt)) : 0;
      const distance = Number.isFinite(movement.distance) ? movement.distance : state.lastDistance;
      state.lastDistance = distance;
      const speed = Math.max(0, Number(movement.speed) || 0);
      mixer.timeScale = state.speed;
      bones.hips.position.y = bindHipY;
      if (nativeBindPose) {
        for (const [bone, bind] of nativeBindPose) {
          bone.position.copy(bind.position);
          bone.quaternion.copy(bind.quaternion);
          bone.scale.copy(bind.scale);
        }
      } else {
        for (const bone of rigBones) bone.quaternion.identity();
      }
      updateLocomotion(speed, step, movement);
      mixer.update(step);
      // Alguns clipes Quaternius incluem escala unitária no pescoço/cabeça;
      // reaplica a largura escolhida na carreira depois do mixer.
      if(bones.head&&options.face)bones.head.scale.x=faceWidth;
      // Substitui as curvas ruins dos joelhos do clipe antigo por trajetórias
      // de pés com apoio no solo. Gestos continuam sobre essa base.
      const gaitWeight=(state.locomotionWeights.jog+state.locomotionWeights.run)
        * (['dive','tackle','fall','place-ball','pick-ball','stepover'].includes(gesture.name)?1-gestureEnvelope():1);
      if(gaitWeight>.001&&!nativeLocomotion){
        for(const [side,offset]of [['left',0],['right',.5]]){
          const pose=runningLegPose(gaitPhase+offset,gaitStride,state.locomotionWeights.run);
          // O Low Poly tem pernas curtas e estilizadas. Limitar a amplitude
          // impede a dobra extrema de LBS que parecia alongar/engrossar a coxa.
          const legGain=playerPack===pack?1:.74;
          for(const [part,angle]of [['UpLeg',pose.hip],['Leg',pose.knee],['Foot',pose.ankle]]){
            const bone=bones[side+part];
            gQuat.setFromEuler(gEuler.set(angle*legGain,0,0));
            bone.quaternion.identity().slerp(gQuat,gaitWeight);
          }
        }
        bones.hips.position.y=bindHipY;
        // Ombros alternam frente/trás; cotovelo abre quando o braço vai para trás.
        for(const [side,offset] of [['left',0],['right',.5]]){
          const arm=runningArmPose(gaitPhase+offset,state.locomotionWeights.run);
          for(const [part,x,z] of [['Arm',arm.shoulder,side==='left'?-.035:.035],['ForeArm',arm.elbow,0]]){
            gQuat.setFromEuler(gEuler.set(x,0,z));
            bones[side+part].quaternion.identity().slerp(gQuat,gaitWeight);
          }
          addBoneRotation(bones[side+'Hand'],0,arm.twist,0,gaitWeight);
        }
      }
      if(!nativeLocomotion&&!['dive','tackle','fall'].includes(gesture.name)){
        const running=state.locomotionWeights.run;
        bones.hips.position.y+=.018*running*(1-Math.cos(gaitPhase*Math.PI*4));
        // Tronco ereto no andar; inclinação pequena e única ao correr.
        bones.spine.rotation.x=.055*running+Math.max(0,gaitAcceleration)*.009*gaitWeight;
        const twist=Math.sin(gaitPhase*Math.PI*2)*gaitWeight;
        bones.hips.rotation.y=-.035*twist;
        bones.spine.rotation.y=.06*twist;
        // Mesmo sentido do tronco: o queixo (pesos no pescoço) não vai contra o crânio.
        bones.neck.rotation.y=.04*twist;
        bones.head.rotation.y=.03*twist;
        bones.head.rotation.x=-.02*running;
        bones.spine2.rotation.x=0;
      }
      // As camadas abaixo foram desenhadas nos eixos Mixamo. O League-Soccer
      // já traz balanço, respiração e condução nos próprios .anim; somar essas
      // rotações era o que jogava braços para trás e entortava os joelhos.
      if (!nativeLocomotion) {
      addBoneRotation(bones.spine2, 0, 0, Number(movement.lean) || 0, 1);
      if(gaitWeight>.5&&!gesture.name){
        root.updateMatrixWorld(true);
        const feet=[bones.leftFoot,bones.rightFoot];let min=Infinity;
        for(const foot of feet)min=Math.min(min,foot.getWorldPosition(floorPoint).y-root.position.y);
        if(!runningFlight(gaitPhase,state.locomotionWeights.run)){
          const targetOffset=(.13*model.scale.y-min)/model.scale.y;
          gaitGroundOffset+=(targetOffset-gaitGroundOffset)*(1-Math.exp(-step*22));
        }
        // Não prender os pés ao chão na fase aérea: isso transformava corrida
        // em caminhada acelerada mesmo com joelhos e braços animados.
        bones.hips.position.y+=gaitGroundOffset;
      }
      // Proteção e preparação são camadas contextuais, sem mexer no controle.
      shieldWeight+=((movement.protecting?.7:0)-shieldWeight)*(1-Math.exp(-step*8));
      effort+=((speed>5?1:0)-effort)*(1-Math.exp(-step*.18));breathing+=step*(1.3+effort*.6);
      dribbleWeight+=((movement.ownsBall?gaitWeight*Math.min(1,speed/2.5):0)-dribbleWeight)*(1-Math.exp(-step*9));
      if(!gesture.name){
        // Condução clássica: ombros contrabalançam toques curtos sem mudar o pé/bola.
        const dribble=dribbleWeight;
        addBoneRotation(bones.spine2,.04,Math.sin(gaitPhase*Math.PI*2)*.09,0,dribble);
        addBoneRotation(bones.hips,0,Math.sin(gaitPhase*Math.PI*2)*.03,0,dribble);
        addBoneRotation(bones.leftForeArm,-.18,0,.08,dribble);
        addBoneRotation(bones.rightForeArm,-.18,0,-.08,dribble);
        addBoneRotation(bones.leftArm,-.08,0,.12,dribble);
        addBoneRotation(bones.rightArm,-.06,0,-.12,dribble);
        // Small preferred-foot taps give ball carrying a distinct rhythm from
        // an empty sprint without disturbing the planted-foot gait or the ball.
        const leadSide=preferredFoot==='Left'?'left':'right';
        const tap=Math.pow(Math.max(0,Math.sin(gaitPhase*Math.PI*2+(leadSide==='left'?Math.PI:0))),5)*dribble;
        addBoneRotation(bones[leadSide+'UpLeg'],.045*tap,0,0,1);
        addBoneRotation(bones[leadSide+'Leg'],.09*tap,0,0,1);
        addBoneRotation(bones[leadSide+'Foot'],-.055*tap,0,0,1);
        addBoneRotation(bones.spine2,.035*effort*Math.sin(breathing*Math.PI*2),shieldWeight*.1,0,1);
        addBoneRotation(bones.leftArm,-.16,0,.32,shieldWeight);
        addBoneRotation(bones.rightArm,-.12,0,-.32,shieldWeight);
        if(movement.shotCharge>0){
          const side=preferredFoot==='Left'?'left':'right',w=Math.min(.8,movement.shotCharge);
          addBoneRotation(bones[side+'UpLeg'],.34,0,0,w);
          addBoneRotation(bones[side+'Leg'],.7,0,0,w);
          addBoneRotation(bones.spine2,.06,0,0,w);
        }
      }
      // Vida em campo: parado, o atleta respira, olha em volta e redistribui o
      // peso de um pé para o outro. Sem isso ele fica com a pose congelada do
      // clipe `idle` e parece um manequim — o pedido de "jogadores mais
      // articulados" começa por aqui. Vale só quando não há gesto tocando.
      if(!gesture.name){
        const still=Math.max(0,1-state.locomotionWeights.jog-state.locomotionWeights.run);
        if(still>.01){
          // Respiração: peito sobe/desce devagar, ombros acompanham.
          const idleBreath=Math.sin(breathing*Math.PI*1.15);
          addBoneRotation(bones.spine2,-.012*idleBreath,0,0,still);
          addBoneRotation(bones.spine,.008*idleBreath,0,0,still);
          addBoneRotation(bones.leftArm,0,0,.022*idleBreath,still);
          addBoneRotation(bones.rightArm,0,0,-.022*idleBreath,still);
          // Cabeça viva: olha para os lados em ciclos diferentes do corpo.
          const look=Math.sin(breathing*.42)*.16+Math.sin(breathing*.17)*.09;
          addBoneRotation(bones.head,Math.sin(breathing*.33)*.03,look,0,still);
          addBoneRotation(bones.neck,0,look*.22,0,still);
          // O corpo pode respirar, mas as pernas ficam rigorosamente na pose
          // idle. A antiga troca de peso mexia um joelho sem deslocamento e
          // parecia uma passada espontânea.
          const sway=Math.sin(breathing*.55);
          addBoneRotation(bones.hips,0,0,sway*.012,still);
          bones.hips.position.y+=.004*idleBreath*still;
        }
      }
      }
      applyGesture(step);
      if (['dive', 'tackle', 'fall'].includes(gesture.name)) {
        // Keep contact landmarks above the turf during low poses.
        root.updateMatrixWorld(true);
        let minY = Infinity;
        for (const joint of floorJoints) minY = Math.min(minY, joint.getWorldPosition(floorPoint).y - root.position.y);
        if (minY < 0.065) bones.hips.position.y += (0.065 - minY) / model.scale.y;
      }
      // Gestos com prazo: quando o clipe acaba, o peso volta a zero.
      for (let index = gestureTimers.length - 1; index >= 0; index -= 1) {
        const timer = gestureTimers[index];
        timer.remaining -= step;
        if (timer.remaining <= 0) {
          timer.action.setEffectiveWeight(0);
          timer.action.stop();
          gestureTimers.splice(index, 1);
        }
      }
      applyAnthemLayer(step);
    },

    dispose() {
      mixer.stopAllAction();
      mixer.uncacheRoot(model);
      for(const geometry of gloveGeometries)geometry.dispose();
      for (const material of materials) material.dispose();
      for (const texture of ownedTextures) texture.dispose();
      shadow.geometry.dispose();
      shadow.material.dispose();
      root.traverse(object => { object.userData.disposed = true; });
    }
  };

  /** Camadas de animação para esta malha (mesma API de `animation.js`). */
  api.animation = {
    get speed() {
      return state.speed;
    },
    set speed(value) {
      const next = Number(value);
      if (Number.isFinite(next)) state.speed = Math.max(0, Math.min(4, next));
    },
    get mask() {
      return state.mask;
    },
    applyMask(group) {
      state.mask = group || 'full';
      return state.mask;
    },
    blend(clipName, weight = 1, opts = {}) {
      if (GESTURES[clipName]) return weight > 0 ? startGesture(clipName, opts.duration, { ...opts, mask: opts.mask || state.mask }) : api.animation.stop(clipName);
      const action = fadeAction(clipName, weight, opts);
      return action ? `${clipName}|${opts.mask || state.mask || 'full'}` : null;
    },
    trigger(clipName, opts = {}) {
      if (GESTURES[clipName]) return startGesture(clipName, opts.duration, { ...opts, mask: opts.mask || state.mask });
      const duration = Number.isFinite(opts.duration)
        ? opts.duration
        : (playerPack.clips.get(clipName)?.duration || 0.6);
      const action = fadeAction(clipName, opts.weight ?? 1, { ...opts, once: true, fade: 0.08 });
      if (!action) return null;
      gestureTimers.push({ action, remaining: Math.max(0.12, duration) });
      return `${clipName}|${opts.mask || state.mask || 'full'}`;
    },
    stop(clipName) {
      let stopped = 0;
      if (!clipName || clipName === gesture.name) { gesture.name = null; stopped++; }
      for (const [key, action] of actions) {
        if (clipName && !key.startsWith(String(clipName))) continue;
        action.setEffectiveWeight(0);
        action.stop();
        actions.delete(key);
        stopped += 1;
      }
      return stopped;
    },
    state() {
      return {
        model: 'glb',
        speed: state.speed,
        gaitPhase,gaitStride,gaitAcceleration,
        mask: state.mask,
        weights: { ...state.locomotionWeights },
        layers: [...actions.entries()]
          .filter(([, action]) => action.isRunning() && action.getEffectiveWeight() > 0.001)
          .map(([key, action]) => ({
            clip: key.split('|')[0],
            mask: key.split('|')[1],
            weight: Number(action.getEffectiveWeight().toFixed(3))
          })).concat(gesture.name ? [{ clip: gesture.name, mask: gesture.maskName, weight: gestureEnvelope() * gesture.weight }] : []),
        gesture: gesture.name,
        distance: state.lastDistance
      };
    },
    /** Alias exigido pela API de animação compartilhada (`animation.js`). */
    stats() {
      return api.animation.state();
    }
  };

  return api;
}
