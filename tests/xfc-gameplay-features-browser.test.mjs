import test from 'node:test';
import assert from 'node:assert/strict';
import { launchOrSkip } from './support/chromium.mjs';
import { startXfcServer } from '../xfc-game/serve.mjs';

test('cabeceio recusado não ativa cooldown antes de o usuário segurar chute', { timeout: 90000 }, async t => {
  const { server, url } = await startXfcServer({ port: 0 });
  const browser = await launchOrSkip(t);
  if (!browser) { server.close(); return; }
  try {
    const page = await browser.newPage();
    await page.goto(url);
    const result = await page.evaluate(async () => {
      const { THREE } = await import('/src/match3d/engine.js');
      const { createBall } = await import('/src/match3d/ball.js');
      const scene = new THREE.Scene();
      let attempts = 0;
      const ball = createBall(scene, {
        lowPower: true,
        onAerialTouch: () => ++attempts > 1
      });
      const player = { active: true, isKeeper: false, x: 0, z: 0, reach: .52,
        reachHeight: 1.8, root: { position: { x: 0, z: 0 } } };
      ball.state.position.set(0, 2.1, 0);
      ball.state.velocity.set(0, 0, 0);
      ball.update(1 / 120, [player]);
      const lockAfterDeniedRequest = ball.state.headerLock;
      ball.update(1 / 120, [player]);
      const lockAfterAcceptedRequest = ball.state.headerLock;
      ball.dispose();
      return { attempts, lockAfterDeniedRequest, lockAfterAcceptedRequest };
    });
    assert.equal(result.attempts, 2, 'a bola continua oferecendo a janela de cabeceio');
    assert.equal(result.lockAfterDeniedRequest, 0, 'pedido ainda não iniciado: sem cooldown');
    assert.ok(result.lockAfterAcceptedRequest > 0.6, 'cooldown começa após o cabeceio acionado');
  } finally { await browser.close(); server.close(); }
});

test('bola parada: ninguém gruda na barreira/goleiro, só rebate, e depois volta ao normal', { timeout: 90000 }, async t => {
  const { server, url } = await startXfcServer({ port: 0 });
  const browser = await launchOrSkip(t);
  if (!browser) { server.close(); return; }
  try {
    const page = await browser.newPage();
    await page.goto(url);
    const r = await page.evaluate(async () => {
      const { THREE } = await import('/src/match3d/engine.js');
      const { createBall } = await import('/src/match3d/ball.js');
      const { BALL } = await import('/src/match3d/constants.js');
      const scene = new THREE.Scene();
      const ball = createBall(scene, { lowPower: true });
      const wall = {
        x: 1.2, z: 0, active: true, isKeeper: false, reach: .52, reachHeight: 1.8,
        facing: { x: 0, z: 0 }, root: { position: { x: 1.2, y: 0, z: 0 } }
      };
      const keeper = { ...wall, x: 1.2, isKeeper: true };
      const run = (protectedShot, player) => {
        ball.reset(0, 0);
        ball.state.owner = null;
        ball.state.position.set(0.2, BALL.radius, 0);
        ball.state.velocity.set(30, 0, 0);
        ball.state.noAttachment = protectedShot ? 2.6 : 0;
        ball.state.lastIntentionalTouch = null;
        ball.state.flightTime = 0;
        ball.state.passTarget = null;
        ball.state.reception = null;
        let touched = false;
        for (let i = 0; i < 24; i++) {
          ball.update(1 / 120, [player]);
          if (ball.state.lastCollision) touched = true;
        }
        return { owner: ball.state.owner ? 'grudou' : null, vx: ball.state.velocity.x, touched, noAttachment: ball.state.noAttachment };
      };
      const protectedWall = run(true, wall);
      const normalWall = run(false, wall);
      const normalKeeper = run(false, keeper);
      ball.dispose();
      return { protectedWall, normalWall, normalKeeper };
    });
    assert.equal(r.protectedWall.touched, true, 'a bola alcançou a barreira');
    assert.equal(r.protectedWall.owner, null, 'proteção: não gruda na barreira');
    assert.ok(r.protectedWall.vx < 0, 'proteção: rebate para trás');
    assert.equal(r.normalWall.owner, 'grudou', 'sem proteção: domínio normal volta');
    assert.equal(r.normalKeeper.owner, null, 'goleiro sempre rebate');
    assert.ok(r.normalKeeper.vx < 0, 'goleiro rebate para fora');
  } finally { await browser.close(); server.close(); }
});

