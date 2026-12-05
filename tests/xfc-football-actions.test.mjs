import test from 'node:test';
import assert from 'node:assert/strict';
import {
  runningLegPose,
  penaltyTarget,
  choosePenaltyLane, rainbowProfile, rainbowPoint, aerialHeaderAllowed
} from '../xfc-game/src/match3d/football-actions.js';
import { PITCH } from '../xfc-game/src/match3d/constants.js';
import { launchOrSkip } from './support/chromium.mjs';
import { startXfcServer } from '../xfc-game/serve.mjs';
import { lateralPassCurve } from '../xfc-game/src/match3d/controls.js';
import { createGamepad } from '../xfc-game/src/ui/gamepad.js';

test('gamepad expõe carga de chute enquanto Y está pressionado e limpa ao soltar', () => {
  const previousNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 }));
  const pad = { connected: true, index: 0, id: 'Xbox Controller', axes: [0, 0], buttons };
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true, value: { getGamepads: () => [pad] }
  });
  try {
    const reader = createGamepad();
    buttons[3] = { pressed: true, value: 1 };
    const held = reader.poll();
    assert.ok(held.charging > 0, 'Y segurado alimenta o controle de cabeceio manual');
    buttons[3] = { pressed: false, value: 0 };
    const released = reader.poll();
    assert.ok(released.charging > 0, 'a última carga acompanha o comando de chute');
    assert.equal(released.commands[0]?.name, 'shoot');
    assert.equal(reader.poll().charging, 0, 'a carga volta a zero depois da soltura');
  } finally {
    if (previousNavigator) Object.defineProperty(globalThis, 'navigator', previousNavigator);
    else delete globalThis.navigator;
  }
});

test('passe e enfiada convertem arraste lateral em curva leve e limitada', () => {
  assert.equal(lateralPassCurve(100, 126), 0, 'gesto curto não aciona a curva');
  assert.ok(lateralPassCurve(100, 150) > 0, 'arrastar à direita curva para um lado');
  assert.ok(lateralPassCurve(100, 50) < 0, 'arrastar à esquerda inverte a curva');
  assert.equal(lateralPassCurve(100, 300), 0.4, 'a intensidade máxima continua moderada');
  assert.equal(lateralPassCurve(100, -300), -0.4, 'a curva contrária também fica limitada');
  assert.equal(lateralPassCurve(NaN, 30), 0, 'coordenada inválida não injeta sidespin');
});

test('IA disputa bolas aéreas; o jogador controlado exige chute segurado e uma tentativa por carga', () => {
  assert.equal(aerialHeaderAllowed({ isControlled: false }), true,
    'companheiros e adversários controlados pela IA podem cabecear');
  assert.equal(aerialHeaderAllowed({ isControlled: true }), false);
  assert.equal(aerialHeaderAllowed({ isControlled: true, shotCharge: 0.5 }), true);
  assert.equal(aerialHeaderAllowed({ isControlled: true, shotCharge: 0.5, alreadyTriggered: true }), false);
});

test('passadas: tornozelo segue trajetória limitada, joelho não lança pé para trás', () => {
  let last;
  for (let i = 0; i <= 240; i++) {
    const p = runningLegPose(i / 240);
    const y = -0.44 * Math.cos(p.hip) - 0.42 * Math.cos(p.hip + p.knee);
    const z = -0.44 * Math.sin(p.hip) - 0.42 * Math.sin(p.hip + p.knee);
    // Passada de corrida mais longa (contato acompanha o corpo): o pé vai de
    // -0,34 m atrás a +0,63 m à frente para a cadência ficar humana (~4,7
    // passos/s no sprint) sem voltar a patinar.
    assert.ok(z >= -.345 && z <= .635);
    assert.ok(Math.abs(z - p.z) < 0.005);
    assert.ok(p.knee >= 0 && p.knee < 1.85);
    assert.ok(y >= -.856 && y <= -.515);
    assert.ok(Math.abs(p.hip + p.knee + p.ankle) <= .221, 'rolagem do tornozelo limitada ao contato');
    if (last)
      assert.ok(Math.abs(p.hip - last.hip) < 0.06, 'sem salto entre ciclos');
    last = p;
  }
});

test('pênalti: mira contínua e invertida no outro gol; escolhas independentes esquerda/meio/direita', () => {
  assert.deepEqual(
    [0, 0.49, 0.999].map((n) => choosePenaltyLane(() => n)),
    [-1, 0, 1]
  );
  for (const sign of [-1, 1])
    for (const x of [-1, 0, 1]) {
      const target = penaltyTarget(x, 1, sign);
      assert.equal(target.z, x * sign * 3.12);
      assert.equal(target.x, sign * PITCH.halfLength);
      assert.equal(target.height, 1.85);
    }
});

