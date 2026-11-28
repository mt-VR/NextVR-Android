// Controles da partida: analógico virtual fixo no canto inferior esquerdo e
// botões de ação à direita, como no FC Mobile e no eFootball (os prints de
// referência). Funciona com toque (o caso do Android) e também com o teclado,
// para jogar no navegador do computador.
//
// O analógico NÃO é flutuante: a base fica sempre no mesmo lugar (canto
// inferior esquerdo, como nos prints) e o vetor é medido a partir do centro
// dele.

import { el } from '../ui/dom.js';
import { createGamepad } from '../ui/gamepad.js';

const STICK_BASE_FALLBACK = 128; // reserva se o CSS ainda não calculou o diâmetro
const STICK_RADIUS_RATIO = 0.56; // curso medido: knob deslocado ~36 px numa base de ~64 px
const DEAD_ZONE = 0.16;

/** Maps a horizontal swipe on a pass/through button to a restrained sidespin. */
export function lateralPassCurve(startX, endX) {
  const from = Number(startX), to = Number(endX);
  if (![from, to].every(Number.isFinite)) return 0;
  const dx = to - from;
  const amount = Math.abs(dx);
  if (amount < 28) return 0;
  return Math.sign(dx) * Math.min(0.4, ((amount - 28) / 105) * 0.4);
}

const BUTTONS = [
  { id: 'pass', label: 'PASS', className: 'ctrl-btn--pass' },
  { id: 'shoot', label: 'SHOOT', className: 'ctrl-btn--shoot' },
  { id: 'lob', label: 'THROUGH', className: 'ctrl-btn--lob' },
  { id: 'tackle', label: 'SLIDE', className: 'ctrl-btn--tackle' },
  { id: 'switch', label: 'SWITCH', className: 'ctrl-btn--switch' },
  { id: 'sprint', label: 'SPRINT', className: 'ctrl-btn--sprint' }
];