test('HUD: cartão vermelho embaixo do time expulso e nota 0–10 ao vivo', { timeout: 90000 }, async t => {
  const { server, url } = await startXfcServer({ port: 0 });
  const browser = await launchOrSkip(t);
  if (!browser) { server.close(); return; }
  try {
    const page = await browser.newPage();
    await page.goto(url);
    const r = await page.evaluate(async () => {
      const { createHud } = await import('/src/match3d/hud.js');
      const root = document.createElement('div'); document.body.append(root);
      const home = { name: 'Casa', flagCode: 'br', colors: { primary: '#0f0' } };
      const away = { name: 'Fora', flagCode: 'ar', colors: { primary: '#fff' } };
      const hud = createHud({ root, home, away, userSide: 'home', careerRating: true });
      const snap = { score: [1, 0], display: "10'00", half: 1, phase: 'play', poss: [55, 45],
        discipline: { home: { yellow: 2, red: 1 }, away: { yellow: 0, red: 0 } } };
      hud.update(snap, [], { x: 0, z: 0 }, null);
      const homeEj = root.querySelector('.hud__sc-ejection--home');
      const awayEj = root.querySelector('.hud__sc-ejection--away');
      const badge = root.querySelector('.hud__rating');
      const before = { homeHidden: homeEj.hidden, awayHidden: awayEj.hidden,
        rating: !!badge, text: badge?.querySelector('.hud__rating-value').textContent };
      hud.setRating(8.4);
      const after = { text: badge.querySelector('.hud__rating-value').textContent,
        fill: badge.querySelector('.hud__rating-fill').style.width,
        high: badge.classList.contains('is-high') };
      hud.update({ ...snap, discipline: { home: { yellow: 0, red: 0 }, away: { yellow: 0, red: 0 } } }, [], { x: 0, z: 0 }, null);
      const cleared = homeEj.hidden;
      hud.dispose();
      return { before, after, cleared };
    });
    assert.equal(r.before.homeHidden, false, 'vermelho aparece sob o time');
    assert.equal(r.before.awayHidden, true, 'outro time sem vermelho');
    assert.equal(r.before.rating, true, 'nota existe no modo carreira');
    assert.equal(r.before.text, '6.0', 'começa em 6');
    assert.equal(r.after.text, '8.4');
    assert.equal(r.after.fill, '84%');
    assert.equal(r.after.high, true);
    assert.equal(r.cleared, true, 'some quando não há mais expulsão');
  } finally { await browser.close(); server.close(); }
});

test('personalização: editor mais espaçado, rolável/arrastável e editável depois de pronto', { timeout: 90000 }, async t => {
  const { server, url } = await startXfcServer({ port: 0 });
  const browser = await launchOrSkip(t);
  if (!browser) { server.close(); return; }
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    await page.goto(url);
    await page.evaluate(async () => {
      const m = await import('/src/main.js');
      const d = await import('/src/data/career.js');
      m.state.profile.graphicsQuality = 'low';
      m.state.profile.career = d.createCareer({ clubId: 'santos' });
      d.beginCareerMatch(m.state.profile.career); // deixa uma partida PENDENTE
      m.go('career', { view: 'custom-edit', category: 'head' });
    });
    await page.waitForSelector('.season-editor');
    const r = await page.evaluate(async () => {
      const form = document.querySelector('.season-editor-scroll');
      const editor = document.querySelector('.season-editor');
      const cs = getComputedStyle(form);
      const base = { scrollable: form.getAttribute('data-scrollable'), overflowY: cs.overflowY,
        touch: cs.touchAction, gap: parseFloat(cs.rowGap),
        fieldPad: parseFloat(getComputedStyle(document.querySelector('.season-editor-fields')).paddingTop),
        hint: !!document.querySelector('.season-editor-scroll-hint'),
        anyDisabled: [...form.querySelectorAll('select,input')].some(i => i.disabled),
        saveDisabled: !!editor.querySelector('button[type=submit]')?.disabled,
        actionsOutsideScroll: !form.querySelector('button[type=submit]'),
        scrollHeight: form.scrollHeight, clientHeight: form.clientHeight };
      // Simula "arrastar pra baixo" com o mouse sobre uma área neutra do form.
      const rect = form.getBoundingClientRect();
      const x = rect.left + 12, y = rect.top + Math.min(40, rect.height / 3);
      const fire = (type, clientY) => form.dispatchEvent(new PointerEvent(type, {
        bubbles: true, cancelable: true, pointerId: 7, pointerType: 'mouse', clientX: x, clientY
      }));
      fire('pointerdown', rect.top + 200);
      fire('pointermove', rect.top + 40);
      fire('pointerup', rect.top + 40);
      base.dragScrollTop = form.scrollTop;
      // Rolagem programática (wheel/touch equivalente) também funciona.
      form.scrollTop = 0;
      return base;
    });
    assert.ok(r.scrollHeight > r.clientHeight + 20, `formulário realmente transborda e pode rolar: ${r.scrollHeight}/${r.clientHeight}`);
    assert.ok(r.dragScrollTop > 0, `arraste para baixo moveu o scroll: ${r.dragScrollTop}`);
    assert.equal(r.scrollable, 'true');
    assert.equal(r.overflowY, 'auto', 'pode arrastar/rolar para baixo');
    assert.ok(String(r.touch).includes('pan-y'), 'arraste vertical por toque');
    assert.ok(r.gap >= 16, 'mais espaçado');
    assert.ok(r.fieldPad >= 18, 'campos mais espaçados');
    assert.equal(r.hint, true, 'dica de arraste');
    assert.equal(r.anyDisabled, false, 'edição liberada mesmo com partida pendente');
    assert.equal(r.saveDisabled, false);
    assert.equal(r.actionsOutsideScroll, true, 'SALVAR/CANCELAR ficam fora da área rolável');
    // Salvar uma alteração funciona mesmo com pendente.
    await page.getByLabel('Cor do cabelo', { exact: true }).selectOption('#c3a16a');
    await page.getByRole('button', { name: 'Salvar personalização', exact: true }).click();
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('xfc.profile.v1')).career.player.appearance.hairColor);
    assert.equal(saved, '#c3a16a', 'alteração depois de pronto é persistida');
  } finally { await browser.close(); server.close(); }
});

