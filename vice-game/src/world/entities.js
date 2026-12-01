// Modelos 3D de Vice Leonida:
// - Carrega automaticamente os arquivos .GLB reais enviados em `assets/brand/` (Corvette, Fiesta,
//   Pontiac GTO, Cruze Police, Moto 004, Motorhome Triple E Commander, Standing Man e Citizen NPC Pack),
//   exibindo um proxy leve instantâneo no 1º frame e trocando para o .GLB real assim que decodificado!
// - Todos os carros/motos giram as rodas proporcionalmente à velocidade, esterçam as dianteiras e possuem porta articulada!
// - Todos os NPCs do Citizen Pack têm braços relaxados junto ao corpo (sem A-pose!) e animação completa de braços e pernas!

import { THREE } from './engine.js';
import { getVehicleModel } from '../data/vehicles.js';
import {
  GLB_ASSETS,
  loadGlbOnce,
  loadCitizenTemplates,
  instantiateArticulatedCitizen,
  instantiateNormalizedVehicle,
  instantiateRiggedProtagonist,
  resolveVehicleGlbUrl,
  resolveCharacterGlbUrl
} from './glb-loader.js';

let citizenVariantCursor = 0;

export function createCharacterMesh({
  characterId = 'lucia',
  topColor = '#ff2a85',
  bottomColor = '#2b4570',
  skinColor = '#c98a63',
  hairColor = '#1f1412',
  isPolice = false,
  isProtagonist = false,
  hasWeapon = false
} = {}) {
  const root = new THREE.Group();
  const fallbackGroup = new THREE.Group();
  root.add(fallbackGroup);

  const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.72 });
  const topMat = new THREE.MeshStandardMaterial({ color: isPolice ? '#1d3557' : topColor, roughness: 0.65 });
  const botMat = new THREE.MeshStandardMaterial({ color: isPolice ? '#0f1c2e' : bottomColor, roughness: 0.75 });
  const hairMat = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.8 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: '#1b1d24', roughness: 0.7 });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.58, 0.26), topMat);
  torso.position.y = 1.08;
  torso.castShadow = true;
  fallbackGroup.add(torso);

  const headGroup = new THREE.Group();
  headGroup.position.y = 1.54;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.32), skinMat);
  headGroup.add(head);

  if (isPolice) {
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.38), botMat);
    cap.position.set(0, 0.19, 0.03);
    headGroup.add(cap);
  } else {
    const hair = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.16, 0.35), hairMat);
    hair.position.set(0, 0.15, -0.02);
    headGroup.add(hair);
  }
  fallbackGroup.add(headGroup);

  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.31, 1.32, 0);
  const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.52, 0.14), skinMat);
  leftArm.position.y = -0.22;
  leftArmPivot.add(leftArm);
  fallbackGroup.add(leftArmPivot);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.31, 1.32, 0);
  const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.52, 0.14), skinMat);
  rightArm.position.y = -0.22;
  rightArmPivot.add(rightArm);
  fallbackGroup.add(rightArmPivot);

  const gunMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.13, 0.36),
    new THREE.MeshStandardMaterial({ color: '#222630', metalness: 0.65, roughness: 0.35 })
  );
  gunMesh.position.set(0.28, 1.18, 0.32);
  gunMesh.visible = Boolean(hasWeapon || isPolice);
  root.add(gunMesh);

  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.12, 0.78, 0);
  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.68, 0.18), botMat);
  leftLeg.position.y = -0.34;
  const leftShoe = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.12, 0.25), shoeMat);
  leftShoe.position.set(0, -0.7, 0.03);
  leftLegPivot.add(leftLeg, leftShoe);
  fallbackGroup.add(leftLegPivot);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.12, 0.78, 0);
  const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.68, 0.18), botMat);
  rightLeg.position.y = -0.34;
  const rightShoe = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.12, 0.25), shoeMat);
  rightShoe.position.set(0, -0.7, 0.03);
  rightLegPivot.add(rightLeg, rightShoe);
  fallbackGroup.add(rightLegPivot);

  let walkPhase = 0;
  let riggedInstance = null;
  let citizenInstance = null;

  if (isProtagonist) {
    resolveCharacterGlbUrl(characterId, GLB_ASSETS.protagonist).then(url => loadGlbOnce(url)).then(gltf => {
      if (!gltf) return;
      const inst = instantiateRiggedProtagonist(gltf, { outfitTint: topColor });
      if (!inst) return;
      riggedInstance = inst;
      fallbackGroup.visible = false;
      root.add(inst.node);
      root.userData.glbLoaded = 'standing_man.glb';
    });
  } else if (isPolice) {
    loadGlbOnce(GLB_ASSETS.protagonist).then(gltf => {
      if (!gltf) return;
      const inst = instantiateRiggedProtagonist(gltf, { outfitTint: '#1d3557' });
      if (!inst) return;
      riggedInstance = inst;
      fallbackGroup.visible = false;
      root.add(inst.node);
      root.userData.glbLoaded = 'standing_man.glb';
    });
  } else {
    const variantIdx = citizenVariantCursor++;
    loadCitizenTemplates().then(templates => {
      if (!templates || !templates.length) return;
      const chosenTemplate = templates[variantIdx % templates.length];
      const inst = instantiateArticulatedCitizen(chosenTemplate);
      if (!inst) return;
      citizenInstance = inst;
      fallbackGroup.visible = false;
      root.add(inst.node);
      root.userData.glbLoaded = 'citizen_npc_pack';
    });
  }

  function animate(dt, speed, aiming = false, showGun = false, poseOpts = {}) {
    const mode = poseOpts.mode || 'foot';
    gunMesh.visible = Boolean(showGun && mode === 'foot');
    gunMesh.position.set(0.26, aiming ? 1.34 : 1.02, aiming ? 0.44 : 0.18);

    if (riggedInstance) {
      riggedInstance.animateRig(dt, speed, aiming, poseOpts);
      return;
    }

    if (citizenInstance) {
      citizenInstance.animateCitizen(dt, speed);
      return;
    }

    if (mode === 'ragdoll') {
      const t = Math.min(1, (poseOpts.ragdollTime || 0) * 2.8);
      fallbackGroup.rotation.x = -t * (Math.PI * 0.48);
      fallbackGroup.position.y = 0.2;
      return;
    }
    if (mode === 'enterCar' || mode === 'exitCar') {
      const p = mode === 'exitCar' ? (1 - (poseOpts.doorProgress || 0)) : (poseOpts.doorProgress || 0);
      const sitT = Math.max(0, Math.min(1, (p - 0.3) / 0.5));
      fallbackGroup.position.set(0, -sitT * 0.42, 0);
      leftLegPivot.rotation.x = -sitT * 1.25;
      rightLegPivot.rotation.x = -sitT * 1.25;
      leftArmPivot.rotation.x = -0.95;
      rightArmPivot.rotation.x = -sitT * 0.95;
      return;
    }
    if (mode === 'bike') {
      fallbackGroup.rotation.x = 0.35;
      fallbackGroup.rotation.z = (poseOpts.steer || 0) * 0.24;
      fallbackGroup.position.set(0, -0.18, -0.14);
      leftLegPivot.rotation.x = -0.95;
      rightLegPivot.rotation.x = -0.95;
      leftArmPivot.rotation.x = -1.1;
      rightArmPivot.rotation.x = -1.1;
      return;
    }

    fallbackGroup.rotation.set(0, 0, 0);
    fallbackGroup.position.set(0, 0, 0);

    if (speed > 0.2) {
      walkPhase += dt * (4.8 + speed * 1.15);
      const swing = Math.sin(walkPhase) * Math.min(0.85, 0.24 + speed * 0.075);
      leftLegPivot.rotation.x = swing;
      rightLegPivot.rotation.x = -swing;
      leftArmPivot.rotation.x = -swing * 0.85;
      rightArmPivot.rotation.x = aiming ? -1.42 : swing * 0.85;
      torso.position.y = 1.08 + Math.abs(Math.cos(walkPhase * 2)) * 0.038;
    } else {
      leftLegPivot.rotation.x *= 0.82;
      rightLegPivot.rotation.x *= 0.82;
      leftArmPivot.rotation.x *= 0.82;
      rightArmPivot.rotation.x = aiming ? -1.45 : rightArmPivot.rotation.x * 0.82;
      torso.position.y = 1.08;
    }
  }

  function setColors({ top, bottom, skin, hair }) {
    if (top) {
      topMat.color.set(top);
      riggedInstance?.tintOutfit(top);
    }
    if (bottom) botMat.color.set(bottom);
    if (skin) skinMat.color.set(skin);
    if (hair) hairMat.color.set(hair);
  }

  return { root, animate, setColors, gunMesh };
}

