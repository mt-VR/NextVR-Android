// Gameplay tático adaptado do League-Soccer (Apache-2.0) para o plano X/Z do
// XFC. Não porta o motor C++ nem altera física/modelo/seleção da bola.

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const length = (x, z) => Math.hypot(x, z) || 1;

/** Imagem mental curta: jogadores reagem ao ponto futuro, não à bola perfeita do quadro. */
export function mentalBall(ball, reaction = 0.14) {
  const t = clamp(Number(reaction) || 0, 0, 0.7);
  return {
    x: ball.position.x + ball.velocity.x * t,
    z: ball.position.z + ball.velocity.z * t
  };
}

/**
 * Campo de forças de apoio do League-Soccer: mantém a vaga-base, abre linhas
 * atrás dos marcadores, repele companheiros/rota da bola e aproxima o bloco do
 * portador sem fazer todos correrem para ele.
 */
export function supportForceTarget({ player, base, owner, teammates, opponents, ball, attackSign, makeRun = false }) {
  if (!owner || owner === player) return base;
  let x = base.x;
  let z = base.z;
  const role = base.role || player.tacticalBase?.role || '';
  const roleRepel = ['CB', 'LB', 'RB'].includes(role) ? 2.2
    : role === 'CDM' ? 2 : ['CM', 'CAM'].includes(role) ? 1.5 : 1;

  const attract = (ox, oz, power, scale) => {
    const dx = ox - player.x, dz = oz - player.z;
    const d = length(dx, dz);
    const weight = power * clamp(1 - d / scale, 0, 1);
    x += (dx / d) * weight;
    z += (dz / d) * weight;
  };
  const repel = (ox, oz, power, scale) => {
    const dx = player.x - ox, dz = player.z - oz;
    const d = length(dx, dz);
    const weight = power * clamp(1 - d / scale, 0, 1);
    x += (dx / d) * weight;
    z += (dz / d) * weight;
  };

  // Flock moderado para formar uma rede de passe em torno do portador.
  attract(owner.x, owner.z, 1.25, 28);

  // O anti-ímã fica atrás do marcador em relação ao portador, liberando a linha.
  const nearestOpponents = opponents
    .filter(opponent => opponent.active)
    .sort((a, b) => Math.hypot(a.x - player.x, a.z - player.z) - Math.hypot(b.x - player.x, b.z - player.z))
    .slice(0, 3);
  for (const opponent of nearestOpponents) {
    const awayX = opponent.x - owner.x, awayZ = opponent.z - owner.z;
    const d = length(awayX, awayZ);
    repel(opponent.x + awayX / d * 2, opponent.z + awayZ / d * 2, 1.15 * roleRepel, makeRun ? 2.5 : 5.5);
  }

  for (const mate of teammates) {
    if (!mate.active || mate === player || mate === owner || mate.isKeeper) continue;
    repel(mate.x, mate.z, 1.1, 10.5);
  }

  // Não bloqueia o corredor de um passe em movimento.
  for (const horizon of [0.2, 0.42, 0.64]) {
    repel(ball.position.x + ball.velocity.x * horizon, ball.position.z + ball.velocity.z * horizon, 0.58, 3.1);
  }

  if (makeRun) {
    x += attackSign * 8.5;
    z *= 0.82;
  }
  return { ...base, x, z };
}

/** Corpo entre o rival e o ponto de finalização, com previsão de 140 ms. */
export function defensiveCoverTarget({ base, opponent, ownGoalX, role = '' }) {
  if (!opponent) return base;
  const predictedX = opponent.x + (opponent.vx || 0) * 0.14;
  const predictedZ = opponent.z + (opponent.vz || 0) * 0.14;
  const goalDx = ownGoalX - predictedX;
  const goalDz = -predictedZ;
  const goalDistance = length(goalDx, goalDz);
  const shootThreshold = opponent.hasBall ? 24 : 8;
  const thresholdDistance = clamp(goalDistance - shootThreshold, 0.4, 60);
  const shootingX = predictedX + goalDx / goalDistance * thresholdDistance;
  const shootingZ = predictedZ + goalDz / goalDistance * thresholdDistance;
  const oppToPoint = Math.hypot(shootingX - predictedX, shootingZ - predictedZ);
  const meToPoint = Math.hypot(shootingX - base.x, shootingZ - base.z);
  const slack = Math.max(0, meToPoint - Math.max(0.4, oppToPoint - 4));
  if (slack <= 0) return base;
  const d = length(shootingX - base.x, shootingZ - base.z);
  const roleBias = ['CB', 'LB', 'RB'].includes(role) ? 0.82 : role === 'CDM' ? 0.68 : 0.5;
  return {
    ...base,
    x: base.x + (shootingX - base.x) / d * Math.min(slack, d) * roleBias,
    z: base.z + (shootingZ - base.z) / d * Math.min(slack, d) * roleBias
  };
}

/** Linha defensiva dinâmica e compressão suave de quatro metros. */
export function offsideTrapTarget({ target, ball, owner, opponents, ownGoalX, halfLength }) {
  const goalSign = Math.sign(ownGoalX) || 1;
  const futureBall = (ball.position.x + ball.velocity.x * 0.7) * goalSign;
  const ownerDepth = owner ? (owner.x + (owner.vx || 0) * 0.15) * goalSign + 4 : -Infinity;
  let threatDepth = -Infinity;
  for (const opponent of opponents) {
    if (!opponent.active || opponent.isKeeper) continue;
    threatDepth = Math.max(threatDepth, (opponent.x + (opponent.vx || 0) * 0.1) * goalSign);
  }
  const lineDepth = clamp(Math.max(futureBall, ownerDepth, threatDepth - 4), halfLength - 46, halfLength - 6);
  const depth = target.x * goalSign;
  const areaFront = lineDepth - 2;
  if (depth <= areaFront) return target;
  const factor = clamp((depth - areaFront) / 4, 0, 1);
  return { ...target, x: (areaFront + 2 * factor) * goalSign };
}