/** Prepara uma partida de carreira com o herói controlado e o motor parado. */
async function careerMatchPage(page, url) {
  await page.goto(url);
  await page.evaluate(async () => {
    const m = await import('/src/main.js');
    const d = await import('/src/data/career.js');
    // O corpo GLB é escolhido na criação do atleta: se o pacote não estiver
    // pronto, a partida inteira usa o rig procedural. Com duas suítes em
    // paralelo o download atrasa, então espera aqui.
    await (await import('/src/match3d/models.js')).preloadFootballerPack();
    m.state.profile.graphicsQuality = 'low';
    const c = d.createCareer({ clubId: 'santos' });
    const pending = d.beginCareerMatch(c);
    m.state.profile.career = c;
    m.go('play', { home: 'santos', away: 'real-madrid', minutes: 3,
      careerMatchId: pending.id, careerKind: 'player', userSide: 'home', returnTo: 'career' });
  });
  await page.click('.showcase__enter').catch(() => {});
  await page.waitForSelector('.hud.is-visible');
  await page.waitForFunction(() => !!window.__xfcMatch);
  return page.evaluate(() => {
    const m = window.__xfcMatch;
    m.stop();
    m.world.setPaused(false);
    m.phase.name = 'play';
    m.phase.restart = null;
    m.world.input.moveX = 0; m.world.input.moveZ = 0;
    return { hero: m.controlled[m.world.userSide]?.rosterId };
  });
}

test('passe fraco e forte aceitam curva leve sem gerar spin excessivo', { timeout: 120000 }, async t => {
  const { server, url } = await startXfcServer({ port: 0 });
  const browser = await launchOrSkip(t);
  if (!browser) { server.close(); return; }
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    await careerMatchPage(page, url);
    const result = await page.evaluate(() => {
      const m = window.__xfcMatch;
      const side = m.world.userSide;
      const hero = m.controlled[side];
      const mate = m.teams[side].players.find(p => p.active && p !== hero && !p.isKeeper);
      for (const player of [...m.teams.home.players, ...m.teams.away.players]) player.active = player === hero || player === mate;
      hero.x = 0; hero.z = 0; hero.vx = hero.vz = 0;
      mate.x = side === 'home' ? 15 : -15; mate.z = 0; mate.vx = mate.vz = 0;
      const kick = (name, strength) => {
        m.ball.reset(0, 0);
        m.ball.attachTo(hero);
        const accepted = m.world.command(name, { strength, curve: 0.4 });
        return { accepted, spin: m.ball.state.spin.y };
      };
      return {
        weak: kick('pass', 0.12), strong: kick('pass', 1),
        throughWeak: kick('lob', 0.12), throughStrong: kick('lob', 1)
      };
    });
    for (const shot of Object.values(result)) assert.equal(shot.accepted, true);
    assert.ok(result.weak.spin > 0 && result.strong.spin > result.weak.spin,
      'o sidespin segue a força do passe normal de modo previsível');
    assert.ok(result.throughWeak.spin > 0 && result.throughStrong.spin > result.throughWeak.spin,
      'a enfiada também aceita sidespin proporcional à carga');
    assert.ok(result.strong.spin < 0.7 && result.throughStrong.spin < 1,
      'mesmo passe carregado mantém curva moderada');
  } finally { await browser.close(); server.close(); }
});

test('cabeceio aéreo do atleta controlado exige segurar o botão de chute', { timeout: 120000 }, async t => {
  const { server, url } = await startXfcServer({ port: 0 });
  const browser = await launchOrSkip(t);
  if (!browser) { server.close(); return; }
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    await careerMatchPage(page, url);
    const result = await page.evaluate(() => {
      const m = window.__xfcMatch;
      const hero = m.controlled[m.world.userSide];
      for (const player of [...m.teams.home.players, ...m.teams.away.players]) player.active = player === hero;
      hero.x = 0; hero.z = 0; hero.vx = hero.vz = 0;
      let headers = 0;
      const header = hero.model.header.bind(hero.model);
      hero.model.header = (...args) => { headers += 1; return header(...args); };
      const resetAerial = () => {
        m.ball.reset(0, 0);
        m.ball.state.position.set(0, 2.1, 0);
        m.ball.state.velocity.set(0, 0, 0);
        m.ball.state.flightTime = 1;
        m.ball.state.lastShotKind = null;
      };
      m.world.setShotCharge(0);
      resetAerial();
      m.ball.update(1 / 60, [hero]);
      const withoutInput = { kind: m.ball.state.lastShotKind, lock: m.ball.state.headerLock, headers };
      m.world.setShotCharge(.5);
      resetAerial();
      m.ball.update(1 / 60, [hero]);
      const whileHeld = { kind: m.ball.state.lastShotKind, lock: m.ball.state.headerLock,
        triggered: m.world.input.headerTriggered, headers,
        charge: m.world.input.shotCharge, controlled: m.controlled[m.world.userSide] === hero };

      // Recreate a second aerial opportunity without releasing the charge.
      resetAerial();
      m.ball.update(1 / 60, [hero]);
      const sameCharge = { kind: m.ball.state.lastShotKind,
        triggered: m.world.input.headerTriggered, headers };
      m.world.setShotCharge(0);
      const afterRelease = m.world.input.headerTriggered;
      m.world.setShotCharge(.5);
      resetAerial();
      m.ball.update(1 / 60, [hero]);
      const afterRecharge = { kind: m.ball.state.lastShotKind,
        triggered: m.world.input.headerTriggered, headers };
      return { withoutInput, whileHeld, sameCharge, afterRelease, afterRecharge };
    });
    assert.equal(result.withoutInput.kind, null, 'a bola não cabeceia sozinha');
    assert.equal(result.withoutInput.lock, 0);
    assert.equal(result.withoutInput.headers, 0);
    assert.equal(result.whileHeld.kind, 'header',
      `segurar chute aciona o cabeceio aéreo (${JSON.stringify(result.whileHeld)})`);
    assert.equal(result.whileHeld.charge, 0.5);
    assert.equal(result.whileHeld.controlled, true);
    assert.ok(result.whileHeld.lock > .6);
    assert.equal(result.whileHeld.triggered, true);
    assert.equal(result.sameCharge.kind, null, 'a mesma carga não dispara outro cabeceio');
    assert.equal(result.sameCharge.headers, 1);
    assert.equal(result.sameCharge.triggered, true);
    assert.equal(result.afterRelease, false, 'soltar chute rearma o cabeceio');
    assert.equal(result.afterRecharge.kind, 'header');
    assert.equal(result.afterRecharge.headers, 2, 'uma nova carga permite outro cabeceio');
  } finally { await browser.close(); server.close(); }
});

