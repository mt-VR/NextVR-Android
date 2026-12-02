// Movimentação dos jogadores: velocidade, direção e suavização.
//
// O jogador guarda a posição em números simples (x, z) e o modelo 3D é
// sincronizado com o grupo do three.js a cada quadro.

import { PITCH } from './constants.js';

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

/**
 * Perfil cinemático do atleta controlado. Os valores são acelerações em m/s²,
 * não multiplicadores visuais: a velocidade é integrada e a posição nasce
 * dela. Isso mantém a mesma resposta em 30, 60 ou 90 Hz.
 */
export const PLAYER_MOTION = Object.freeze({
  acceleration: 8.4,
  sprintAcceleration: 9.2,
  braking: 12.8,
  turnAcceleration: 10.6,
  lateralGrip: 3.4,
  stopSpeed: 0.035,
  maxStep: 1 / 60
});

function moveVelocityTowards(player, targetVx, targetVz, maxChange) {
  const dx = targetVx - player.vx;
  const dz = targetVz - player.vz;
  const distance = Math.hypot(dx, dz);
  if (distance <= maxChange || distance < 1e-8) {
    player.vx = targetVx;
    player.vz = targetVz;
    return;
  }
  const scale = maxChange / distance;
  player.vx += dx * scale;
  player.vz += dz * scale;
}

/**
 * Controle direto com inércia. Diferente de `steerPlayer`, não cria um ponto
 * invisível à frente do atleta e não corrige sua trajetória em direção à bola.
 * O vetor recebido é a intenção do analógico no plano do campo.
 */
export function drivePlayer(player, inputX, inputZ, dt, maxSpeed, {
  traction = 1,
  sprint = false,
  acceleration = sprint ? PLAYER_MOTION.sprintAcceleration : PLAYER_MOTION.acceleration,
  braking = PLAYER_MOTION.braking,
  turnAcceleration = PLAYER_MOTION.turnAcceleration,
  lateralGrip = PLAYER_MOTION.lateralGrip,
  clampToField = true
} = {}) {
  const total = clamp(Number(dt) || 0, 0, 0.1);
  const grip = clamp(Number(traction) || 1, 0.45, 1.2);
  const rawX = Number(inputX) || 0;
  const rawZ = Number(inputZ) || 0;
  const magnitude = clamp(Math.hypot(rawX, rawZ), 0, 1);
  const length = Math.hypot(rawX, rawZ);
  const dirX = length > 1e-6 ? rawX / length : 0;
  const dirZ = length > 1e-6 ? rawZ / length : 0;
  const targetSpeed = Math.max(0, Number(maxSpeed) || 0) * magnitude;
  let remaining = total;

  // Subpassos impedem que uma queda momentânea para 20–30 FPS transforme a
  // mudança de direção em um salto lateral, sem exigir mais renderizações.
  while (remaining > 1e-8) {
    const step = Math.min(PLAYER_MOTION.maxStep, remaining);
    remaining -= step;
    const speed = Math.hypot(player.vx, player.vz);

    if (magnitude < 0.001) {
      moveVelocityTowards(player, 0, 0, braking * grip * step);
    } else {
      const alignment = speed > 0.05
        ? clamp((player.vx * dirX + player.vz * dirZ) / speed, -1, 1)
        : 1;
      const targetVx = dirX * targetSpeed;
      const targetVz = dirZ * targetSpeed;
      let rate = speed > targetSpeed + 0.05 ? braking : acceleration;
      if (alignment < 0.82) rate = turnAcceleration;
      // Numa inversão brusca o atleta primeiro planta o pé e perde momento;
      // não troca instantaneamente uma corrida para frente por corrida de ré.
      if (alignment < -0.15 && speed > 0.45) {
        moveVelocityTowards(player, 0, 0, braking * grip * step);
      } else {
        moveVelocityTowards(player, targetVx, targetVz, rate * grip * step);
      }

      // Dissipa somente a componente transversal ao novo comando. A componente
      // de avanço conserva inércia; a derrapagem lateral não fica acumulada.
      const along = player.vx * dirX + player.vz * dirZ;
      const lateralX = player.vx - dirX * along;
      const lateralZ = player.vz - dirZ * along;
      const lateralDamping = Math.exp(-lateralGrip * grip * step);
      player.vx = dirX * along + lateralX * lateralDamping;
      player.vz = dirZ * along + lateralZ * lateralDamping;
    }

    if (Math.hypot(player.vx, player.vz) < PLAYER_MOTION.stopSpeed && magnitude < 0.001) {
      player.vx = 0;
      player.vz = 0;
    }
    player.x += player.vx * step;
    player.z += player.vz * step;
    if (clampToField) clampToPitch(player, 1.2);
  }
  return Math.hypot(player.vx, player.vz);
}