export function createVehicleMesh(modelId, customColor = null) {
  const spec = getVehicleModel(modelId);
  const color = customColor || spec.colors[0] || '#ff2a85';
  const root = new THREE.Group();
  const fallbackGroup = new THREE.Group();
  root.add(fallbackGroup);

  const bodyMat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.26,
    metalness: 0.45
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#171a24', roughness: 0.72 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#90e0ef',
    roughness: 0.14,
    metalness: 0.65,
    transparent: true,
    opacity: 0.72
  });
  const headLightMat = new THREE.MeshBasicMaterial({ color: '#fff8d6' });
  const tailLightMat = new THREE.MeshBasicMaterial({ color: '#ff1e56' });

  const fallbackWheels = [];
  let fallbackDoorHinge = null;
  let sirenRed = null;
  let sirenBlue = null;
  let currentDoorAngle = 0;

  if (spec.isBike) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.52, 1.65), bodyMat);
    frame.position.set(0, 0.68, 0);
    frame.castShadow = true;
    fallbackGroup.add(frame);

    const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.22, 14);
    wheelGeo.rotateZ(Math.PI / 2);
    for (const wz of [-0.72, 0.74]) {
      const steerPivot = new THREE.Group();
      steerPivot.position.set(0, 0.36, wz);
      const w = new THREE.Mesh(wheelGeo, darkMat);
      steerPivot.add(w);
      fallbackGroup.add(steerPivot);
      fallbackWheels.push({ steerPivot, spinMesh: w, isFront: wz > 0, radius: 0.36 });
    }
  } else {
    const w = spec.width;
    const l = spec.length;
    const chassisH = spec.category === 'suv' ? 0.95 : 0.52;

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(w, chassisH, l), bodyMat);
    chassis.position.y = 0.56;
    chassis.castShadow = true;
    fallbackGroup.add(chassis);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(w * 0.84, 0.46, l * 0.48), glassMat);
    cabin.position.set(0, 1.02, -0.15);
    fallbackGroup.add(cabin);

    // Porta articulada esquerda (+X) no fallback também!
    fallbackDoorHinge = new THREE.Group();
    fallbackDoorHinge.position.set(w * 0.5 + 0.01, 0.58, l * 0.16);
    const doorMesh = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.48, 0.95), bodyMat);
    doorMesh.position.set(0, 0, -0.475);
    fallbackDoorHinge.add(doorMesh);
    fallbackDoorHinge.visible = false;
    fallbackGroup.add(fallbackDoorHinge);

    for (const sx of [-w * 0.34, w * 0.34]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.08), headLightMat);
      hl.position.set(sx, 0.58, l * 0.5 + 0.02);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.15, 0.08), tailLightMat);
      tl.position.set(sx, 0.6, -l * 0.5 - 0.02);
      fallbackGroup.add(hl, tl);
    }

    const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.28, 14);
    wheelGeo.rotateZ(Math.PI / 2);
    const wx = w * 0.48;
    const wz = l * 0.32;
    for (const [px, pz] of [[-wx, wz], [wx, wz], [-wx, -wz], [wx, -wz]]) {
      const steerPivot = new THREE.Group();
      steerPivot.position.set(px, 0.36, pz);
      const wheel = new THREE.Mesh(wheelGeo, darkMat);
      steerPivot.add(wheel);
      fallbackGroup.add(steerPivot);
      fallbackWheels.push({ steerPivot, spinMesh: wheel, isFront: pz > 0, radius: 0.36 });
    }
  }

  if (spec.isTaxi) {
    const taxiSign = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.2, 0.26),
      new THREE.MeshBasicMaterial({ color: '#ffbe0b' })
    );
    taxiSign.position.set(0, spec.height + 0.1, -0.05);
    root.add(taxiSign);
  }

  if (spec.isPolice) {
    sirenRed = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.14, 0.22),
      new THREE.MeshBasicMaterial({ color: '#ff1e56' })
    );
    sirenRed.position.set(-0.28, spec.height + 0.08, -0.1);
    sirenBlue = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.14, 0.22),
      new THREE.MeshBasicMaterial({ color: '#00bbf9' })
    );
    sirenBlue.position.set(0.28, spec.height + 0.08, -0.1);
    root.add(sirenRed, sirenBlue);
  }

  if (spec.category === 'super') {
    const underglow = new THREE.Mesh(
      new THREE.PlaneGeometry(spec.width * 0.9, spec.length * 0.85),
      new THREE.MeshBasicMaterial({
        color: '#00f5d4',
        transparent: true,
        opacity: 0.34,
        side: THREE.DoubleSide
      })
    );
    underglow.rotation.x = -Math.PI / 2;
    underglow.position.y = 0.06;
    root.add(underglow);
  }

  const smokeRing = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 8, 8),
    new THREE.MeshBasicMaterial({ color: '#495057', transparent: true, opacity: 0.0 })
  );
  smokeRing.position.set(0, 1.1, spec.length * 0.34);
  root.add(smokeRing);

  let glbVehicle = null;
  if (spec.glbUrl) {
    resolveVehicleGlbUrl(spec.id, spec.glbUrl).then(url => loadGlbOnce(url)).then(gltf => {
      if (!gltf) return;
      const inst = instantiateNormalizedVehicle(gltf, {
        targetLength: spec.length,
        yawOffset: spec.glbYaw || 0,
        tintColor: spec.tintGlb ? color : null,
        isBike: Boolean(spec.isBike),
        bodyColor: color
      });
      if (!inst) return;
      glbVehicle = inst;
      glbVehicle.setDoorAngle(currentDoorAngle);
      fallbackGroup.visible = false;
      root.add(inst.node);
      root.userData.glbLoaded = spec.glbUrl;
      root.userData.wheelCount = inst.wheelCount;
    });
  }

  function setBodyColor(hex) {
    bodyMat.color.set(hex);
    glbVehicle?.setColor(hex);
  }

  function setDoorAngle(rad) {
    currentDoorAngle = Math.max(0, Math.min(1.25, rad));
    glbVehicle?.setDoorAngle(currentDoorAngle);
    if (fallbackDoorHinge) {
      fallbackDoorHinge.visible = currentDoorAngle > 0.012;
      fallbackDoorHinge.rotation.y = -currentDoorAngle;
    }
  }

  function updateVisuals(dt, speed, elapsed, sirenActive = false, hpRatio = 1, steer = 0) {
    // 1. Giro das rodas e esterçamento das dianteiras (tanto no proxy quanto no .GLB real!)
    if (glbVehicle) {
      glbVehicle.updateWheels(dt, speed, steer);
    } else {
      const steerAngle = -steer * (spec.isBike ? 0.28 : 0.44);
      for (const fw of fallbackWheels) {
        fw.spinMesh.rotation.x += (speed * dt) / fw.radius;
        if (fw.isFront) fw.steerPivot.rotation.y = steerAngle;
      }
    }

    if (spec.isBike) {
      root.rotation.z = steer * Math.min(1, Math.abs(speed) / 8) * 0.28;
    }

    if (sirenRed && sirenBlue) {
      if (sirenActive) {
        const blink = Math.floor(elapsed * 9) % 2 === 0;
        sirenRed.scale.setScalar(blink ? 1.25 : 0.85);
        sirenBlue.scale.setScalar(blink ? 0.85 : 1.25);
      } else {
        sirenRed.scale.setScalar(1);
        sirenBlue.scale.setScalar(1);
      }
    }

    if (hpRatio < 0.4) {
      smokeRing.material.opacity = 0.45;
      smokeRing.position.y = 1.05 + ((elapsed * 1.8) % 0.9);
      smokeRing.scale.setScalar(0.8 + ((elapsed * 1.8) % 0.9));
    } else {
      smokeRing.material.opacity = 0;
    }
  }

  return { root, spec, setBodyColor, setDoorAngle, updateVisuals };
}