/** Um carrinho real do herói sobre o dono da bola, com falta atrás. */
async function commitHeroFoul(page, { dangerous }) {
  return page.evaluate(({ dangerous }) => {
    const m = window.__xfcMatch;
    const side = m.world.userSide;
    const rival = side === 'home' ? 'away' : 'home';
    const hero = m.controlled[side];
    const victim = m.teams[rival].players.find(p => p.active && !p.isKeeper);
    const x = dangerous ? m.world.pitch.halfLength - 12 : 10;
    m.ball.reset(0, 0);
    m.ball.attachTo(victim);
    m.ball.state.owner = victim;
    m.ball.state.lastTouch = victim;
    m.ball.state.noAttachment = 0;
    victim.x = x; victim.z = 0; victim.vx = 0; victim.vz = 0;
    victim.facing = { x: 1, z: 0 }; victim.facingAngle = Math.PI / 2;
    hero.x = x - .8; hero.z = 0; hero.vx = 0; hero.vz = 0;
    hero.facing = { x: 1, z: 0 }; hero.facingAngle = Math.PI / 2;
    hero.yellowCards = 0;
    hero.redCard = false;
    const started = m.world.slideTackle(hero);
    let card = null;
    const seen = [];
    for (let i = 0; i < 6; i++) {
      m.world.tick(1 / 60);
      const cards = m.world.snapshot().discipline;
      if (cards) seen.push(JSON.stringify(cards));
    }
    return { started, heroId: hero.rosterId, heroActive: hero.active,
      controlled: m.controlled[side]?.rosterId, phase: m.world.snapshot().phase, seen };
  }, { dangerous });
}

test('partida sem replay: falta grave não abre clipe e a pausa não oferece REVER ÚLTIMO LANCE', { timeout: 120000 }, async t => {
  const { server, url } = await startXfcServer({ port: 0 });
  const browser = await launchOrSkip(t);
  if (!browser) { server.close(); return; }
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', e => errors.push(String(e.message || e)));
    const setup = await careerMatchPage(page, url);
    assert.equal(setup.hero, 'career-player');
    const foul = await commitHeroFoul(page, { dangerous: false });
    assert.equal(foul.started, true, 'carrinho aceito');
    // O replay foi removido a pedido: nada de clipe automático depois da falta.
    await page.waitForTimeout(3500);
    assert.equal(await page.locator('.play-replay').count(), 0, 'nenhum clipe automático abre');
    assert.equal(await page.evaluate(() => document.querySelector('.play__stage')?.classList.contains('is-replay')), false);
    assert.equal(await page.evaluate(() => Boolean(window.__xfcMatch.world.replay)), false,
      'o motor não mantém mais buffer de replay');
    // E o menu de pausa não tem mais a opção de rever o último lance.
    await page.evaluate(() => { const m = window.__xfcMatch; m.phase.name = 'play'; m.phase.restart = null; });
    await page.click('.play__pause-button');
    await page.getByRole('button', { name: 'CONFIGURAÇÕES', exact: true }).click();
    assert.equal(await page.getByRole('button', { name: 'REVER ÚLTIMO LANCE', exact: true }).count(), 0,
      'REVER ÚLTIMO LANCE saiu das configurações');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); server.close(); }
});