export function createControls({ onCommand, onMove, onSprint, onCharge=()=>{}, root, playerCareer=false, padGamepad=null }) {
  const stick = el('div', { class: 'controls__stick' },
    el('span', { class: 'controls__stick-base' }),
    el('span', { class: 'controls__stick-knob' })
  );
  const zone = el('div', { class: 'controls__stick-zone' });

  // ------------------------------------------------- chute carregado --
  // Toque rápido: chute normal. Segura: carrega a força. Arrasta para baixo
  // durante o toque: chute colocado no ângulo (como no FC Mobile).
  const SHOOT_FULL_MS = 1050;
  const SHOOT_MIN_STRENGTH = 0.3;
  let shootCharge = null;
  let shootPointerId = null;
  let cancelActiveShot = () => {};
  const cancelActiveActions = [];
  const holdActions = new Map();
  let movementVector = { x: 0, z: 0 };
  let enabled = true;
  // ------------------------------------------------------------ gamepad --
  // Com um controle conectado, os botões virtuais somem (console mode) e o
  // analógico/botões do controle alimentam o mesmo caminho do toque.
  const pad = padGamepad;
  let padMode = false;
  let padFamily = 'generic';
  let currentCharging = false;

  function chargeRing(button, strength, charging, kind = 'normal') {
    button.style.setProperty('--charge', String(charging ? 0.25 + strength * 0.75 : 0));
    button.classList.toggle('is-charging', Boolean(charging));
    button.classList.toggle('is-lob', Boolean(charging && kind === 'lob'));
    for (const shotKind of ['placed', 'curved', 'power']) {
      button.classList.toggle(`is-${shotKind}`, Boolean(charging && kind === shotKind));
    }
    if (charging) button.dataset.shotType = kind || 'normal';
    else delete button.dataset.shotType;
  }

  function shootUi(button, strength, kind, charging) {
    onCharge(charging?Math.max(.15,strength):0);
    chargeRing(button, strength, charging, kind);
  }

  function shotGesture(shot, event) {
    const dx = event.clientX - shot.startX;
    const dy = event.clientY - shot.startY;
    const distance = Math.hypot(dx, dy);
    if (distance < 28) return 'normal';

    if (dy < -30) return 'curved';
    if (dy > 30) return 'placed';
    return 'normal';
  }

  function shotCurve(shot, event) {
    if (shot.kind !== 'curved') return 0;
    const dx = event.clientX - shot.startX;
    const swipeStrength = Math.min(1, Math.abs(dx) / 105);
    const stickStrength = Math.min(1, Math.hypot(movementVector.x, movementVector.z));
    const direction = Math.sign(dx)
      || Math.sign(movementVector.x)
      || -Math.sign(movementVector.z)
      || 1;
    // Quanto mais amplo o gesto lateral, maior o sidespin; o analógico serve
    // como direção/intensidade alternativa quando o swipe é quase vertical.
    return direction * (swipeStrength > 0.08
      ? Math.max(0.22, swipeStrength)
      : Math.max(0.3, stickStrength));
  }

  const buttons = BUTTONS.map(original => {
    const item=playerCareer&&original.id==='switch'?{...original,id:'request-pass',label:'CALL'}:original;
    const button = el('button', {
      class: `ctrl-btn ${item.className}`,
      type: 'button',
      dataset: { command: item.id },
      'aria-label': item.id === 'shoot'
        ? 'Chute: segure até completar a carga para superchute; para cima curvado, para baixo colocado'
        : item.id === 'tackle'
          ? 'Carrinho: toque para tentar desarmar o adversário próximo'
          : item.id === 'pass'
            ? 'Passe: segure para carregar; arraste para cima para levantar ou para o lado para dar curva leve'
            : item.id === 'lob'
              ? 'Enfiada: segure para carregar; arraste para o lado para dar curva leve'
              : item.id === 'sprint' ? 'Correr: segure; arraste para cima para chapéu ou para baixo para pedalada' : item.label
    },
      item.id === 'sprint'
        ? el('span', { class: 'ctrl-btn__stack' },
            el('b', { text: 'SPRINT' }),
            el('i', { text: '&' }),
            el('b', { text: 'SKILL' }))
        : el('span', { text: item.label })
    );

    if (item.id === 'shoot') {
      button.addEventListener('pointerdown', event => {
        event.preventDefault();
        event.stopPropagation();
        if (!enabled || shootPointerId !== null) return;
        shootPointerId = event.pointerId;
        button.setPointerCapture?.(event.pointerId);
        shootCharge = {
          startX: event.clientX,
          startY: event.clientY,
          startedAt: performance.now(),
          strength: 0,
          kind: 'normal'
        };
        shootUi(button, 0, 'normal', true);
      });
      button.addEventListener('pointermove', event => {
        if (!shootCharge || event.pointerId !== shootPointerId) return;
        const elapsed = performance.now() - shootCharge.startedAt;
        shootCharge.strength = Math.max(0, Math.min(1, (elapsed - 130) / (SHOOT_FULL_MS - 130)));
        shootCharge.kind = shotGesture(shootCharge, event);
        shootUi(button, shootCharge.strength, shootCharge.kind, true);
      });
      const shootRelease = event => {
        if (!shootCharge || event.pointerId !== shootPointerId) return;
        const shot = shootCharge;
        shot.strength=Math.max(0,Math.min(1,(performance.now()-shot.startedAt-130)/(SHOOT_FULL_MS-130)));
        if (event?.clientX !== undefined) shot.kind = shotGesture(shot, event);
        if(shot.strength>=1)shot.kind='power';
        const payload = {
          strength: Math.max(SHOOT_MIN_STRENGTH, shot.strength),
          placed: shot.kind === 'placed',
          kind: shot.kind,
          curve: shotCurve(shot, event)
        };
        shootCharge = null;
        shootPointerId = null;
        shootUi(button, 0, 'normal', false);
        if (enabled) onCommand('shoot', payload);
      };
      const shootCancel = event => {
        if (event && shootPointerId !== null && event.pointerId !== shootPointerId) return;
        const activePointer = shootPointerId;
        shootCharge = null;
        shootPointerId = null;
        if (!event && activePointer !== null && button.hasPointerCapture?.(activePointer)) {
          button.releasePointerCapture?.(activePointer);
        }
        shootUi(button, 0, 'normal', false);
      };
      cancelActiveShot = shootCancel;
      button.addEventListener('pointerup', shootRelease);
      button.addEventListener('pointercancel', shootCancel);
      button.addEventListener('lostpointercapture',shootCancel);
      return button;
    }

    if (item.id === 'pass' || item.id === 'lob') {
      const minStrength = item.id === 'pass' ? 0.12 : 0.22;
      const ui = (strength, kind, charging) => chargeRing(button, strength, charging, kind);
      const kindFrom = (event, charge) => {
        if (item.id !== 'pass' || !charge || event?.clientY === undefined) return 'normal';
        return event.clientY - charge.startY < -30 ? 'lob' : 'normal';
      };
      const curveFrom = (event, charge) => {
        if (!['pass', 'lob'].includes(item.id) || !charge) return 0;
        return lateralPassCurve(charge.startX, event?.clientX);
      };
      button.addEventListener('pointerdown', event => {
        event.preventDefault();
        event.stopPropagation();
        if (!enabled || holdActions.has(item.id)) return;
        button.setPointerCapture?.(event.pointerId);
        const charge = { startX: event.clientX, startY: event.clientY, startedAt: performance.now(), strength: 0, kind: 'normal', pointerId: event.pointerId, button };
        holdActions.set(item.id, charge);
        ui(0, 'normal', true);
      });
      button.addEventListener('pointermove', event => {
        const charge = holdActions.get(item.id);
        if (!charge || event.pointerId !== charge.pointerId) return;
        charge.strength = Math.max(0, Math.min(1, (performance.now() - charge.startedAt - 130) / (SHOOT_FULL_MS - 130)));
        charge.kind = kindFrom(event, charge);
        ui(charge.strength, charge.kind, true);
      });
      const release = event => {
        const charge = holdActions.get(item.id);
        if (!charge || (event?.pointerId !== undefined && event.pointerId !== charge.pointerId)) return;
        charge.strength = Math.max(0, Math.min(1, (performance.now() - charge.startedAt - 130) / (SHOOT_FULL_MS - 130)));
        charge.kind = kindFrom(event, charge);
        const payload = {
          strength: Math.max(minStrength, charge.strength),
          lob: item.id === 'pass' && charge.kind === 'lob',
          kind: charge.kind,
          curve: curveFrom(event, charge)
        };
        holdActions.delete(item.id);
        ui(0, 'normal', false);
        if (enabled) onCommand(item.id, payload);
      };
      const cancel = event => {
        const charge = holdActions.get(item.id);
        if (!charge) return;
        if (event && event.pointerId !== charge.pointerId) return;
        holdActions.delete(item.id);
        if (!event && button.hasPointerCapture?.(charge.pointerId)) {
          button.releasePointerCapture?.(charge.pointerId);
        }
        ui(0, 'normal', false);
      };
      cancelActiveActions.push(cancel);
      button.addEventListener('pointerup', release);
      button.addEventListener('pointercancel', cancel);
      button.addEventListener('lostpointercapture', cancel);
      return button;
    }

    let actionPointerId = null;
    let sprintGesture=null;
    const cancelAction = () => {
      const activePointer = actionPointerId;
      actionPointerId = null;sprintGesture=null;
      if (activePointer !== null && button.hasPointerCapture?.(activePointer)) {
        button.releasePointerCapture?.(activePointer);
      }
      if (item.id === 'sprint') {
        button.classList.remove('is-active');
        if (activePointer !== null) onSprint(false);
      }
    };
    cancelActiveActions.push(cancelAction);
    button.addEventListener('pointerdown', event => {
      event.preventDefault();
      event.stopPropagation();
      if (!enabled || actionPointerId !== null) return;
      actionPointerId = event.pointerId;
      button.setPointerCapture?.(event.pointerId);
      if (item.id === 'sprint') {
        sprintGesture={x:event.clientX,y:event.clientY,action:null};
        onSprint(true);
        button.classList.add('is-active');
      } else {
        onCommand(item.id);
      }
    });
    button.addEventListener('pointermove',event=>{
      if(item.id!=='sprint'||actionPointerId!==event.pointerId||!sprintGesture)return;
      const scale=button.getBoundingClientRect().height/(button.offsetHeight||1);
      const dy=(event.clientY-sprintGesture.y)/Math.max(.2,scale),dx=(event.clientX-sprintGesture.x)/Math.max(.2,scale);
      sprintGesture.action=Math.abs(dy)>=28&&Math.abs(dy)>Math.abs(dx)?(dy<0?'rainbow':'dribble')
        :Math.abs(dx)>=28&&Math.abs(dx)>Math.abs(dy)?(dx<0?'elastico':'roulette'):null;
      // Prévia do gesto não solta CORRER: só pointerup/cancel encerra o sprint.
      // Caso contrário, um desvio do dedo desligava a corrida até outro toque.
    });
    const release = event => {
      if (actionPointerId === null || (event?.pointerId !== undefined && event.pointerId !== actionPointerId)) return;
      actionPointerId = null;
      const skill=sprintGesture?.action;sprintGesture=null;
      if (item.id === 'sprint') {
        onSprint(false);
        button.classList.remove('is-active');
        if(enabled&&event.type==='pointerup'&&skill)onCommand(skill);
      }
    };
    button.addEventListener('pointerup', release);
    button.addEventListener('pointercancel', release);
    button.addEventListener('lostpointercapture',cancelAction);
    return button;
  });

  const container = el('div', { class: 'controls' },
    zone,
    stick,
    el('div', { class: 'controls__buttons' }, buttons)
  );
  stick.classList.add('is-visible');
  root.appendChild(container);

  const feedback=el('span',{class:'controls__pass-feedback',role:'status'});container.append(feedback);
  let feedbackTimer=0;
  const knob = stick.querySelector('.controls__stick-knob');
  let pointerId = null;

  function stickCenter() {
    const box = stick.getBoundingClientRect();
    const baseSize = Number.parseFloat(getComputedStyle(stick).width) || STICK_BASE_FALLBACK;
    return {
      x: box.left + box.width / 2,
      y: box.top + box.height / 2,
      scale: box.width / baseSize,
      radius: baseSize * STICK_RADIUS_RATIO
    };
  }

  function resetStick(releaseCapture = false) {
    const activePointer = pointerId;
    pointerId = null;
    if (releaseCapture && activePointer !== null && zone.hasPointerCapture?.(activePointer)) {
      zone.releasePointerCapture?.(activePointer);
    }
    knob.style.transform = 'translate(-50%, -50%)';
    movementVector = { x: 0, z: 0 };
    onMove(0, 0);
  }

  function vectorFrom(event) {
    const center = stickCenter();
    let dx = (event.clientX - center.x) / center.scale;
    let dy = (event.clientY - center.y) / center.scale;
    const distance = Math.hypot(dx, dy);
    if (distance > center.radius) {
      dx = (dx / distance) * center.radius;
      dy = (dy / distance) * center.radius;
    }
    return { dx, dy, radius: center.radius };
  }

  function applyVector(dx, dy, radius) {
    knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    const nx = dx / radius;
    const ny = dy / radius;
    const magnitude = Math.hypot(nx, ny);
    if (magnitude < DEAD_ZONE) {
      movementVector = { x: 0, z: 0 };
      onMove(0, 0);
      return;
    }
    // "Para cima" no analógico é avançar (moveZ positivo).
    movementVector = { x: nx, z: -ny };
    onMove(nx, -ny);
  }

  zone.addEventListener('pointerdown', event => {
    if (!enabled || pointerId !== null) return;
    pointerId = event.pointerId;
    zone.setPointerCapture(event.pointerId);
    const { dx, dy, radius } = vectorFrom(event);
    applyVector(dx, dy, radius);
    event.preventDefault();
  });

  zone.addEventListener('pointermove', event => {
    if (event.pointerId !== pointerId) return;
    const { dx, dy, radius } = vectorFrom(event);
    applyVector(dx, dy, radius);
  });

  zone.addEventListener('pointerup', event => {
    if (event.pointerId !== pointerId) return;
    resetStick();
  });
  zone.addEventListener('pointercancel', event => {
    if (event.pointerId === pointerId) resetStick();
  });

  // ------------------------------------------------------------- teclado --

  const keys = new Set();
  const KEY_COMMANDS = {
    KeyF: 'tackle',
    Tab: 'switch',
    KeyQ: 'switch'
  };
  let shootKeyStartedAt = null;
  const keyHolds = { pass: null, lob: null };
  const KEY_HOLDS = { KeyJ: 'pass', Space: 'pass', KeyE: 'lob' };

  function onKeyDown(event) {
    if (!enabled || event.repeat) return;
    keys.add(event.code);
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') onSprint(true);
    if (event.code === 'KeyK' || event.code === 'KeyL') {
      if (shootKeyStartedAt === null) {
        shootKeyStartedAt = performance.now();
        onCharge(0.15);
      }
      event.preventDefault();
      return;
    }
    const hold = KEY_HOLDS[event.code];
    if (hold) {
      if (!keyHolds[hold]) keyHolds[hold] = performance.now();
      event.preventDefault();
      return;
    }
    const command = KEY_COMMANDS[event.code];
    if (command) {
      if(command==='super')onCommand('shoot',{kind:'power',strength:1});
      else onCommand(command);
      event.preventDefault();
    }
  }

  function onKeyUp(event) {
    keys.delete(event.code);
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') onSprint(false);
    if (event.code === 'KeyK' || event.code === 'KeyL') {
      if (shootKeyStartedAt !== null) {
        const elapsed = performance.now() - shootKeyStartedAt;
        const strength = Math.max(SHOOT_MIN_STRENGTH, Math.min(1, (elapsed - 130) / (SHOOT_FULL_MS - 130)));
        shootKeyStartedAt = null;
        onCharge(0);
        if (enabled) onCommand('shoot', { strength, placed: false, kind:strength>=1?'power':'normal' });
      }
    }
    const hold = KEY_HOLDS[event.code];
    if (hold && keyHolds[hold] !== null) {
      const other = hold === 'pass'
        ? (event.code === 'KeyJ' ? keys.has('Space') : keys.has('KeyJ'))
        : false;
      if (other) return;
      const elapsed = performance.now() - keyHolds[hold];
      const minStrength = hold === 'pass' ? 0.12 : 0.22;
      const strength = Math.max(minStrength, Math.min(1, (elapsed - 130) / (SHOOT_FULL_MS - 130)));
      keyHolds[hold] = null;
      if (enabled) onCommand(hold, { strength, lob: false, kind: 'normal' });
    }
  }

  function readKeyboard() {
    if (shootKeyStartedAt !== null && enabled) {
      const elapsed = performance.now() - shootKeyStartedAt;
      onCharge(Math.max(0.15, Math.min(1, (elapsed - 130) / (SHOOT_FULL_MS - 130))));
    }
    // Toque tem prioridade: o timer do teclado não pode zerar o analógico.
    if (pointerId !== null) return;
    if (!enabled) {
      movementVector = { x: 0, z: 0 };
      onMove(0, 0);
      return;
    }
    let x = 0;
    let z = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) z += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) z -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
    movementVector = { x, z };
    onMove(x, z);
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  // Leitura do controle, no mesmo timer do teclado (40 ms basta para o
  // analógico; os botões têm borda e não repetem).
  function readPad(){
    if(!pad||pad.menuMode)return;
    // Sempre com navegação de jogo (menuMode é controlado pelo main.js).
    const result=pad.poll(0.04,{enabled:true});
    if(!result.connected){
      if(padMode)setPadMode(false);
      if(currentCharging){currentCharging=false;onCharge(0);}
      return;
    }
    if(!padMode)setPadMode(true,result.family);
    const magnitude=Math.hypot(result.move.x,result.move.z);
    // Com os controles desligados (pré-jogo/pausa) só o "cutucão" no
    // analógico passa, para tirar o jogador da apresentação.
    if(!enabled){
      if(currentCharging){currentCharging=false;onCharge(0);}
      if(magnitude>0.2)onMove(result.move.x,result.move.z);
      return;
    }
    if(magnitude>0.02||movementVector.x||movementVector.z||pointerId===null){
      movementVector={x:result.move.x,z:result.move.z};
      onMove(result.move.x,result.move.z);
    }
    onSprint(result.sprint);
    for(const command of result.commands){
      if(command&&typeof command==='object')onCommand(command.name,command.payload);
      else onCommand(command);
    }
    const charging=Math.max(0,Math.min(1,Number(result.charging)||0));
    if(charging>0||currentCharging){
      currentCharging=charging>0;
      onCharge(charging);
    }
  }

  const keyboardTimer = setInterval(()=>{
    readKeyboard();
    // Mesmo com os controles desligados durante o pré-jogo, o gamepad ainda
    // é lido: um toque no analógico é o que coloca o time em campo.
    readPad();
    if(shootCharge){
      shootCharge.strength=Math.max(0,Math.min(1,(performance.now()-shootCharge.startedAt-130)/(SHOOT_FULL_MS-130)));
      shootUi(buttons.find(b=>b.dataset.command==='shoot'),shootCharge.strength,shootCharge.strength>=1?'power':shootCharge.kind,true);
    }
    for (const [id, charge] of holdActions) {
      charge.strength = Math.max(0, Math.min(1, (performance.now() - charge.startedAt - 130) / (SHOOT_FULL_MS - 130)));
      chargeRing(charge.button, charge.strength, true, charge.kind);
    }
  },40);

  /** Liga/desliga o modo console: esconde os controles virtuais da tela. */
  function setPadMode(value, family=padFamily){
    padMode=Boolean(value);padFamily=family||'generic';
    container.classList.toggle('is-gamepad',padMode);
    container.dataset.gamepad=padMode?padFamily:'';
  }

  function setEnabled(value) {
    enabled = Boolean(value);
    container.classList.toggle('is-disabled', !enabled);
    if (!enabled) {
      resetStick(true);
      cancelActiveShot();
      for (const cancelAction of cancelActiveActions) cancelAction();
      keys.clear();
      shootKeyStartedAt = null;
      keyHolds.pass = keyHolds.lob = null;
      holdActions.clear();
      movementVector = { x: 0, z: 0 };
      onMove(0, 0);
      onSprint(false);
    }
  }

  return {
    node: container,
    passFeedback(message,accepted){feedback.textContent=message;feedback.classList.toggle('is-accepted',!!accepted);feedback.classList.add('is-visible');clearTimeout(feedbackTimer);feedbackTimer=setTimeout(()=>feedback.classList.remove('is-visible'),1800);},
    /** Liga ou desliga os controles (pausa, resultado...). */
    setEnabled,
    setPadMode,
    dispose() {
      setEnabled(false);
      clearInterval(keyboardTimer);
      clearTimeout(feedbackTimer);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      container.remove();
    }
  };
}