test(
  'partida: chapéu, pedalada, superchute, luvas, novo placar e preparação real das reposições',
  { timeout: 120000 },
  async (t) => {
    const { server, url } = await startXfcServer({ port: 0 });
    const browser = await launchOrSkip(t);
    if (!browser) {
      server.close();
      return;
    }
    try {
      const page = await browser.newPage({
        viewport: { width: 1280, height: 720 }
      });
      await page.goto(url);
      await page.keyboard.press('Enter');
      await page.click('.launch__enter');
      await page.click('[data-menu-item="quick"]');
      await page.evaluate(async()=>{(await import('/src/main.js')).go('quick',{home:'fc-barcelona',away:'real-madrid'});});
      await page.click('.quick__actions .continue-btn');
      await page.click('.stadiums__card:first-child');
      await page.click('.stadiums__select');
      await page.click('.match-config__confirm');
      await page.waitForSelector('.showcase__enter', { timeout: 90000 });
      await page.click('.showcase__enter');
      await page.waitForSelector('.hud.is-visible');
      const pitchHalfLength = await page.evaluate(async () => {
        const { PITCH } = await import('/src/match3d/constants.js');
        return PITCH.halfLength;
      });
      const result = await page.evaluate((halfLength) => {
        const PITCH = { halfLength };
        const m = window.__xfcMatch;
        m.stop();
        const all = [...m.teams.home.players, ...m.teams.away.players],
          p = m.teams.home.players.find((p) => !p.isKeeper),
          gk = m.teams.home.players.find((p) => p.isKeeper);
        const getBall = () => {
          m.phase.name = 'play';
          m.phase.restart = null;
          p.active = true;
          p.x = p.z = 0;
          p.root.position.set(0, 0, 0);
          p.facing.set(1, 0, 0);
          p.facingAngle = Math.PI / 2;
          p.root.rotation.y = Math.PI / 2;
          m.controlled.home = p;
          m.ball.reset();
          m.ball.attachTo(p);
          p.skillUntil = 0;
        };
        getBall();
        const step = m.world.command('dribble'),
          stepGesture = p.model.animation.state().gesture;
        getBall();
        const rainbow = m.world.command('rainbow'),
          rainbowLift = m.ball.state.velocity.y,
          rainbowReleased = !m.ball.state.owner;
        const active=all.map(x=>x.active);all.forEach(x=>x.active=x===p);
        m.world.input.moveX=1;m.world.input.moveZ=1;
        for(let i=0;i<30;i++)m.world.tick(1/60);
        const rainbowCross={player:[p.x,p.z],ball:m.ball.state.position.toArray()};
        m.world.input.moveX=m.world.input.moveZ=0;
        all.forEach((x,i)=>x.active=active[i]);
        getBall();
        const superShot = m.world.command('shoot', {
          kind: 'power',
          strength: 1
        });
        const velocity = m.ball.state.velocity.toArray();
        const gloves = [];
        gk.root.traverse((o) => {
          if (/-hand$/.test(o.name) && o.isMesh && ![].concat(o.material).some(material => material.map)) gloves.push(o.name);
        });
        let gloveVertices=0,fieldMask=false;
      gk.root.traverse(o=>{if(gloves.includes(o.name))gloveVertices+=o.geometry.attributes.position.count;});
      p.root.traverse(o=>{if(/-hand$/.test(o.name)&&o.isMesh&&!([].concat(o.material).some(material=>material.map)))fieldMask=true;});
      const foundation = m.engine.scene.getObjectByName(
          'xfc-stadium-foundation'
        );
        const runRestart = (type) => {
          all.forEach((p) => (p.active = false));
          m.phase.name = 'play';
          m.phase.restart = null;
          m.ball.reset();
          const taker = type === 'goalkick' ? gk : p;
          taker.active = true;
          // Campo de 112 m: o cobrador fica perto da linha de fundo/lateral.
          taker.x = type === 'goalkick' ? -(PITCH.halfLength - 6.5) : PITCH.halfLength - 10.5;
          taker.z = 5;
          taker.root.position.set(taker.x, 0, taker.z);
          const side = type === 'goalkick' ? -1 : 1;
          m.ball.state.position.set(side * (PITCH.halfLength - 0.05), 0.18, 7);
          m.ball.state.velocity.set(side * 20, 0, 0);
          m.ball.state.lastTouch = m.teams.away.players.find(
            (x) => !x.isKeeper
          );
          m.world.tick(1 / 60);
          m.world.tick(1 / 60);
          const r = m.phase.restart;
          const initial = {
            type: r?.type,
            carrying: !!r?.preparation,
            owner: m.ball.state.owner?.id
          };
          const stages=[],samples={};let maxStep=0,preparationTime=0,lastX=taker.x,lastZ=taker.z;
          const blocked=m.world.command('shoot');
          for(let i=0;i<2000 && r?.preparation;i++){
            m.world.tick(1/60);preparationTime+=1/60;
            maxStep=Math.max(maxStep,Math.hypot(taker.x-lastX,taker.z-lastZ));
            lastX=taker.x;lastZ=taker.z;
            const stage=r.preparation?.stage;
            if(stage&&!stages.includes(stage))stages.push(stage);
            if(stage&&r.preparation.time>.3&&!samples[stage])samples[stage]={
              ball:m.ball.state.position.toArray(),gesture:taker.model.animation.state().gesture
            };
          }
          const done=!r?.preparation,ground=m.ball.state.position.y,owner=m.ball.state.owner===taker;
          const distance=Math.hypot(taker.x-m.ball.state.position.x,taker.z-m.ball.state.position.z);
          const stillRestart=m.phase.name==='restart';
          const accepted=m.world.command('shoot',{strength:.65});
          const runningUp=r.preparation?.stage==='runup';
          for(let i=0;i<100&&r.preparation;i++)m.world.tick(1/60);
          return {initial,stages,samples,maxStep,preparationTime,blocked,done,ground,owner,distance,stillRestart,
            ready:r.ready,accepted,runningUp,finalPhase:m.phase.name,finalOwner:m.ball.state.owner?.id,finalBall:m.ball.state.position.toArray(),released:m.phase.name==='play'&&!m.ball.state.owner};
        };
        const goalkick = runRestart('goalkick'),
          corner = runRestart('corner');
        const names = [...document.querySelectorAll('.hud__team')].map(
            (n) => n.textContent
          ),
          clock = document.querySelector('.hud__clock');
        return {
          step,
          stepGesture,
          rainbow,
          rainbowLift,
          rainbowReleased,rainbowCross,
          superShot,
          velocity,
          gloves,gloveVertices,fieldMask,
          foundation: !!foundation,
          goalkick,
          corner,
          names,
          clockInline: clock.parentElement.className,
          clockColor: getComputedStyle(clock).backgroundColor
        };
      }, pitchHalfLength);
      assert.equal(result.step, true);
      assert.equal(result.stepGesture, 'stepover');
      assert.equal(result.rainbow, true);
      assert.equal(result.rainbowReleased, true);
      assert.ok(result.rainbowLift > 6.5);
      assert.ok(Math.hypot(...result.rainbowCross.player)<.1,'execução mantém atleta debaixo do arco');
      assert.ok(Math.abs(result.rainbowCross.ball[0])<.15&&result.rainbowCross.ball[1]>2.2);
      assert.equal(result.superShot, true);
      assert.ok(Math.hypot(result.velocity[0], result.velocity[2]) > 45);
      assert.ok(result.velocity[1] < 2.5);
      assert.equal(result.gloves.length, 2,'as duas mãos League-Soccer recebem luvas, sem blocos soltos');
    assert.ok(result.gloveVertices>20);assert.equal(result.fieldMask,false,"luvas não contaminam jogadores de linha");
      assert.equal(result.foundation, true);
      assert.deepEqual(result.names, ['BAR', 'RMA']);
      assert.match(String(result.clockInline), /hud__sc-main|laliga-board/);
      assert.ok(
        ['rgb(186, 255, 0)', 'rgb(255, 255, 255)', 'rgb(17, 17, 17)', 'rgb(0, 0, 0)', 'rgba(0, 0, 0, 0)'].includes(result.clockColor),
        result.clockColor
      );
      for (const [type, r] of [
        ['goalkick', result.goalkick],
        ['corner', result.corner]
      ]) {
        assert.equal(r.initial.type, type);
        assert.equal(r.initial.carrying, true);
        assert.equal(r.blocked,false,'não cobra enquanto ajeita a bola');
        assert.deepEqual(r.stages,['place'],'sem busca, transporte, recuo ou corrida preparatória');
        assert.ok(r.maxStep<.001,'cobrador fica no ponto durante o ajuste');
        assert.ok(r.preparationTime>=.7&&r.preparationTime<.9,'ajuste curto de 0,8 s');
        assert.ok(r.samples.place.ball[1]<.15,'bola fica no chão, não sobe para o peito');
        assert.equal(r.samples.place.gesture,'place-ball');
        assert.equal(r.ready,true);assert.equal(r.done,true);assert.equal(r.owner,true);
        assert.equal(r.stillRestart,true);assert.ok(r.ground<.15);
        assert.ok(r.distance<.6,'já está junto da bola para cobrar');
        assert.equal(r.accepted,true);assert.equal(r.runningUp,false);assert.equal(r.released,true);
      }
    } finally {
      await browser.close();
      server.close();
    }
  }
);