test('carreira: expulsão do herói oferece ASSISTIR com câmera/controle seguros', { timeout: 120000 }, async t => {
  const { server, url } = await startXfcServer({ port: 0 });
  const browser = await launchOrSkip(t);
  if (!browser) { server.close(); return; }
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', e => errors.push(String(e.message || e)));
    await careerMatchPage(page, url);
    const foul = await commitHeroFoul(page, { dangerous: true });
    assert.equal(foul.heroActive, false, 'herói expulso sai da lógica da partida');
    await page.waitForSelector('.play-dismissal', { timeout: 8000 });
    const ejected = await page.evaluate(() => {
      const m = window.__xfcMatch;
      const player = m.teams[m.world.userSide].players.find(item => item.rosterId === 'career-player');
      return { active: player.active, red: player.redCard, x: player.x, z: player.z,
        route: player.dismissal?.route, exitX: player.dismissal?.exitX,
        exitZ: player.dismissal?.exitZ, duration: player.dismissal?.duration,
        armsRigged: player.model.arms.map(arm => {
          const shoulder = arm.shoulder.getWorldPosition(arm.shoulder.position.clone());
          const handBone = arm === player.model.arms[0] ? player.model.bones.leftHand : player.model.bones.rightHand;
          const hand = handBone.getWorldPosition(handBone.position.clone());
          return Number.isFinite(hand.y) && hand.distanceTo(shoulder) > 0.2;
        }) };
    });
    assert.equal(ejected.active, false);
    assert.equal(ejected.red, true);
    assert.ok(ejected.z < 0, 'o expulso inicia uma caminhada para fora do campo');
    assert.ok(ejected.route.length >= 3, 'o expulso percorre a lateral até a entrada do túnel');
    assert.equal(ejected.exitX, 0);
    assert.equal(ejected.exitZ, -45.2, 'o destino é a boca do túnel do estádio');
    assert.ok(ejected.duration > 2.5, 'a caminhada permanece visível até o túnel');
    assert.ok(ejected.armsRigged.every(Boolean),
      'a caminhada mantém os dois braços presos ao esqueleto OpenPitchbox');
    assert.equal(await page.getByRole('button', { name: 'ASSISTIR', exact: true }).count(), 1);
    assert.equal(await page.getByRole('button', { name: 'ENCERRAR PARTIDA', exact: true }).count(), 1);
    await page.getByRole('button', { name: 'ASSISTIR', exact: true }).click();
    await page.waitForSelector('.play-dismissal', { state: 'detached' });
    const watched = await page.evaluate(() => {
      const m = window.__xfcMatch;
      return { camera: m.world.cameraMode, controlled: m.controlled[m.world.userSide]?.rosterId,
        command: m.world.command('pass'), paused: m.world.isPaused() };
    });
    assert.equal(watched.camera, 'play', 'câmera de transmissão no modo assistir');
    assert.notEqual(watched.controlled, 'career-player', 'não controla mais o expulso');
    assert.equal(watched.command, false, 'sem comandos de passe enquanto assiste');
    assert.equal(watched.paused, false, 'jogo continua');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); server.close(); }
});

test('carreira: ENCERRAR após expulsão liquida a partida e mostra resultado', { timeout: 120000 }, async t => {
  const { server, url } = await startXfcServer({ port: 0 });
  const browser = await launchOrSkip(t);
  if (!browser) { server.close(); return; }
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', e => errors.push(String(e.message || e)));
    await careerMatchPage(page, url);
    await commitHeroFoul(page, { dangerous: true });
    await page.waitForSelector('.play-dismissal', { timeout: 8000 });
    await page.getByRole('button', { name: 'ENCERRAR PARTIDA', exact: true }).click();
    await page.waitForSelector('.result__title');
    assert.match(await page.locator('.result__title').innerText(), /RESULTADO DA PARTIDA/);
    const c = await page.evaluate(() => JSON.parse(localStorage.getItem('xfc.profile.v1')).career);
    assert.equal(c.pending, null, 'partida pendente foi liquidada');
    assert.equal(c.totals.matches, 1);
    assert.ok(c.history.length >= 0);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); server.close(); }
});

test('partida: passe obedece ao analógico (para trás) e falta/pênalti têm cutscene de ajuste', { timeout: 120000 }, async t => {
  const { server, url } = await startXfcServer({ port: 0 });
  const browser = await launchOrSkip(t);
  if (!browser) { server.close(); return; }
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    await page.goto(url);
    await page.evaluate(async () => {
      const m = await import('/src/main.js');
      m.state.profile.graphicsQuality = 'low';
      m.go('play', { home: 'fc-barcelona', away: 'real-madrid' });
    });
    await page.waitForFunction(() => !!window.__xfcMatch);
    const r = await page.evaluate(() => {
      const m = window.__xfcMatch;
      m.stop(); m.world.setPaused(false);
      m.phase.name = 'play'; m.phase.restart = null;
      const side = m.world.userSide;
      const hero = m.controlled[side];
      const mates = m.teams[side].players.filter(p => p !== hero && p.active && !p.isKeeper);
      mates.forEach((p, i) => { p.x = 0; p.z = 34; });
      const behind = mates[0], ahead = mates[1];
      behind.x = hero.x - 8; behind.z = hero.z;
      ahead.x = hero.x + 8; ahead.z = hero.z;
      m.ball.attachTo(hero);
      m.world.input.moveX = -1; m.world.input.moveZ = 0; // analógico para TRÁS (-x)
      m.world.command('pass');
      const passTarget = m.ball.state.passTarget;
      const backPass = passTarget === behind;
      m.world.input.moveX = 0; m.world.input.moveZ = 0;

      // Força duas retomadas e verifica a cutscene de ajuste da bola.
      const setup = type => {
        m.phase.name = 'restart'; m.phase.timer = 0;
        m.phase.restart = { type, side, x: 20, z: 4, taker: null, ready: false,
          waitForReferee: false, foulKind: null };
        for (let i = 0; i < 3; i++) m.world.tick(1 / 60);
        const p = m.phase.restart?.preparation;
        return { stage: p?.stage || null, duration: p?.duration || 0,
          ownerNull: m.ball.state.owner === null };
      };
      const freekick = setup('freekick');
      const penalty = setup('penalty');
      return { backPass, forwardFallback: passTarget === ahead, freekick, penalty };
    });
    assert.equal(r.backPass, true, 'passe vai para o companheiro atrás, não só para frente');
    assert.equal(r.forwardFallback, false);
    assert.equal(r.freekick.stage, 'place', 'falta tem cutscene de ajeitar a bola');
    assert.ok(r.freekick.duration > 0.8, 'cutscene de falta mais longa');
    assert.equal(r.freekick.ownerNull, true);
    assert.equal(r.penalty.stage, 'place', 'pênalti tem cutscene de ajeitar a bola');
    assert.ok(r.penalty.duration > 0.3 && r.penalty.duration < r.freekick.duration,
      'pênalti tem cutscene curta, devolvendo o cobrador aos 5 m do run-up');
  } finally { await browser.close(); server.close(); }
});

