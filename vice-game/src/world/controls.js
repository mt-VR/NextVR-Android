// Controles Mobile & Desktop de GTA VI Mobile (Vice Leonida):
// - Analógico virtual à esquerda + arraste livre na tela para girar câmera 360°
// - Modo A Pé: CORRER, ATIRAR/SOCAR, PULAR, ENTRAR NO VEÍCULO
// - Modo Direção: Volante (analógico ou setas), ACELERADOR, FREIO/RÉ, FREIO DE MÃO (DRIFT), BUZINA/SIRENE, SAIR
// - Teclado completo no PC: WASD / Setas, Espaço (freio de mão / pular), Shift (correr), F ou E (entrar/sair),
//   Clique esquerdo ou J (atirar), R (trocar rádio), Q (trocar arma), C (trocar protagonista), P/Esc (pausar).

import { el } from '../ui/dom.js';

export function createTouchAndKeyControls({
  host,
  onAction,
  sensitivity = 1.0
}) {
  const state = {
    moveX: 0,         // -1 (esquerda) .. +1 (direita)
    moveY: 0,         // -1 (trás) .. +1 (frente)
    throttle: 0,      // 0..1 pedal acelerador dedicado mobile
    brake: 0,         // 0..1 pedal freio/ré dedicado mobile
    handbrake: false,
    sprint: false,
    firing: false,
    cameraYawDelta: 0,
    cameraPitchDelta: 0,
    drivingMode: false
  };

  const keys = new Set();

  // ---------------- Analógico Esquerdo ----------------
  const stickZone = el('div', { class: 'vc-stick-zone', 'aria-label': 'Analógico de movimento e direção' });
  const stickBase = el('div', { class: 'vc-stick-base' });
  const stickKnob = el('div', { class: 'vc-stick-knob' });
  stickBase.appendChild(stickKnob);
  stickZone.appendChild(stickBase);

  let stickPointerId = null;
  let stickOrigin = { x: 0, y: 0 };
  const STICK_MAX = 48;

  stickZone.addEventListener('pointerdown', e => {
    e.preventDefault();
    e.stopPropagation();
    if (stickPointerId !== null) return;
    stickPointerId = e.pointerId;
    stickZone.setPointerCapture?.(e.pointerId);
    const rect = stickBase.getBoundingClientRect();
    stickOrigin = { x: rect.left + rect.width * 0.5, y: rect.top + rect.height * 0.5 };
    updateStick(e.clientX, e.clientY);
  });

  function updateStick(cx, cy) {
    const dx = cx - stickOrigin.x;
    const dy = cy - stickOrigin.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(STICK_MAX, dist);
    const angle = Math.atan2(dy, dx);
    const kx = Math.cos(angle) * clamped;
    const ky = Math.sin(angle) * clamped;
    stickKnob.style.transform = `translate(${kx.toFixed(1)}px, ${ky.toFixed(1)}px)`;

    const nx = kx / STICK_MAX;
    const ny = -ky / STICK_MAX; // cima na tela = +1 frente
    state.moveX = Math.abs(nx) < 0.12 ? 0 : nx;
    state.moveY = Math.abs(ny) < 0.12 ? 0 : ny;
  }

  function releaseStick(e) {
    if (e.pointerId !== stickPointerId) return;
    stickPointerId = null;
    stickKnob.style.transform = 'translate(0px, 0px)';
    state.moveX = 0;
    state.moveY = 0;
  }

  stickZone.addEventListener('pointermove', e => {
    if (e.pointerId === stickPointerId) updateStick(e.clientX, e.clientY);
  });
  stickZone.addEventListener('pointerup', releaseStick);
  stickZone.addEventListener('pointercancel', releaseStick);

  // ---------------- Zona de Câmera Touch (meio/direita da tela) ----------------
  const lookZone = el('div', { class: 'vc-look-zone' });
  let lookPointerId = null;
  let lastLookX = 0;
  let lastLookY = 0;

  lookZone.addEventListener('pointerdown', e => {
    if (lookPointerId !== null) return;
    lookPointerId = e.pointerId;
    lookZone.setPointerCapture?.(e.pointerId);
    lastLookX = e.clientX;
    lastLookY = e.clientY;
  });

  lookZone.addEventListener('pointermove', e => {
    if (e.pointerId !== lookPointerId) return;
    const dx = e.clientX - lastLookX;
    const dy = e.clientY - lastLookY;
    lastLookX = e.clientX;
    lastLookY = e.clientY;
    state.cameraYawDelta -= dx * 0.0055 * sensitivity;
    state.cameraPitchDelta = Math.max(-0.35, Math.min(0.45, state.cameraPitchDelta + dy * 0.0038 * sensitivity));
  });

  const endLook = e => {
    if (e.pointerId === lookPointerId) lookPointerId = null;
  };
  lookZone.addEventListener('pointerup', endLook);
  lookZone.addEventListener('pointercancel', endLook);

  // ---------------- Botões de Ação Mobile ----------------
  function holdBtn(cls, label, sub, onHoldChange, onTap) {
    const btn = el('button', {
      type: 'button',
      class: `vc-btn ${cls}`,
      'aria-label': label
    },
      el('span', { class: 'vc-btn__main', text: label }),
      sub ? el('small', { class: 'vc-btn__sub', text: sub }) : null
    );
    let activePid = null;
    btn.addEventListener('pointerdown', e => {
      e.preventDefault();
      e.stopPropagation();
      activePid = e.pointerId;
      btn.setPointerCapture?.(e.pointerId);
      btn.classList.add('is-pressed');
      onHoldChange?.(true);
      onTap?.();
    });
    const up = e => {
      if (activePid !== null && e.pointerId !== activePid) return;
      activePid = null;
      btn.classList.remove('is-pressed');
      onHoldChange?.(false);
    };
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointercancel', up);
    // Suporte a clique sintético (acessibilidade / testes automatizados)
    btn.addEventListener('click', e => {
      if (e.detail === 0) onTap?.();
    });
    return btn;
  }

  // Conjunto A Pé
  const btnShoot = holdBtn('vc-btn--shoot', 'ATIRAR', 'COMBATE', v => { state.firing = v; }, () => onAction?.('fire-once'));
  const btnSprint = holdBtn('vc-btn--sprint', 'CORRER', 'SPRINT', v => { state.sprint = v; });
  const btnJump = holdBtn('vc-btn--jump', 'PULAR', 'ESQUIVA', null, () => onAction?.('jump'));
  const btnEnterCar = holdBtn('vc-btn--car', 'ENTRAR', 'VEÍCULO', null, () => onAction?.('toggle-vehicle'));

  const footPad = el('div', { class: 'vc-pad vc-pad--foot' },
    btnEnterCar,
    btnJump,
    btnSprint,
    btnShoot
  );

  // Conjunto Direção (Pedais + Drift + Sair + Buzina)
  const btnGas = holdBtn('vc-btn--gas', 'ACELERAR', 'GÁS', v => { state.throttle = v ? 1 : 0; });
  const btnBrake = holdBtn('vc-btn--brake', 'FREIO / RÉ', 'TRAVAR', v => { state.brake = v ? 1 : 0; });
  const btnDrift = holdBtn('vc-btn--drift', 'DRIFT', 'FREIO MÃO', v => { state.handbrake = v; });
  const btnHorn = holdBtn('vc-btn--horn', 'BUZINA', 'SIRENE', null, () => onAction?.('horn'));
  const btnExitCar = holdBtn('vc-btn--exit', 'SAIR', 'A PÉ', null, () => onAction?.('toggle-vehicle'));

  const drivePad = el('div', { class: 'vc-pad vc-pad--drive', hidden: 'hidden' },
    btnExitCar,
    btnHorn,
    btnDrift,
    btnBrake,
    btnGas
  );

  const root = el('div', { class: 'vc-controls' }, lookZone, stickZone, footPad, drivePad);
  host.appendChild(root);

  function setDrivingMode(driving) {
    state.drivingMode = Boolean(driving);
    if (state.drivingMode) {
      footPad.setAttribute('hidden', 'hidden');
      drivePad.removeAttribute('hidden');
      state.firing = false;
      state.sprint = false;
    } else {
      drivePad.setAttribute('hidden', 'hidden');
      footPad.removeAttribute('hidden');
      state.throttle = 0;
      state.brake = 0;
      state.handbrake = false;
    }
  }

  // ---------------- Teclado (Desktop / Testes) ----------------
  function onKeyDown(e) {
    if (e.target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
    const code = e.code;
    keys.add(code);
    if (code === 'KeyF' || code === 'KeyE' || code === 'Enter') onAction?.('toggle-vehicle');
    else if (code === 'KeyR') onAction?.('cycle-radio');
    else if (code === 'KeyQ' || code === 'Tab') {
      e.preventDefault();
      onAction?.('cycle-weapon');
    } else if (code === 'KeyC') onAction?.('switch-character');
    else if (code === 'KeyH') onAction?.('horn');
    else if (code === 'KeyG') onAction?.('open-garage');
    else if (code === 'KeyM') onAction?.('open-map');
    else if (code === 'Escape' || code === 'KeyP') onAction?.('pause');
    else if (code === 'Space' && !state.drivingMode) onAction?.('jump');
    else if (code === 'KeyJ') onAction?.('fire-once');
  }

  function onKeyUp(e) {
    keys.delete(e.code);
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  function sampleInput() {
    let kx = 0;
    let ky = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) kx -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) kx += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) ky += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) ky -= 1;

    const moveX = stickPointerId !== null ? state.moveX : kx;
    const moveY = stickPointerId !== null ? state.moveY : ky;

    const throttle = state.throttle || (state.drivingMode && ky > 0 ? ky : 0);
    const brake = state.brake || (state.drivingMode && ky < 0 ? -ky : 0);
    const handbrake = state.handbrake || (state.drivingMode && keys.has('Space'));
    const sprint = state.sprint || keys.has('ShiftLeft') || keys.has('ShiftRight');
    const firing = state.firing || keys.has('KeyJ');

    const yawDelta = state.cameraYawDelta;
    state.cameraYawDelta = 0;

    return {
      moveX,
      moveY,
      throttle,
      brake,
      handbrake,
      sprint,
      firing,
      yawDelta,
      pitchOffset: state.cameraPitchDelta
    };
  }

  function setCarButtonPrompt(label) {
    const main = btnEnterCar.querySelector('.vc-btn__main');
    if (main) main.textContent = label;
  }

  function dispose() {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    root.remove();
  }

  return {
    state,
    sampleInput,
    setDrivingMode,
    setCarButtonPrompt,
    dispose
  };
}