test(
  'treino de pênalti: analógico mira sem andar, chute acompanha mira e goleiro mantém escolha',
  { timeout: 90000 },
  async (t) => {
    const { server, url } = await startXfcServer({ port: 0 });
    const browser = await launchOrSkip(t);
    if (!browser) {
      server.close();
      return;
    }
    try {
      const page = await browser.newPage({
        viewport: { width: 1280, height: 720 }
      });
      await page.goto(url);
      await page.keyboard.press('Enter');
      await page.click('.launch__enter');
      await page.click('[data-menu-item="learn"]');
      await page.click('[data-drill="penalty"]');
      await page.waitForFunction(() => window.__xfcTrainingMatch);
      const shots = await page.evaluate(() => {
        const m = window.__xfcTrainingMatch;
        m.stop();
        const samples = [];
        for (const aim of [-1, 0, 1]) {
          m.world.prepareTraining();
          const p = m.controlled.home,
            start = [p.x, p.z],
            keeper = m.world.members('away')[0];
          m.world.input.moveX = aim;
          m.world.input.moveZ = 0.5;
          for (let i = 0; i < 20; i++) m.world.tick(1 / 120);
          const fixed = [p.x, p.z];
          const marker = m.engine.scene.getObjectByName('xfc-penalty-aim');
          const target = { ...marker.userData.target };
          m.world.input.moveX=m.world.input.moveZ=0;
          for(let i=0;i<15;i++)m.world.tick(1/120);
          const retained={...marker.userData.target};
          m.world.command('shoot', { strength: 0.8 });
          for(let i=0;i<240&&m.world.penaltyApproach;i++)m.world.tick(1/120);
          const v = m.ball.state.velocity.clone(),
            lane = keeper.penaltyDecision.lane;
          // Atleta/inimigos não redirecionam a mira após o chute.
          m.world.input.moveX = -aim;
          for (let i = 0; i < 10; i++) m.world.tick(1 / 120);
          samples.push({
            aim,
            start,
            fixed,
            target,retained,
            v: v.toArray(),
            lane,
            after: keeper.penaltyDecision.lane,
            cameraY: m.engine.camera.position.y
          });
        }
        return samples;
      });
      for (const shot of shots) {
        assert.deepEqual(shot.fixed, shot.start);
        assert.deepEqual(shot.retained,shot.target,'soltar o joystick não muda a mira');
        assert.equal(shot.target.z, shot.aim * 3.12);
        assert.ok(Math.abs(shot.v[2] / shot.v[0] - shot.target.z / 11) < 1e-6);
        assert.ok([-1, 0, 1].includes(shot.lane));
        assert.equal(shot.after, shot.lane);
        assert.ok(shot.cameraY >= 4.5 && shot.cameraY <= 5.1, 'câmera central elevada deixa a bola visível além do cobrador a 5 m');
      }
    } finally {
      await browser.close();
      server.close();
    }
  }
);

test('chapéu cruza acima da cabeça do próprio executor; atributo define alcance de recuperação',()=>{
  const strong=rainbowProfile(95),weak=rainbowProfile(45);
  assert.ok(strong.distance<weak.distance);
  assert.ok(strong.recoveryRadius>weak.recoveryRadius);
  for(const profile of [strong,weak]){
    assert.ok(rainbowPoint(0,profile).forward<0);
    const crossing=Math.sqrt(.55/(profile.distance+.55));
    assert.ok(Math.abs(rainbowPoint(crossing,profile).forward)<1e-9);
    assert.ok(rainbowPoint(crossing,profile).height>2.2);
    assert.equal(rainbowPoint(1,profile).height,.11);
    assert.ok(rainbowPoint(1,profile).forward>1);
  }
});