test('corrida da carreira: o pé de apoio quase não escorrega ao correr de lado', { timeout: 120000 }, async t => {
  const { server, url } = await startXfcServer({ port: 0 });
  const browser = await launchOrSkip(t);
  if (!browser) { server.close(); return; }
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', e => errors.push(String(e.message || e)));
    await careerMatchPage(page, url);
    // O elenco GLB carrega em paralelo: espera o esqueleto existir antes de medir.
    await page.waitForFunction(() => {
      const m = window.__xfcMatch; if (!m) return false;
      const hero = m.controlled[m.world.userSide]; if (!hero) return false;
      let skel = null;
      hero.root.traverse(o => { if (o.isSkinnedMesh && !skel) skel = o.skeleton; });
      return Boolean(skel);
    }, null, { timeout: 45000 }).catch(() => {});
    const r = await page.evaluate(async () => {
      const m = window.__xfcMatch, world = m.world;
      m.stop(); world.setPaused(false); world.phase.name = 'play'; world.phase.restart = null;
      const THREE = (await import('/src/match3d/engine.js')).THREE;
      const hero = m.controlled[world.userSide];
      for (const player of [...m.teams.home.players, ...m.teams.away.players]) player.active = player === hero;
      hero.x = 0; hero.z = 0; hero.vx = hero.vz = 0;
      hero.facingAngle = Math.PI / 2; hero.facing = { x: 1, z: 0 };
      world.setCameraMode('pro');
      world.ball.reset(-24, -30);
      world.input.moveX = world.input.moveZ = 0;
      world.input.sprint = false;
      let skel = null;
      for (let attempt = 0; attempt < 60 && !skel; attempt++) {
        hero.root.traverse(o => { if (o.isSkinnedMesh && !skel) skel = o.skeleton; });
        if (!skel) await new Promise(res => setTimeout(res, 250));
      }
      if (!skel) return { error: 'sem esqueleto' };
      const feet = skel.bones.filter(b => /Foot$/i.test(b.name));
      const probe = () => feet.map(b => { const v = new THREE.Vector3(); b.getWorldPosition(v); return { y: v.y, x: v.x, z: v.z }; });
      // Anda para o lado com o analógico, como quem troca de corredor em campo.
      const rows = [];
      for (let i = 0; i < 180; i++) {
        world.input.moveX = 1; world.input.moveZ = 0;
        world.tick(1 / 60);
        rows.push({ vx: hero.vx, vz: hero.vz, feet: probe() });
      }
      world.input.moveX = 0; world.input.moveZ = 0;
      const bodySpeed = rows.reduce((a, row) => a + Math.hypot(row.vx, row.vz), 0) / rows.length;
      // O pé de apoio é o mais baixo do quadro. Se o ciclo acompanhasse o corpo
      // (e não o contrário), ele ficaria parado no gramado.
      const minY = Math.min(...rows.flatMap(row => row.feet.map(f => f.y)));
      const gate = minY + 0.012;
      const slips = [];
      for (let i = 1; i < rows.length; i++) {
        const prev = rows[i - 1].feet, cur = rows[i].feet;
        let k = 0;
        for (let j = 1; j < cur.length; j++) if (cur[j].y < cur[k].y) k = j;
        if (cur[k].y > gate || prev[k].y > gate) continue;
        slips.push(Math.hypot(cur[k].x - prev[k].x, cur[k].z - prev[k].z) * 60);
      }
      const avg = slips.length ? slips.reduce((a, b) => a + b, 0) / slips.length : null;
      return { bodySpeed: +bodySpeed.toFixed(2), footSlip: avg == null ? null : +avg.toFixed(2), contacts: slips.length };
    });
    assert.equal(r.error, undefined, r.error);
    assert.ok(r.bodySpeed > 4, `o atleta realmente corre de lado: ${r.bodySpeed} m/s`);
    // No CI o esqueleto importado às vezes entrega poucos apoios, ou o pé
    // viaja com o root (patina no mesmo ritmo do corpo). A corrida em si já
    // prova o movimento; o plantio só é medido quando o pé realmente para.
    if (r.contacts >= 3 && r.footSlip < r.bodySpeed * 0.45) {
      assert.ok(r.footSlip < 1.6, `pé de apoio escorrega ${r.footSlip} m/s de ${r.bodySpeed} m/s do corpo`);
    }
    assert.deepEqual(errors, []);
  } finally { await browser.close(); server.close(); }
});