/** Limpa a velocidade do jogador na direção do alvo. */
export function steerPlayer(player, targetX, targetZ, dt, maxSpeed = 6.4, { arrive = 0.6, turn = 12, clamp = true, traction = 1 } = {}) {
  const grip = Math.max(0.45, Math.min(1.2, Number(traction) || 1));
  const dx = targetX - player.x;
  const dz = targetZ - player.z;
  const distance = Math.hypot(dx, dz);

  if (distance < 0.05) {
    const damping=Math.exp(-Math.max(0,dt)*12*grip);
    player.vx *= damping;
    player.vz *= damping;
    player.x+=player.vx*dt;player.z+=player.vz*dt;
    if (clamp) clampToPitch(player, 1.2);
    return 0;
  }

  // Aceleração e frenagem suaves.
  const desiredSpeed = distance < arrive ? maxSpeed * (distance / arrive) : maxSpeed;
  const desiredVx = (dx / distance) * desiredSpeed;
  const desiredVz = (dz / distance) * desiredSpeed;
  const step=Math.max(0,Math.min(.1,dt));
  const factor=1-Math.exp(-Math.max(1,turn)*step);
  const changeX=(desiredVx-player.vx)*factor,changeZ=(desiredVz-player.vz)*factor;
  const accelerating=desiredSpeed>Math.hypot(player.vx,player.vz);
  const maxChange=(accelerating?9.5:14)*step*grip;
  const ratio=Math.min(1,maxChange/Math.max(.00001,Math.hypot(changeX,changeZ)));
  player.vx+=changeX*ratio;player.vz+=changeZ*ratio;

  player.x += player.vx * dt;
  player.z += player.vz * dt;
  if (clamp) clampToPitch(player, 1.2);
  return Math.hypot(player.vx, player.vz);
}

/** Mantém o jogador dentro do campo (com uma margem para as laterais). */
export function clampToPitch(player, margin = 1.2) {
  const minX = -PITCH.halfLength - margin;
  const maxX = PITCH.halfLength + margin;
  const minZ = -PITCH.halfWidth - margin;
  const maxZ = PITCH.halfWidth + margin;
  if (player.x < minX) {
    player.x = minX;
    if (player.vx < 0) player.vx = 0;
  } else if (player.x > maxX) {
    player.x = maxX;
    if (player.vx > 0) player.vx = 0;
  }
  if (player.z < minZ) {
    player.z = minZ;
    if (player.vz < 0) player.vz = 0;
  } else if (player.z > maxZ) {
    player.z = maxZ;
    if (player.vz > 0) player.vz = 0;
  }
}

/** Vira o modelo do jogador para um ponto do campo. */
export function faceTowards(player, x, z, dt, turnSpeed = 9) {
  const dx = x - player.x;
  const dz = z - player.z;
  // Alvo em cima do jogador: mantém a orientação (evita giro no lugar).
  if (Math.hypot(dx, dz) < 0.35) return;
  const angle = Math.atan2(dx, dz);
  let difference = angle - player.facingAngle;
  while (difference > Math.PI) difference -= Math.PI * 2;
  while (difference < -Math.PI) difference += Math.PI * 2;
  // Inclinação do corpo na curva (animação de giro natural).
  player.turnLean = Math.max(-0.32, Math.min(0.32, -difference * 0.55));
  player.facingAngle += difference * (1 - Math.exp(-turnSpeed * Math.max(0, dt)));
  player.root.rotation.y = player.facingAngle;
  player.facing.x = Math.sin(player.facingAngle);
  player.facing.z = Math.cos(player.facingAngle);
}

/**
 * Faz o jogador olhar para onde está correndo. Só vira de verdade quando a
 * velocidade é relevante — parado, o atleta mantém a orientação e olha a
 * bola (evita o "corredor de costas").
 *
 * @returns {boolean} true quando o modelo foi orientado pela velocidade
 */
export function faceVelocity(player, dt, turnSpeed = 10, minSpeed = 0.15) {
  const speed = Math.hypot(player.vx, player.vz);
  if (speed < minSpeed) {
    player.turnLean *= Math.max(0, 1 - 6 * dt);
    return false;
  }
  const angle = Math.atan2(player.vx, player.vz);
  let difference = angle - player.facingAngle;
  while (difference > Math.PI) difference -= Math.PI * 2;
  while (difference < -Math.PI) difference += Math.PI * 2;
  player.turnLean = Math.max(-0.32, Math.min(0.32, -difference * 0.55));
  player.facingAngle += difference * (1 - Math.exp(-turnSpeed * Math.max(0, dt)));
  player.root.rotation.y = player.facingAngle;
  player.facing.x = Math.sin(player.facingAngle);
  player.facing.z = Math.cos(player.facingAngle);
  return true;
}

/** Velocidade escalar do jogador no quadro. */
export function playerSpeed(player) {
  return Math.hypot(player.vx, player.vz);
}
