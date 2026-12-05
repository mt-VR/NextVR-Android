// Câmeras e eixos de controle para a partida. A câmera de transmissão fica
// sempre no mesmo lado do campo: a jogada pode ser acompanhada sem girar o
// referencial do analógico ou trocar cima/baixo na tela.

import { PITCH } from './constants.js';

export const BROADCAST_CAMERA_SIDE = 1;

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

/** Norte do analógico sempre aponta para o mesmo eixo do gramado. */
export function worldMovementFromStick(moveX = 0, moveZ = 0) {
  return { x: Number(moveX) || 0, z: -(Number(moveZ) || 0) };
}

/**
 * Converte o analógico para o plano do campo usando o eixo de avanço da câmera.
 * `moveZ` positivo é a parte de cima do stick; `moveX` positivo é a direita.
 * O helper é exclusivo da câmera Pro de treino: a transmissão conserva seu
 * referencial fixo através de `worldMovementFromStick`.
 */
export function cameraRelativeMovementFromStick(moveX = 0, moveZ = 0, forwardX = 1, forwardZ = 0) {
  const inputX = Number.isFinite(Number(moveX)) ? Number(moveX) : 0;
  const inputZ = Number.isFinite(Number(moveZ)) ? Number(moveZ) : 0;
  let fx = Number.isFinite(Number(forwardX)) ? Number(forwardX) : 0;
  let fz = Number.isFinite(Number(forwardZ)) ? Number(forwardZ) : 0;
  const length = Math.hypot(fx, fz);
  if (length < 1e-6) {
    fx = 1;
    fz = 0;
  } else {
    fx /= length;
    fz /= length;
  }
  return {
    x: -fz * inputX + fx * inputZ,
    z: fx * inputX + fz * inputZ
  };
}

/**
 * Área-alvo da câmera Pro quando o atleta chega pela ponta: enquadrar a área
 * central (em vez de girar para seguir a bola) ao avançar pelo corredor largo.
 */
export function proCameraAreaTarget(playerX, playerZ, attack = 1, halfLength = PITCH.halfLength, halfWidth = PITCH.halfWidth) {
  const x = Number(playerX);
  const z = Number(playerZ);
  const length = Number(halfLength);
  const width = Number(halfWidth);
  if (![x, z, length, width].every(Number.isFinite) || length <= 0 || width <= 0) return null;
  const sign = attack < 0 ? -1 : 1;
  const remaining = length - sign * x;
  const wideLane = Math.abs(z) >= width * 0.42;
  if (!wideLane || remaining > 25) return null;
  return { x: sign * (length - 10), z: 0 };
}

/**
 * Câmera lateral inspirada na referência oficial de Football League 2027.
 * A captura do press kit mostra uma lente alta, a lateral próxima fora do
 * quadro, a faixa da arquibancada no topo e um pequeno atraso horizontal em
 * relação ao portador. A lente acompanha X, recua levemente em Z quando a bola
 * se aproxima e fecha apenas alguns pontos no corredor oposto.
 *
 * O material oficial não publica altura, distância ou FOV. Os presets abaixo
 * são uma reconstrução geométrica das proporções da imagem 2560×1440, não
 * valores atribuídos ao jogo original.
 */
// Football League 2027: reconstruído a partir do screenshot oficial 2560×1440
// publicado no press kit em 26/10/2026. A imagem mostra a lateral próxima fora
// do quadro, quase toda a largura útil do gramado, área e arco simultaneamente,
// e uma incidência mais alta que a antiga Tele do FIFA. Não há números oficiais:
// estes valores reproduzem as proporções visíveis da referência no nosso campo.
const CAMERA_PRESETS = {
  standard: {
    height: 19, z: 45, zMin: 41, zMax: 50, targetAhead: 19, fov: 49,
    panFactor: 0.92, zFollow: 0.2, aimLift: 0.07, aimBase: 0.15, topZoom: 0.035
  },
  career: {
    height: 20, z: 48, zMin: 43, zMax: 53, targetAhead: 20, fov: 49,
    panFactor: 0.92, zFollow: 0.19, aimLift: 0.07, aimBase: 0.1, topZoom: 0.03
  }
};

let cameraPreset = CAMERA_PRESETS.standard;

/** Kick Off = `standard`; carreira = `career` (lente mais perto). */
export function setBroadcastCameraLayout(kind = 'standard') {
  cameraPreset = kind === 'career' ? CAMERA_PRESETS.career : CAMERA_PRESETS.standard;
  BROADCAST_CAMERA_LIMITS.maxZ = cameraPreset.zMax;
  return cameraPreset;
}

/** Teto do zoom do menu de pausa: a lente nunca entra na arquibancada. */
export const BROADCAST_CAMERA_LIMITS = {
  minHeight: 8,
  maxHeight: 24,
  minZ: 36,
  maxZ: CAMERA_PRESETS.standard.zMax
};

/**
 * Enquadramento de transmissão lateral que acompanha a bola.
 *
 * A câmera fica na lateral, no eixo do meio-campo, e panorâmica em X junto com
 * a jogada. `side` escolhe a lateral (o jogo usa sempre a mesma, para o
 * analógico não inverter); `velocity` dá a antecipação do movimento.
 */
export function broadcastCameraPose(position, side = BROADCAST_CAMERA_SIDE, velocity = null, layout) {
  const preset = layout === 'career' ? CAMERA_PRESETS.career
    : layout === 'standard' ? CAMERA_PRESETS.standard
    : cameraPreset;
  const fixedSide = side < 0 ? -1 : 1;
  const ballX = clamp((Number(position?.x) || 0) + clamp((Number(velocity?.x) || 0) * 0.35, -6, 6),
    -PITCH.halfLength - 4, PITCH.halfLength + 4);
  const ballZ = Number(position?.z) || 0;
  const panX = clamp(ballX * preset.panFactor, -PITCH.halfLength, PITCH.halfLength);
  const lensZ = clamp(preset.z + ballZ * preset.zFollow, preset.zMin, preset.zMax);
  const aimZ = lensZ - preset.targetAhead;
  const aimY = clamp((aimZ - ballZ) * preset.aimLift + preset.aimBase, -3, 14);
  const far = clamp(-ballZ / PITCH.halfWidth, 0, 1);
  return {
    position: { x: panX, y: preset.height, z: fixedSide * lensZ },
    target: { x: panX, y: aimY, z: fixedSide * aimZ },
    fov: preset.fov * (1 - far * preset.topZoom)
  };
}

/** Posição baixa e próxima da bandeirinha, com o cobrador à frente da lente. */
export function cornerCameraPose(taker, attackSign, target) {
  const sign = attackSign < 0 ? -1 : 1;
  const cornerSide = Math.sign(taker?.z || 1);
  const x = Number(taker?.x) || sign * PITCH.halfLength;
  const z = Number(taker?.z) || cornerSide * PITCH.halfWidth;
  return {
    position: {
      x: clamp(x - sign * 4.1, -PITCH.halfLength + 0.7, PITCH.halfLength + 0.7),
      y: 5.1,
      // A câmera fica logo além da lateral, antes da parede da arquibancada.
      z: cornerSide * (PITCH.halfWidth + 1.45)
    },
    target: {
      x: Number(target?.x) || sign * (PITCH.halfLength - 8.5),
      y: 1.15,
      z: Number(target?.z) || 0
    },
    fov: 52
  };
}