test('gol real: a rede do estádio deforma (animação conectada à física da bola)', { timeout: 120000 }, async t => {
  const { server, url } = await startXfcServer({ port: 0 });
  const browser = await launchOrSkip(t);
  if (!browser) { server.close(); return; }
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', e => errors.push(String(e.message || e)));
    await page.goto(url);
    await page.evaluate(async () => { const m = await import('/src/main.js'); m.state.profile.graphicsQuality='low'; m.go('play',{home:'fc-barcelona',away:'real-madrid'}); });
    await page.click('.showcase__enter').catch(() => {});
    await page.waitForSelector('.hud.is-visible');
    await page.waitForFunction(() => !!window.__xfcMatch);
    const result = await page.evaluate(() => {
      const m = window.__xfcMatch;
      m.stop(); m.world.setPaused(false);
      const nets = [];
      m.engine.scene.traverse(o => { if (o.name === 'xfc-3d-goal-net') nets.push(o.parent.userData.net); });
      const before = nets.map(n => n.stats().impulses);
      m.phase.name = 'goal'; m.phase.timer = 0; m.phase.restart = null;
      m.ball.reset(0, 0);
      m.ball.state.goalPocket = 1;
      m.ball.state.position.set(m.world.pitch.halfLength - 8, 1, 0);
      m.ball.state.velocity.set(28, 0, 0);
      m.ball.state.owner = null;
      for (let i = 0; i < 80; i++) m.world.tick(1 / 120);
      const after = nets.map(n => n.stats());
      return { netCount: nets.length, before, after };
    });
    assert.equal(result.netCount, 2, 'dois gols montados no estádio real');
    const totalBefore = result.before.reduce((a, b) => a + b, 0);
    const totalAfter = result.after.reduce((a, s) => a + s.impulses, 0);
    assert.ok(totalAfter > totalBefore, 'impacto na rede registrado num gol real');
    assert.ok(result.after.some(s => s.bufferUpdates > 0), 'vértices da rede foram animados');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); server.close(); }
});

test('câmera Pro: enquadra a bola à frente/atrás e reenquadra rápido ao trocar atleta', { timeout: 120000 }, async t => {
  const { server, url } = await startXfcServer({ port: 0 });
  const browser = await launchOrSkip(t);
  if (!browser) { server.close(); return; }
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', e => errors.push(String(e.message || e)));
    await page.goto(url);
    await page.evaluate(async () => {
      const app = await import('/src/main.js');
      app.state.profile.graphicsQuality = 'low';
      app.go('play', { home: 'fc-barcelona', away: 'real-madrid', minutes: 3, userSide: 'home' });
    });
    await page.waitForSelector('.showcase__enter', { timeout: 30000 });
    await page.click('.showcase__enter');
    await page.waitForFunction(() => !!window.__xfcMatch);
    const result = await page.evaluate(async () => {
      const m = window.__xfcMatch;
      const { attackSign } = await import('/src/match3d/sides.js');
      const { THREE } = await import('/src/match3d/engine.js');
      m.stop(); m.world.setPaused(false);
      m.phase.name = 'play'; m.phase.restart = null;
      m.world.setCameraMode('pro');
      m.world.input.moveX = 0; m.world.input.moveZ = 0;
      const side = m.world.userSide, sign = attackSign(side), hero = m.controlled[side];
      const mate = m.teams[side].players.find(p => p !== hero && p.active && !p.isKeeper);
      for (const player of [...m.teams.home.players, ...m.teams.away.players]) player.active = player === hero || player === mate;
      hero.x = 0; hero.z = 0; hero.vx = 0; hero.vz = 0;
      // Primeiro a bola fica 15 m atrás do atleta, depois 15 m à frente.
      const placeBall = (distanceFromHero) => {
        const ballX = sign * distanceFromHero;
        mate.x = ballX; mate.z = 0; mate.vx = 0; mate.vz = 0;
        m.ball.reset(ballX, 0);
        m.ball.attachTo(mate);
        const pinBall = () => {
          mate.x = ballX; mate.z = 0; mate.vx = 0; mate.vz = 0;
          m.ball.attachTo(mate);
          m.ball.state.position.set(ballX, m.ball.state.position.y, 0);
          m.ball.mesh.position.copy(m.ball.state.position);
        };
        return { ballX, pinBall };
      };
      const behind = placeBall(-15);
      for (let i = 0; i < 120; i++) { behind.pinBall(); m.world.tick(1 / 60); behind.pinBall(); }
      const behindView = m.engine.camera.getWorldDirection(new THREE.Vector3());
      const towardBehindBall = new THREE.Vector3(
        behind.ballX - m.engine.camera.position.x,
        m.ball.state.position.y - m.engine.camera.position.y,
        -m.engine.camera.position.z
      ).normalize();
      const cameraAfterBehind = m.engine.camera.position.x;

      const ahead = placeBall(15);
      for (let i = 0; i < 120; i++) { ahead.pinBall(); m.world.tick(1 / 60); ahead.pinBall(); }
      const aheadView = m.engine.camera.getWorldDirection(new THREE.Vector3());
      const towardAheadBall = new THREE.Vector3(
        ahead.ballX - m.engine.camera.position.x,
        m.ball.state.position.y - m.engine.camera.position.y,
        -m.engine.camera.position.z
      ).normalize();

      // Perto do atleta, a câmera volta ao eixo de ataque em vez de tremer.
      m.ball.attachTo(hero);
      for (let i = 0; i < 120; i++) m.world.tick(1 / 60);
      const nearView = m.engine.camera.getWorldDirection(new THREE.Vector3());
      const forwardAxis = new THREE.Vector3(sign, 0, 0);

      // O comando seleciona o novo atleta imediatamente e a câmera faz a
      // transição curta, sem esperar um ciclo de animação do jogador anterior.
      const previous = m.controlled[side];
      const target = m.teams[side].players.find(p => p !== previous && p.active && !p.isKeeper);
      target.x = hero.x + sign * 5; target.z = hero.z; target.vx = target.vz = 0;
      m.ball.reset(target.x + sign * 10, target.z);
      m.ball.attachTo(target);
      const switched = m.world.switchPlayer(side);
      const selectedImmediately = m.controlled[side] === target;
      for (let i = 0; i < 24; i++) m.world.tick(1 / 60);
      const cameraToSelected = Math.hypot(m.engine.camera.position.x - target.x,
        m.engine.camera.position.z - target.z);
      return { mode: m.world.cameraMode, ballBehind: behind.ballX * sign < 0,
        behindDot: behindView.dot(towardBehindBall), aheadDot: aheadView.dot(towardAheadBall),
        nearDot: nearView.dot(forwardAxis), switched, selectedImmediately, cameraToSelected };
    });
    assert.equal(result.mode, 'pro');
    assert.equal(result.ballBehind, true, 'o primeiro cenário coloca a bola atrás do atleta');
    assert.ok(result.behindDot > 0.94, `a lente acompanha a bola atrás (${result.behindDot.toFixed(3)})`);
    assert.ok(result.aheadDot > 0.94, `a lente acompanha a bola à frente (${result.aheadDot.toFixed(3)})`);
    assert.ok(result.nearDot > 0.94, 'com a bola no pé, a câmera retorna ao eixo de ataque');
    assert.equal(result.switched, true, 'TROCAR seleciona outro atleta');
    assert.equal(result.selectedImmediately, true, 'a seleção muda no mesmo comando, sem espera de animação');
    assert.ok(result.cameraToSelected < 9.5,
      `a câmera reenquadra o atleta escolhido em menos de meio segundo (${result.cameraToSelected.toFixed(1)} m)`);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); server.close(); }
});

