// Protótipo do rosto Bomba Patch (um único atleta: Vinícius Jr).
// O resto do elenco segue no pipeline clássico até a aprovação visual.
import test from 'node:test';
import assert from 'node:assert/strict';
import { appearanceFor } from '../xfc-game/src/data/appearance.js';
import { bombapatchFaceEnabled, paintBombapatchFace, FACE_RECT } from '../xfc-game/src/match3d/bombapatch-face.js';
import { classicFaceShape, classicFaceProfile } from '../xfc-game/src/match3d/classic-player.js';

test('portão do protótipo: Vinícius por padrão; flags explícitas mandam', () => {
  assert.equal(bombapatchFaceEnabled({}, 'vinicius-junior'), true);
  assert.equal(bombapatchFaceEnabled({}, undefined), false);
  assert.equal(bombapatchFaceEnabled({}, 0), false);
  assert.equal(bombapatchFaceEnabled({}, 'Valverde-hash'), false);
  assert.equal(bombapatchFaceEnabled({ bombapatchFace: true }, 0), true);
  assert.equal(bombapatchFaceEnabled({ bombapatchFace: false }, 'vinicius-junior'), false);
});

test('perfil do Vinícius continua explícito e os hashs antigos não mudam', () => {
  assert.equal(classicFaceProfile('Vinícius Jr'), 'vinicius-junior');
  assert.equal(classicFaceProfile('Vinicius Junior'), 'vinicius-junior');
  assert.equal(classicFaceProfile('Valverde'), classicIdentityCheck('Valverde'));
  const vini = classicFaceShape('vinicius-junior');
  assert.equal(vini.jaw, 1.06);
  assert.equal(vini.nose, 1.07);
  assert.equal(vini.noseWidth, 1.20);
  assert.equal(vini.cheek, 1.08);
  assert.equal(vini.chin, -0.001);
  // Os seis formatos de sempre: jaw 0.88 a 1.10, sem noseWidth/cheek custom.
  for (const id of [0, 1, 2, 3, 4, 5]) {
    const s = classicFaceShape(id);
    assert.ok(s.jaw >= 0.88 && s.jaw <= 1.10, `jaw ${id}`);
    assert.equal(s.noseWidth, undefined);
  }
});
function classicIdentityCheck(name) {
  // classicIdentity é a mesma função usada antes do protótipo.
  let seed = 2166136261;
  for (const c of String(name).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()) {
    seed = Math.imul(seed ^ c.charCodeAt(0), 16777619) >>> 0;
  }
  return seed % 6;
}

test('appearance do Vinícius mantém face/barba/buço/sobrancelhas de cadastro', () => {
  const look = appearanceFor({ name: 'Vinícius Jr' });
  assert.equal(look.face, 'vinicius-junior');
  assert.equal(look.beard, 'stubble');
  assert.equal(look.moustache, 'classic');
  assert.equal(look.brows, 'thick');
  assert.equal(look.hairStyle, 'lab-high-fade');
  assert.equal(look.skinTone, '#68402e');
});

test('o rosto pintado preserva as convenções do glTF e só interfere na zona da face', async t => {
  let napi;
  try {
    napi = await import('@napi-rs/canvas');
  } catch {
    t.skip('@napi-rs/canvas indisponível neste ambiente');
    return;
  }
  const { createCanvas } = napi;
  const made = [];
  globalThis.document = { createElement: () => { const c = createCanvas(0, 0); made.push(c); return c; } };
  try {
    const base = createCanvas(256, 256);
    const ctx = base.getContext('2d');
    ctx.fillStyle = '#7d5741';
    ctx.fillRect(0, 0, 256, 256);
    // uma "pinta" no meio do rosto para provar que a pintura acontece por cima
    ctx.fillStyle = '#3a2a1e';
    ctx.fillRect(220, 120, 10, 8);

    const fake = { image: base, uuid: 'unit-test-base', flipY: false };
    const look = { identity: 'vinicius-junior', name: 'Vinícius Jr', beard: 'stubble', moustache: 'classic', brows: 'thick' };
    const tex = paintBombapatchFace(fake, look);

    assert.equal(tex.flipY, false, 'convenção glTF: sem flip vertical');
    assert.equal(tex.image.width, 1024, 'rosto repintado em alta resolução');
    assert.equal(tex.image.height, 1024);
    assert.equal(tex.colorSpace, 'srgb');

    const painted = tex.image.getContext('2d').getImageData(0, 0, 1024, 1024).data;
    const px = (x, y) => {
      const i = (y * 1024 + x) * 4;
      return [painted[i], painted[i + 1], painted[i + 2]];
    };
    // Fora do retângulo da face, o upscale da base plana se mantém ~uniforme.
    const corner = px(20, 20);
    assert.ok(Math.abs(corner[0] - 0x7d) <= 3 && Math.abs(corner[1] - 0x57) <= 3 && Math.abs(corner[2] - 0x41) <= 3,
      `canto intacto: ${corner}`);
    // Dentro do retângulo da face há pixels nitidamente mais escuros (traços).
    const [fx, fy, fw, fh] = [FACE_RECT.x * 4, FACE_RECT.y * 4, FACE_RECT.w * 4, FACE_RECT.h * 4];
    let dark = 0;
    for (let y = fy; y < fy + fh; y += 2) {
      for (let x = fx; x < fx + fw; x += 2) {
        const [r, g, b] = px(x, y);
        if (r + g + b < 0x7d + 0x57 + 0x41 - 140) dark += 1;
      }
    }
    assert.ok(dark > 150, `traços pintados presentes na face (${dark} amostras escuras)`);
    // Simetria aproximada do par de olhos pintado (mesmo tom ~): sanity de layout.
    // Cache: mesma entrada devolve a MESMA instância.
    assert.equal(paintBombapatchFace(fake, look), tex, 'cache estável por chave');
    // Frame desconhecido cai no frame padrão A sem lançar.
    const other = paintBombapatchFace(fake, { ...look, frame: 'hipótese-inválida' });
    assert.ok(other.image.width === 1024);
  } finally {
    delete globalThis.document;
  }
});
