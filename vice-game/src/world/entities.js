// Modelos 3D articulados e leves para mobile:
// - Humanoides (Lucia, Jason, pedestres e policiais VCPD) com animação procedural de caminhada, corrida e mira
// - Carros esportivos, conversíveis, SUVs, táxis, motos e viaturas com giroflex e rodas giratórias

import { THREE } from './engine.js';
import { getVehicleModel } from '../data/vehicles.js';

export function createCharacterMesh({
  topColor = '#ff2a85',
  bottomColor = '#2b4570',
  skinColor = '#c98a63',
  hairColor = '#1f1412',
  isPolice = false,
  hasWeapon = false
} = {}) {
  const root = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.72 });
  const topMat = new THREE.MeshStandardMaterial({ color: isPolice ? '#1d3557' : topColor, roughness: 0.65 });
  const botMat = new THREE.MeshStandardMaterial({ color: isPolice ? '#0f1c2e' : bottomColor, roughness: 0.75 });
  const hairMat = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.8 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: '#1b1d24', roughness: 0.7 });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.58, 0.26), topMat);
  torso.position.y = 1.08;
  torso.castShadow = true;
  root.add(torso);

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
  root.add(headGroup);

  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.31, 1.32, 0);
  const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.52, 0.14), skinMat);
  leftArm.position.y = -0.22;
  leftArmPivot.add(leftArm);
  root.add(leftArmPivot);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.31, 1.32, 0);
  const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.52, 0.14), skinMat);
  rightArm.position.y = -0.22;
  rightArmPivot.add(rightArm);

  const gunMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.12, 0.34),
    new THREE.MeshStandardMaterial({ color: '#222630', metalness: 0.65, roughness: 0.35 })
  );
  gunMesh.position.set(0, -0.44, 0.16);
  gunMesh.visible = Boolean(hasWeapon || isPolice);
  rightArmPivot.add(gunMesh);
  root.add(rightArmPivot);

  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.12, 0.78, 0);
  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.68, 0.18), botMat);
  leftLeg.position.y = -0.34;
  const leftShoe = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.12, 0.25), shoeMat);
  leftShoe.position.set(0, -0.7, 0.03);
  leftLegPivot.add(leftLeg, leftShoe);
  root.add(leftLegPivot);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.12, 0.78, 0);
  const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.68, 0.18), botMat);
  rightLeg.position.y = -0.34;
  const rightShoe = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.12, 0.25), shoeMat);
  rightShoe.position.set(0, -0.7, 0.03);
  rightLegPivot.add(rightLeg, rightShoe);
  root.add(rightLegPivot);

  let walkPhase = 0;

  function animate(dt, speed, aiming = false, showGun = false) {
    gunMesh.visible = Boolean(showGun);
    if (speed > 0.2) {
      walkPhase += dt * (4.5 + speed * 1.15);
      const swing = Math.sin(walkPhase) * Math.min(0.85, 0.22 + speed * 0.075);
      leftLegPivot.rotation.x = swing;
      rightLegPivot.rotation.x = -swing;
      leftArmPivot.rotation.x = -swing * 0.85;
      rightArmPivot.rotation.x = aiming ? -1.42 : swing * 0.85;
      torso.position.y = 1.08 + Math.abs(Math.cos(walkPhase * 2)) * 0.035;
    } else {
      leftLegPivot.rotation.x *= 0.82;
      rightLegPivot.rotation.x *= 0.82;
      leftArmPivot.rotation.x *= 0.82;
      rightArmPivot.rotation.x = aiming ? -1.45 : rightArmPivot.rotation.x * 0.82;
      torso.position.y = 1.08;
    }
  }

  function setColors({ top, bottom, skin, hair }) {
    if (top) topMat.color.set(top);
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

  const wheels = [];
  let sirenRed = null;
  let sirenBlue = null;
  let smokeRing = null;

  if (spec.isBike) {
    // Moto esportiva NRG-600
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.52, 1.65), bodyMat);
    frame.position.set(0, 0.68, 0);
    frame.castShadow = true;
    root.add(frame);

    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.16, 0.72), darkMat);
    seat.position.set(0, 0.96, -0.18);
    root.add(seat);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.28, 0.35), glassMat);
    windshield.position.set(0, 1.05, 0.56);
    windshield.rotation.x = -0.4;
    root.add(windshield);

    const headlight = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.08), headLightMat);
    headlight.position.set(0, 0.84, 0.86);
    root.add(headlight);

    const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.22, 14);
    wheelGeo.rotateZ(Math.PI / 2);
    for (const wz of [-0.72, 0.74]) {
      const w = new THREE.Mesh(wheelGeo, darkMat);
      w.position.set(0, 0.36, wz);
      root.add(w);
      wheels.push(w);
    }
  } else {
    // Chassi principal
    const w = spec.width;
    const l = spec.length;
    const chassisH = spec.category === 'suv' ? 0.68 : 0.52;

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(w, chassisH, l), bodyMat);
    chassis.position.y = 0.56;
    chassis.castShadow = true;
    root.add(chassis);

    // Faixa esportiva neon embaixo ou listra lateral da polícia
    if (spec.isPolice) {
      const whiteDoor = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.03, chassisH * 0.75, l * 0.44),
        new THREE.MeshStandardMaterial({ color: '#f8f9fa', roughness: 0.4 })
      );
      whiteDoor.position.set(0, 0.56, 0);
      root.add(whiteDoor);
    } else if (spec.category === 'super' || spec.category === 'sports') {
      const underglow = new THREE.Mesh(
        new THREE.PlaneGeometry(w * 0.92, l * 0.88),
        new THREE.MeshBasicMaterial({
          color: spec.category === 'super' ? '#00f5d4' : '#ff2a85',
          transparent: true,
          opacity: 0.38,
          side: THREE.DoubleSide
        })
      );
      underglow.rotation.x = -Math.PI / 2;
      underglow.position.y = 0.16;
      root.add(underglow);
    }

    // Cabine / Para-brisa
    if (!spec.convertible) {
      const cabinH = spec.category === 'suv' ? 0.62 : 0.46;
      const cabinL = spec.category === 'suv' ? l * 0.62 : l * 0.48;
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(w * 0.84, cabinH, cabinL), glassMat);
      cabin.position.set(0, 0.56 + chassisH * 0.5 + cabinH * 0.46, -0.15);
      root.add(cabin);

      const roofCap = new THREE.Mesh(new THREE.BoxGeometry(w * 0.8, 0.08, cabinL * 0.9), bodyMat);
      roofCap.position.set(0, 0.56 + chassisH * 0.5 + cabinH * 0.92, -0.15);
      root.add(roofCap);
    } else {
      // Conversível aberto estilo Vice Beach
      const windshield = new THREE.Mesh(new THREE.BoxGeometry(w * 0.84, 0.38, 0.12), glassMat);
      windshield.position.set(0, 0.98, 0.55);
      windshield.rotation.x = -0.45;
      const seats = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 0.32, 0.85), darkMat);
      seats.position.set(0, 0.82, -0.2);
      root.add(windshield, seats);
    }

    // Placa amarela de Táxi no teto
    if (spec.isTaxi) {
      const taxiSign = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, 0.22, 0.28),
        new THREE.MeshBasicMaterial({ color: '#ffbe0b' })
      );
      taxiSign.position.set(0, 1.42, -0.1);
      root.add(taxiSign);
    }

    // Giroflex VCPD (vermelho e azul)
    if (spec.isPolice) {
      sirenRed = new THREE.Mesh(
        new THREE.BoxGeometry(0.48, 0.16, 0.24),
        new THREE.MeshBasicMaterial({ color: '#ff1e56' })
      );
      sirenRed.position.set(-0.28, 1.42, -0.12);
      sirenBlue = new THREE.Mesh(
        new THREE.BoxGeometry(0.48, 0.16, 0.24),
        new THREE.MeshBasicMaterial({ color: '#00bbf9' })
      );
      sirenBlue.position.set(0.28, 1.42, -0.12);
      root.add(sirenRed, sirenBlue);
    }

    // Aerofólio traseiro nos supercarros
    if (spec.category === 'super') {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(w * 0.94, 0.08, 0.32), darkMat);
      wing.position.set(0, 0.98, -l * 0.44);
      root.add(wing);
    }

    // Faróis dianteiros (+Z é a frente do carro) e lanternas traseiras (-Z)
    for (const sx of [-w * 0.34, w * 0.34]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.08), headLightMat);
      hl.position.set(sx, 0.58, l * 0.5 + 0.02);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.15, 0.08), tailLightMat);
      tl.position.set(sx, 0.6, -l * 0.5 - 0.02);
      root.add(hl, tl);
    }

    // 4 rodas
    const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.28, 14);
    wheelGeo.rotateZ(Math.PI / 2);
    const wx = w * 0.48;
    const wz = l * 0.32;
    for (const [px, pz] of [[-wx, wz], [wx, wz], [-wx, -wz], [wx, -wz]]) {
      const wheel = new THREE.Mesh(wheelGeo, darkMat);
      wheel.position.set(px, 0.36, pz);
      root.add(wheel);
      wheels.push(wheel);
    }
  }

  // Indicador de fumaça quando o veículo está com pouco HP
  smokeRing = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 8, 8),
    new THREE.MeshBasicMaterial({ color: '#495057', transparent: true, opacity: 0.0 })
  );
  smokeRing.position.set(0, 1.1, spec.length * 0.34);
  root.add(smokeRing);

  function setBodyColor(hex) {
    bodyMat.color.set(hex);
  }

  function updateVisuals(dt, speed, elapsed, sirenActive = false, hpRatio = 1) {
    const spin = speed * dt * 2.4;
    for (const w of wheels) w.rotation.x += spin;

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

  return { root, spec, setBodyColor, updateVisuals };
}
