import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { COMPETITIONS, createTournament } from '../xfc-game/src/data/tournament.js';
import { isValidRoomPassword } from '../xfc-game/src/data/online-rooms.js';
import { startXfcServer } from '../xfc-game/serve.mjs';
import { launchOrSkip } from './support/chromium.mjs';

const REFERENCE_FILES = ['home', 'modes', 'pvp', 'competitions', 'ultimate-home', 'training-center', 'settings', 'career'];

test('XFC 27 menu references are packaged at native dimensions', async () => {
  for (const name of REFERENCE_FILES) {
    const image = await readFile(`xfc-game/assets/menus/xfc27/${name}.png`);
    assert.equal(image.readUInt32BE(0), 0x89504e47, `${name} is a PNG`);
    assert.equal(image.readUInt32BE(16), 1672, `${name} keeps the supplied width`);
    assert.equal(image.readUInt32BE(20), 941, `${name} keeps the supplied height`);
  }
});

test('os quatro novos painéis estão ligados a telas funcionais, não a botões decorativos', async () => {
  const [ultimate, training, settings, career] = await Promise.all([
    readFile('xfc-game/src/screens/ultimate-reference.js', 'utf8'),
    readFile('xfc-game/src/screens/training.js', 'utf8'),
    readFile('xfc-game/src/screens/customise.js', 'utf8'),
    readFile('xfc-game/src/screens/career-reference.js', 'utf8')
  ]);
  assert.match(ultimate, /ultimate-home\.png/);
  for (const section of ['squad', 'store', 'objectives', 'events', 'evolution', 'dme']) assert.match(ultimate, new RegExp(`go\\('${section}'\\)`));
  assert.match(training, /training-center/);
  for (const drill of ['free', 'shooting', 'dribble', 'freekick', 'penalty', 'corner', 'keeper', 'team']) assert.match(training, new RegExp(`drill\\('${drill}'\\)`));
  assert.match(settings, /xfc27Screen\('screen--customise','settings'/);
  for (const panel of ['controls', 'video', 'audio', 'gameplay', 'language', 'personalization', 'updates', 'about']) assert.match(settings, new RegExp(`id: '${panel}'`));
  assert.match(career, /assets\/menus\/xfc27\/career\.png/);
  assert.match(career, /Carreira de Jogador/);
  assert.match(career, /Carreira de Técnico/);
});

test('room password accepts 8 to 64 characters after trimming', () => {
  assert.equal(isValidRoomPassword('XFC-primo-2026'), true);
  assert.equal(isValidRoomPassword('  XFC-primo-2026  '), true);
  for (const invalid of ['', '1234567', 'x'.repeat(65), 12345678]) assert.equal(isValidRoomPassword(invalid), false);
});

test('featured Europa League and Sudamericana tournaments have runnable local draws', () => {
  assert.ok(COMPETITIONS.some(item => item.id === 'uefa-europa-league'));
  assert.ok(COMPETITIONS.some(item => item.id === 'conmebol-sudamericana'));
  for (const id of ['uefa-europa-league', 'conmebol-sudamericana']) {
    const tournament = createTournament(id, { random: () => .37 });
    assert.ok(tournament.fixtures.length > 0, `${id} has fixtures`);
    assert.ok(tournament.groups.A.includes(tournament.userTeamId), `${id} puts the selected team in group A`);
    assert.ok(Object.values(tournament.groups).every(group => group.length >= 3), `${id} groups are playable`);
  }
});

test('home, modes, PvP, competitions references and career exception route correctly', { timeout: 120000 }, async t => {
  const { server, url } = await startXfcServer({ port: 0 });
  const browser = await launchOrSkip(t);
  if (!browser) { server.close(); return; }
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.keyboard.press('Enter');
    await page.waitForSelector('.screen--launch');
    await page.locator('.launch__enter').click();
    await page.waitForSelector('.screen--menu');
    assert.equal(await page.locator('.ref-art').getAttribute('src'), 'assets/menus/xfc27/home.png');
    assert.equal(await page.locator('.screen--menu').getAttribute('data-coins'), '1250');

    await page.locator('[data-menu-item="tournament"]').click();
    await page.waitForSelector('.screen--modes');
    assert.equal(await page.locator('.ref-art').getAttribute('src'), 'assets/menus/xfc27/modes.png');
    assert.equal(await page.locator('.screen--modes .xfc27-footer-action').count(), 2,
      'Selecionar e Voltar são áreas separadas no rodapé da referência');
    assert.deepEqual(await page.locator('.modes__option').evaluateAll(items => items.map(item => item.dataset.option)),
      ['pvp', 'missions', 'women', 'challenge']);
    await page.locator('.modes__option[data-option="pvp"]').click();
    await page.waitForSelector('.screen--pvp');
    assert.equal(await page.locator('.ref-art').getAttribute('src'), 'assets/menus/xfc27/pvp.png');
    assert.equal(await page.locator('.screen--pvp .xfc27-footer-action').count(), 2);
    await page.locator('.pvp__option[data-option="custom-room"]').click();
    const password = page.getByLabel('Senha da sala (8 a 64 caracteres)');
    await password.fill('curta');
    await page.getByRole('button', { name: 'Entrar com senha', exact: true }).click();
    assert.match(await page.locator('.xfc27-dialog__status').textContent(), /8 a 64 caracteres/);
    await password.fill('XFC-primo-2026');
    await page.getByRole('button', { name: 'Criar sala com senha', exact: true }).click();
    await page.waitForFunction(() => document.querySelector('.xfc27-room-status')?.textContent === 'Sala protegida', null, { timeout: 10000 });
    assert.match(await page.locator('.xfc27-dialog__status').textContent(), /Compartilhe a senha/);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await page.waitForSelector('.screen--modes');
    await page.keyboard.press('Escape');
    await page.waitForSelector('.screen--menu');

    await page.locator('[data-menu-item="events"]').click();
    await page.waitForSelector('.screen--competitions');
    assert.equal(await page.locator('.ref-art').getAttribute('src'), 'assets/menus/xfc27/competitions.png');
    assert.equal(await page.locator('.competitions__option').count(), 6);
    assert.equal(await page.locator('.screen--competitions .xfc27-footer-action').count(), 2);
    await page.locator('.competitions__option[data-competition="uefa-europa-league"]').click();
    await page.waitForSelector('.screen--competition[data-competition="uefa-europa-league"]');
    assert.equal(await page.locator('.comp__art').count(), 1);
    await page.keyboard.press('Escape');
    await page.waitForSelector('.screen--competitions');
    await page.keyboard.press('Escape');
    await page.waitForSelector('.screen--menu');

    // A entrada de carreira continua usando sua própria tela, não a referência de menu.
    await page.locator('[data-menu-item="career"]').click();
    await page.waitForSelector('.screen--career');
    assert.equal(await page.locator('.ref-art[src="assets/menus/xfc27/home.png"]').count(), 0);
    assert.equal(await page.locator('.career-reference-art').count(), 1);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    server.close();
  }
});
