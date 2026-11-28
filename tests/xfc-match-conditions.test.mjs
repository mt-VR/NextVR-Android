import test from 'node:test';
import assert from 'node:assert/strict';
import {
  matchConditionEffects,
  normalizeMatchConditions
} from '../xfc-game/src/match3d/conditions.js';
import { applyRollingResistance } from '../xfc-game/src/match3d/physics.js';
import { launchOrSkip } from './support/chromium.mjs';
import { startXfcServer } from '../xfc-game/serve.mjs';

test('clima e altura da grama alteram tração, deslocamento e rolamento da bola', () => {
  const sun = matchConditionEffects({ weather: 'sun', grassLevel: 'normal' });
  const rain = matchConditionEffects({ weather: 'rain', grassLevel: 'normal' });
  const snow = matchConditionEffects({ weather: 'snow', grassLevel: 'normal' });
  const short = matchConditionEffects({ weather: 'sun', grassLevel: 'short' });
  const long = matchConditionEffects({ weather: 'sun', grassLevel: 'long' });
  assert.ok(rain.movement < sun.movement && rain.traction < sun.traction);
  assert.ok(rain.ballRoll < sun.ballRoll, 'chuva deixa a bola rolar mais longe');
  assert.ok(snow.movement < sun.movement && snow.traction < rain.traction);
  assert.ok(snow.ballRoll > sun.ballRoll, 'a neve reduz a distância de rolamento');
  assert.ok(short.movement > sun.movement && short.ballRoll < sun.ballRoll);
  assert.ok(long.movement < sun.movement && long.ballRoll > sun.ballRoll);

  const wetBall = { x: 10, z: 0 }, snowyBall = { x: 10, z: 0 };
  applyRollingResistance(wetBall, 1, rain.ballRoll);
  applyRollingResistance(snowyBall, 1, snow.ballRoll);
  assert.ok(wetBall.x > snowyBall.x, 'a diferença também chega à física da bola');
  assert.deepEqual(normalizeMatchConditions({ weather: 'neve', grassLevel: 'alta', ballStyle: 'vermelha' }), {
    weather: 'snow', grassLevel: 'long', ballStyle: 'red'
  });
});

test('tela de estádios transmite clima, grama e bola à partida; neve gera camada e rastro', { timeout: 120000 }, async t => {
  const { server, url } = await startXfcServer({ port: 0 });
  const browser = await launchOrSkip(t);
  if (!browser) { server.close(); return; }
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    const result = await page.evaluate(async () => {
      const { stadiumsScreen } = await import('/src/screens/stadiums.js');
      const state = {
        selection: { home: 'fc-barcelona', away: 'real-madrid' },
        matchOptions: { weather: 'sun', grassLevel: 'normal', ballStyle: 'original' },
        profile: { name: 'Teste', level: 1 }
      };
      let route = null, routeParams = null;
      const ctx = {
        state,
        go(name, params) { route = name; routeParams = params; },
        toast() {}
      };
      const screen = stadiumsScreen(ctx, { home: 'fc-barcelona', away: 'real-madrid', returnTo: 'quick' });
      document.body.append(screen.node);
      const fullScreen = screen.node.getBoundingClientRect();
      screen.node.querySelector('.stadiums__conditions').click();
      screen.node.querySelector('[data-match-weather="rain"]').click();
      const grass = screen.node.querySelector('#match-grass-level');
      grass.value = '3';
      grass.dispatchEvent(new Event('input', { bubbles: true }));
      screen.node.querySelector('[data-ball-style="orange"]').click();
      screen.node.querySelector('.match-conditions__apply').click();
      screen.node.querySelector('.stadiums__card').click();
      const selected = { ...state.matchOptions };
      const passed = {
        weather: routeParams?.weather,
        grassLevel: routeParams?.grassLevel,
        ballStyle: routeParams?.ballStyle,
        stadium: routeParams?.stadium
      };
      screen.node.remove();

      const { THREE } = await import('/src/match3d/engine.js');
      const { createWeatherEffects } = await import('/src/match3d/weather.js');
      const { createBall } = await import('/src/match3d/ball.js');
      const { buildStadium } = await import('/src/match3d/stadium.js');
      const { graphicsPreset } = await import('/src/match3d/quality.js');
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.1, 500);
      camera.position.set(0, 20, 35);
      camera.lookAt(0, 0, 0);
      const effects = createWeatherEffects(scene, { weather: 'snow', lowPower: true });
      effects.update(1 / 60, camera);
      const snow = effects.precipitation();
      const snowPoints = snow?.geometry?.attributes?.position?.count || 0;
      effects.addSlideTrail(2, 3, 1, 0);
      const tracks = scene.getObjectByName('xfc-snow-slide-trails');
      const snowTracks = effects.trailCount;
      effects.setWeather('rain');
      effects.update(1 / 60, camera);
      const rain = effects.precipitation();
      const rainStreaks = rain?.geometry?.attributes?.position?.count || 0;
      effects.dispose();

      const ball = createBall(scene, { lowPower: true, style: 'orange' });
      const initialBall = ball.mesh.userData.ballStyle;
      ball.setStyle('red');
      const changedBall = ball.mesh.userData.ballStyle;
      ball.dispose();

      const graphics = graphicsPreset('low', true);
      graphics.grass = 128;
      const fieldScene = new THREE.Scene();
      const stadium = buildStadium(fieldScene, {
        lowPower: true,
        graphics,
        weather: 'snow',
        grassLevel: 'long'
      });
      const snowLayerVisible = Boolean(fieldScene.getObjectByName('xfc-snow-cover'));
      const grassMesh = fieldScene.getObjectByName('xfc-procedural-grass');
      const longGrass = { count: grassMesh?.count || 0, height: grassMesh?.scale.y || 0 };
      stadium.setConditions({ weather: 'rain', grassLevel: 'short' });
      const snowRemoved = !fieldScene.getObjectByName('xfc-snow-cover');
      const shortGrass = { count: grassMesh?.count || 0, height: grassMesh?.scale.y || 0 };
      stadium.dispose();
      return {
        route, selected, passed, fullScreen: [Math.round(fullScreen.width), Math.round(fullScreen.height)],
        snowPoints, snowTracks, rainStreaks, trackMeshPresent: Boolean(tracks), initialBall, changedBall,
        snowLayerVisible, snowRemoved, longGrass, shortGrass
      };
    });

    assert.equal(result.route, 'play');
    assert.deepEqual(result.selected, { weather: 'rain', grassLevel: 'long', ballStyle: 'orange' });
    assert.deepEqual(result.passed, { weather: 'rain', grassLevel: 'long', ballStyle: 'orange', stadium: 11 });
    assert.ok(result.fullScreen[0] >= 1280 && result.fullScreen[1] >= 720, 'the conditions screen fills the viewport');
    assert.ok(result.snowPoints > 100, 'neve cai sobre o campo');
    assert.equal(result.snowTracks, 1, 'carrinho grava marca na neve');
    assert.ok(result.rainStreaks > 500, 'chuva usa riscos animados, não só um rótulo');
    assert.ok(result.trackMeshPresent);
    assert.equal(result.initialBall, 'orange');
    assert.equal(result.changedBall, 'red');
    assert.ok(result.snowLayerVisible, 'neve cobre levemente o gramado');
    assert.ok(result.snowRemoved, 'a camada desaparece ao trocar para chuva');
    assert.ok(result.longGrass.height > result.shortGrass.height);
    assert.ok(result.longGrass.count > result.shortGrass.count);
  } finally {
    await browser.close();
    server.close();
  }
});