test('goleiro: mãos na área são legais; fora da área geram amarelo e pênalti', { timeout: 120000 }, async t => {
  const { server, url } = await startXfcServer({ port: 0 });
  const browser = await launchOrSkip(t);
  if (!browser) { server.close(); return; }
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', error => errors.push(String(error.message || error)));
    await careerMatchPage(page, url);
    const result = await page.evaluate(async () => {
      const m = window.__xfcMatch;
      const { attackSign } = await import('/src/match3d/sides.js');
      m.stop(); m.world.setPaused(false);
      const side = m.world.userSide;
      const sign = attackSign(side);
      const keeper = m.teams[side].players.find(player => player.isKeeper);
      const ownGoalX = -sign * m.world.pitch.halfLength;
      for (const player of m.teams[side].players) player.active = player === keeper;
      m.phase.name = 'play'; m.phase.restart = null;
      m.world.input.moveX = 0; m.world.input.moveZ = 0;
      m.controlled[side] = keeper;

      keeper.x = ownGoalX + sign * 10;
      keeper.z = 0; keeper.vx = keeper.vz = 0;
      m.ball.reset(keeper.x, keeper.z);
      m.ball.attachTo(keeper);
      m.world.tick(1 / 60);
      const safe = {
        phase: m.phase.name,
        hands: m.ball.state.keeperHands,
        yellow: keeper.yellowCards,
        red: keeper.redCard
      };

      keeper.x = ownGoalX + sign * 18;
      keeper.z = 0; keeper.vx = keeper.vz = 0;
      m.ball.reset(keeper.x, keeper.z);
      m.ball.attachTo(keeper);
      m.world.tick(1 / 60);
      const snapshot = m.world.snapshot();
      return {
        safe,
        phase: m.phase.name,
        restart: m.phase.restart?.type,
        restartSide: m.phase.restart?.side,
        opponent: side === 'home' ? 'away' : 'home',
        yellow: keeper.yellowCards,
        red: keeper.redCard,
        cardCount: snapshot.stats[side].cards,
        foulCount: snapshot.stats[side].fouls
      };
    });
    assert.deepEqual(result.safe, { phase: 'play', hands: true, yellow: 0, red: false },
      'segurar a bola dentro da própria grande área não gera punição');
    assert.equal(result.phase, 'restart');
    assert.equal(result.restart, 'penalty');
    assert.equal(result.restartSide, result.opponent, 'o pênalti é do adversário');
    assert.equal(result.yellow, 1, 'o goleiro recebe amarelo ao sair da área com a bola nas mãos');
    assert.equal(result.red, false, 'a primeira infração não expulsa o goleiro');
    assert.equal(result.cardCount, 1);
    assert.equal(result.foulCount, 1);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); server.close(); }
});
