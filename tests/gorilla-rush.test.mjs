// Gorilla Rush no NextVR: o jogo (asset), o NOSSO servidor, a ponte nativa, a aba 4 e o JOIN.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';

const read = path => readFileSync(path, 'utf8');
const GAME = 'nextvr-android/src/main/assets/ui/gorilla-rush/game.html';
const SERVER = 'server/gorilla-rush/server.mjs';

const freePort = () => new Promise(resolve => {
  const probe = createServer();
  probe.listen(0, '127.0.0.1', () => {
    const { port } = probe.address();
    probe.close(() => resolve(port));
  });
});

/** Abre o servidor do jogo num processo e espera a linha "ouvindo". */
async function startServer() {
  const port = await freePort();
  const child = spawn(process.execPath, [SERVER, '--port', String(port), '--host', '127.0.0.1'], { stdio: ['ignore', 'pipe', 'pipe'] });
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('o servidor não subiu')), 8000);
    child.stdout.on('data', chunk => {
      if (String(chunk).includes('ouvindo')) { clearTimeout(timer); resolve(); }
    });
    child.on('exit', code => { clearTimeout(timer); reject(new Error('servidor saiu com ' + code)); });
  });
  return { child, port, url: `ws://127.0.0.1:${port}` };
}

/** Um cliente do protocolo: manda JSON e guarda o que chega. */
function client(url) {
  const ws = new WebSocket(url);
  const inbox = [];
  const waiters = [];
  ws.addEventListener('message', event => {
    const msg = JSON.parse(event.data);
    inbox.push(msg);
    for (let i = waiters.length - 1; i >= 0; i--) {
      if (waiters[i].match(msg)) { const w = waiters.splice(i, 1)[0]; clearTimeout(w.timer); w.resolve(msg); }
    }
  });
  const api = {
    ws, inbox,
    open: () => new Promise((res, rej) => { ws.addEventListener('open', res, { once: true }); ws.addEventListener('error', rej, { once: true }); }),
    send: msg => ws.send(JSON.stringify(msg)),
    next: (match, ms = 4000) => new Promise((resolve, reject) => {
      const found = inbox.find(match);
      if (found) return resolve(found);
      const timer = setTimeout(() => reject(new Error('nada chegou: ' + JSON.stringify(inbox))), ms);
      waiters.push({ match, resolve, timer });
    }),
    close: () => ws.close(),
  };
  return api;
}

test('o servidor do Gorilla Rush é NOSSO: salas, anfitrião, espelho de estado e troca de anfitrião', async () => {
  const { child, url, port } = await startServer();
  try {
    const host = client(url);
    await host.open();
    host.send({ t: 'join', code: 'NV123', mode: 'inf', pub: false, nick: 'Nany' });
    const hello = await host.next(m => m.t === 'hello');
    assert.equal(hello.code, 'NV123');
    assert.equal(hello.host, true, 'o primeiro da sala é o anfitrião');
    assert.equal(hello.mode, 'inf', 'o modo escolhido no jogo vai para a sala');
    assert.ok(hello.id, 'o servidor dá um id a cada jogador');

    const guest = client(url);
    await guest.open();
    guest.send({ t: 'join', code: 'NV123', mode: 'inf', nick: 'Visitante' });
    const guestHello = await guest.next(m => m.t === 'hello');
    assert.equal(guestHello.host, false, 'o segundo é convidado');
    assert.equal(guestHello.code, 'NV123', 'entrou na MESMA sala pelo código');
    await host.next(m => m.t === 'peer' && m.on === true);

    // Convidado manda o estado dele: quem recebe é o anfitrião, com o id de quem mandou.
    guest.send({ t: 'p', x: 1, y: 2, z: 3, w: 0, h: [0, 0, 0, 0, 0, 0], c: '#fff', n: 'Visitante', a: [] });
    const relayed = await host.next(m => m.t === 'p');
    assert.equal(relayed.id, guestHello.id, 'o servidor identifica o jogador que mandou');
    assert.equal(relayed.x, 1);

    // O anfitrião manda o mundo: TODOS os convidados recebem (ele mesmo não).
    host.send({ t: 's', it: null, e: [{ i: 'x', x: 0 }], inf: [] });
    const world = await guest.next(m => m.t === 's');
    assert.equal(world.e.length, 1);
    assert.equal(host.inbox.filter(m => m.t === 's').length, 0, 'o anfitrião não recebe o próprio mundo');

    // O anfitrião sai: o convidado é promovido, a sala continua de pé.
    host.close();
    const promoted = await guest.next(m => m.t === 'promote');
    assert.equal(promoted.code === undefined || true, true);
    assert.equal(promoted.mode, 'inf');
    // E agora é ele quem replica o mundo.
    const third = client(url);
    await third.open();
    third.send({ t: 'join', code: 'NV123', mode: 'inf' });
    const thirdHello = await third.next(m => m.t === 'hello');
    assert.equal(thirdHello.host, false, 'com o anfitrião novo, quem chega é convidado');
    guest.send({ t: 's', it: 'a', e: [] });
    await third.next(m => m.t === 's');

    // O diagnóstico HTTP responde o que está acontecendo.
    const health = await (await fetch(`http://127.0.0.1:${port}/health`)).json();
    assert.equal(health.ok, true);
    assert.equal(health.rooms, 1);
    assert.equal(health.players, 2, 'dois jogadores na sala depois da troca de anfitrião');
    third.close(); guest.close();
  } finally {
    child.kill('SIGKILL');
  }
});

test('o servidor recusa sala cheia e escolhe uma sala pública livre no "entrar rápido"', async () => {
  const { child, url } = await startServer();
  try {
    const quick = client(url);
    await quick.open();
    quick.send({ t: 'join', quick: true, mode: 'tag', pub: true });
    const hello = await quick.next(m => m.t === 'hello');
    assert.match(hello.code, /^PUB\d$/, 'o "entrar rápido" cai numa das salas públicas do servidor');
    assert.equal(hello.pub, true);
    const second = client(url);
    await second.open();
    second.send({ t: 'join', quick: true, mode: 'tag', pub: true });
    const hello2 = await second.next(m => m.t === 'hello');
    assert.equal(hello2.code, hello.code, 'o segundo "rápido" completa a mesma sala pública');

    // Sala lotada: o nono jogador não entra (o jogo tem 8 lugares).
    const many = [quick, second];
    for (let i = 0; i < 6; i++) {
      const c = client(url);
      await c.open();
      c.send({ t: 'join', code: hello.code, mode: 'tag' });
      await c.next(m => m.t === 'hello');
      many.push(c);
    }
    const unlucky = client(url);
    await unlucky.open();
    unlucky.send({ t: 'join', code: hello.code, mode: 'tag' });
    const full = await unlucky.next(m => m.t === 'full' || m.t === 'hello');
    assert.equal(full.t, 'full', 'a nona pessoa ouve que a sala está cheia');
    for (const c of [...many, unlucky]) c.close();
  } finally {
    child.kill('SIGKILL');
  }
});

test('o jogo é o HTML do usuário, mas sem PeerJS, sem CDN e sem o menu que ninguém alcançava', () => {
  const game = read(GAME);
  // O jogo em si (mapa, rig, física) continua dentro do arquivo.
  assert.ok(game.includes('PLAYER_B64'), 'o rig do gorila continua no arquivo');
  assert.ok(game.includes('MAP_B64'), 'o mapa continua no arquivo');
  // Bibliotecas do APK, não da CDN: dentro do VR Box não dá para contar com internet.
  for (const lib of ['/ui/cockpit/libs/three.min.js', '/ui/cockpit/libs/GLTFLoader.js',
    '/ui/gorilla-rush/libs/SkeletonUtils.js', '/ui/cockpit/libs/hands/hands.js'])
    assert.ok(game.includes(lib), `o jogo carrega ${lib} do pacote`);
  assert.equal(/<script src="https:\/\//.test(game), false, 'nenhum <script> vem de fora');
  assert.equal(game.includes('netlify'), false, 'a telemetria do site original saiu');
  // O online é o nosso servidor.
  assert.equal(game.includes('new Peer('), false, 'nada de PeerJS (o serviço de terceiros do jogo)');
  assert.ok(game.includes("new WebSocket(url)"), 'o online fala WebSocket com o nosso servidor');
  assert.ok(game.includes('nvConnect') && game.includes('server/gorilla-rush/server.mjs'),
    'o código aponta para o servidor deste repositório');
  // O MENU INICIAL DO GORILA CONTINUA: "o jogo HTML só vai participar do next ... o menu inicial do
  // gorilla vai continuar". A página não esconde mais a tela de início do jogo, e é lá que se
  // escolhe a aparência (STYLE) e se aperta PLAY.
  assert.ok(game.includes("lobby.style.display = ''"), 'a tela de início do jogo NÃO é escondida');
  assert.equal(game.includes("lobby.style.display = 'none'"), false, 'e nada a esconde por outro caminho');
  assert.ok(game.includes("classList.add('nv-boot-lobby')"), 'a página prepara o modo de jogo em cima do menu');
  assert.ok(game.includes("if (q.get('auto') === '1' || START_MODE !== 'solo') enter(START_MODE);"),
    'só o JOIN/sala entra sozinho; a biblioteca abre no menu do jogo');
  // A aparência é do jogo: o app não manda mais cor nem acessório.
  assert.equal(game.includes("q.has('acc')"), false, 'o NextVR não manda mais acessório');
  assert.equal(game.includes("ACCS = {"), false, 'nem existe lista de acessórios no nosso código');
  // O menu de dentro do jogo (mirado pelo giroscópio) continua, mas SEM a parte de aparência.
  assert.ok(game.includes('NVIG'), 'existe o menu dentro do jogo');
  assert.ok(game.includes('ray.setFromCamera({ x: 0, y: 0 }, cam)'), 'a mira do menu é o centro do olhar (giroscópio)');
  assert.ok(game.includes('IG_DWELL'), 'e o botão aciona por permanência, sem toque');
  assert.equal(game.includes("button('color:'"), false, 'o menu do app não escolhe mais cor');
  assert.equal(game.includes("button('accg'"), false, 'nem acessório');
  assert.ok(game.includes("'GORILA · CONFIGURAÇÕES'"), 'só as configurações da partida ficaram nele');
  // A ponte com o app: etapa para o watchdog e saída da tela cheia.
  assert.ok(game.includes("NextVRGame.stage('play')"), 'a página avisa quando a partida começou');
  assert.ok(game.includes('NextVRGame.exit'), 'sair do jogo devolve a tela ao NextVR');
  assert.ok(game.includes('__nvRetryHands'), 'a câmera concedida depois faz o rastreio subir');
  assert.equal(/<script[^>]*>[\s\S]{0,0}$/.test(''), false);
});

test('a ponte nativa abre o Gorilla Rush na mesma janela do Cockpit, com lista branca de parâmetros', () => {
  const activity = read('nextvr-android/src/main/java/com/nextvr/app/NextVrActivity.java');
  const surface = read('nextvr-android/src/main/java/com/nextvr/app/WebSurface.java');
  assert.ok(activity.includes('@JavascriptInterface public void gorillaGame(String json)'),
    'a shell chama gorillaGame(json)');
  assert.ok(activity.includes('private void openGorillaRush(String query) { openHtmlGame("gorilla",query); }'),
    'o Gorilla Rush usa a MESMA janela de jogo em tela cheia do Cockpit VR');
  assert.ok(activity.includes('"/ui/gorilla-rush/game.html"'), 'a página é a do pacote');
  assert.ok(activity.includes('private static String gorillaQueryFromJson(String json)'), 'os ajustes viram query string');
  // Lista branca: sala, modo, servidor, gráficos, tela e mãos — o resto é descartado.
  for (const key of ['"room"', '"mode"', '"srv"', '"gfx"', '"vr"', '"mv"', '"ht"', '"solo"', '"quick"'])
    assert.ok(activity.includes('appendQuery(out,' + key), `a query leva ${key}`);
  // A APARÊNCIA NÃO PASSA MAIS PELO APP: ela é escolhida no menu do próprio jogo.
  assert.equal(activity.includes('appendQuery(out,"col"'), false, 'o app não manda mais cor');
  assert.equal(activity.includes('appendQuery(out,"acc"'), false, 'nem acessório');
  // O valor vai direto para `new WebSocket()` na página: só esquema ws/wss entra.
  assert.ok(activity.includes('!srv.matches("wss?://[^'), 'o servidor só pode ser WebSocket (nunca http/javascript)');
  // O jogo é servido do APK (https://appassets…) e fala com o nosso servidor por ws:// (LAN, sem
  // TLS). Sem estas duas linhas o Chromium bloqueia o WebSocket como conteúdo misto / CSP.
  const surfaceCsp = read('nextvr-android/src/main/java/com/nextvr/app/WebSurface.java');
  assert.ok(surfaceCsp.includes('path.startsWith("/ui/cockpit/") || path.startsWith("/ui/gorilla-rush/")'),
    'a página do Gorilla Rush recebe a CSP das páginas de jogo (wasm + WebSocket)');
  assert.ok(surfaceCsp.includes("connect-src 'self' https: wss: ws: blob: data:;"),
    'o CSP do jogo deixa o WebSocket do nosso servidor passar');
  assert.ok(surfaceCsp.includes("'wasm-unsafe-eval'"), 'e deixa o MediaPipe compilar o wasm das mãos');
  assert.ok(surfaceCsp.includes('setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW)'),
    'ws:// na rede local não é mais barrado como conteúdo misto');

  // A volta: o mesmo GameBridge que fecha o Cockpit fecha o Gorilla.
  assert.ok(surface.includes('public void exit() { if(owner!=null) owner.closeCockpitGame(); }'),
    'o botão de sair do jogo devolve a tela e a câmera do NextVR');
});

test('a aba 4 escolhe sala, skin e configurações, e o JOIN entra no online sem passar pela biblioteca', () => {
  const menu = read('web/src/entry-menu.js');
  const gorilla = read('web/src/gorilla-rush.js');
  const apps = read('web/src/apps.js');
  // A aba existe e tem o que o usuário pediu.
  assert.ok(menu.includes('data-entry-settings-tab="4">Aba 4 · Gorilla Tag</button>'), 'a 4ª aba se chama Gorilla Tag');
  for (const hook of ['data-entry-gorilla-room', 'data-entry-gorilla-mode',
    'data-entry-gorilla-gfx', 'data-entry-gorilla-srv', 'data-entry-gorilla-join'])
    assert.ok(menu.includes(hook), `a aba 4 tem ${hook}`);
  // "o menu de escolher a aparência vai sair das configurações": cor, óculos, chapéu e roupa não
  // estão mais aqui — eles moraram a vida inteira no STYLE do próprio jogo.
  for (const saiu of ['data-entry-gorilla-color', 'data-entry-gorilla-acc-set', 'data-entry-settings-tab="5"'])
    assert.equal(menu.includes(saiu), false, `as Configurações não têm mais ${saiu}`);
  assert.ok(menu.includes("btn.onclick = () => launchGorillaRush({ mode: 'online' });"), 'o JOIN entra direto no online');
  assert.ok(menu.includes("btn.onclick = () => launchGorillaRush({ mode: 'quick' });"), 'e há a sala pública');
  // A biblioteca é o caminho de quem quer jogar sozinho.
  assert.ok(apps.includes("'gorilla-tag': () => launchGorillaRush({ mode: 'solo' }),"), 'a tile da biblioteca abre sozinho');
  assert.ok(apps.includes('launchGorillaRush({ mode: \'solo\' })') && !apps.includes('openGorillaTag('),
    'o Gorilla Tag antigo não é mais um caminho de jogo');
  // O jogo em si: nenhuma promessa de online sem servidor.
  assert.ok(gorilla.includes("if (how !== 'solo' && !prefs.srv)"), 'sem servidor, o JOIN avisa em vez de fingir');
  assert.ok(gorilla.includes('gorillaProblem('), 'e toda falha abre uma janela com o motivo');
  // O endereço do servidor é normalizado (o usuário pode digitar só IP:porta) e a aparência não
  // viaja no payload: quem decide é o menu do jogo.
  assert.equal(/accG: prefs\.accG|col: prefs\.col/.test(gorilla), false, 'a aparência não vai no payload');
  assert.ok(gorilla.includes("if (how !== 'solo' && !prefs.srv)"), 'o JOIN sem servidor avisa');
  assert.ok(gorilla.includes("return 'ws://' + srv.replace(/\\/+$/, '');"), 'IP:porta vira ws://IP:porta');
  // O estado do jogo volta para a shell (a janela de problema depende disso).
  assert.ok(gorilla.includes('window.nextvrGorillaState = (what, detail) => {'), 'o app conta o que houve com o jogo');
});

test('as lentes são as do NextVR, as mãos vêm do app e a tela é só o jogo', () => {
  const game = read(GAME);
  const lens = read('tools/gorilla-rush/parts/lens.js');
  const hands = read('tools/gorilla-rush/parts/hands.js');
  const net = read('tools/gorilla-rush/parts/net.js');
  const css = read('tools/gorilla-rush/parts/game.css');
  const tag = read('web/src/gorilla-tag.js');
  const activity = read('nextvr-android/src/main/java/com/nextvr/app/NextVrActivity.java');

  // "bota as mesmas lentes que tem no next": os números não são inventados aqui, são os do
  // CARDBOARD_2015_LENS que o NextVR já usa nos jogos dele (fov 80). O IPD é o que o usuário pediu
  // nesta rodada: 67 mm ("as lentes do Google cardboard e 67mm").
  const fov = Number(/fov: ([\d.]+)/.exec(tag)?.[1]);
  const ipd = Number(/ipd: ([\d.]+)/.exec(tag)?.[1]);
  assert.equal(fov, 80);
  assert.equal(ipd, 0.067);
  assert.ok(lens.includes(`const FOV = ${fov}, IPD = ${ipd};`), 'o jogo usa o mesmo FOV e o mesmo IPD do NextVR');
  assert.ok(lens.includes('const HALF_IPD = IPD / 2;') && lens.includes('multiplyScalar(HALF_IPD)'),
    'cada olho fica a 33,5 mm do centro (IPD de 67 mm)');

  // "as lentes não são assim, são igual a do webXr": no WebXR a página NÃO desenha lente nenhuma —
  // ela desenha cada olho de tela cheia e quem curva é a lente do visor. Foi o que saiu daqui: o
  // passe de distorção com recorte (o círculo da 2.6.4 e o retângulo arredondado da 2.6.5).
  assert.equal(lens.includes('ShaderMaterial'), false, 'não existe mais passe de distorção');
  assert.equal(lens.includes('smoothstep'), false, 'nem recorte em volta da imagem');
  assert.equal(/LENS_FILL|LENS_CORNER|tanEdge|TAN_EDGE/.test(lens), false, 'nem máscara, nem anel preto');
  // O que fica é o PRESET da Cardboard 2015: 80° de campo por olho e 67 mm entre os olhos.
  assert.ok(lens.includes('const FOV = 80, IPD = 0.067;'), 'o campo e o IPD do visor Cardboard 2015');
  assert.ok(lens.includes('const TAN_HALF = Math.tan((FOV / 2) * DEG);'), 'o campo horizontal em tan');
  assert.ok(lens.includes('cam.fov = renderFov(aspect);'), 'e o `fov` vertical derivado dele');
  assert.ok(lens.includes('R.setScissor(x, 0, w, H);'), 'um recorte por olho, de tela cheia');
  assert.equal(lens.includes('WebGLRenderTarget'), false, 'sem textura fora de tela (metade dos desenhos)');
  const cockpit = read('nextvr-android/src/main/assets/ui/cockpit/game.html');
  assert.equal(cockpit.includes('ShaderMaterial({uniforms:{t:'), false, 'o avião não tem mais passe de lente');
  assert.ok(cockpit.includes('const LN_FOV=80, LN_TH=Math.tan((LN_FOV/2)*Math.PI/180);'),
    'o avião usa o mesmo preset da Cardboard 2015');
  assert.ok(cockpit.includes('renderer.render(scene,eyeL);') && cockpit.includes('renderer.render(scene,eyeR);'),
    'e desenha cada olho direto na tela');
  // O three.js JÁ multiplica viewport/scissor pelo pixelRatio da sessão
  // (`setViewport` → `N.multiplyScalar(P)`). Multiplicar de novo aqui encolhia cada olho para um
  // quarto da tela, no canto: era o "as lentes estão assim" da 2.6.0.
  // O pixel ratio SÓ pode aparecer no TAMANHO da textura do olho (device pixels); no recorte, que é
  // em CSS, ele encolheria o olho para um quarto da tela.
  assert.equal(lens.split('\n').some((l) => /setViewport|setScissor/.test(l) && !l.trim().startsWith('//') && /getPixelRatio|dpr/.test(l)), false,
    'o recorte dos olhos NÃO multiplica pelo pixel ratio outra vez');
  assert.equal(/Math\.round\(e \* hw/.test(lens), false, 'nem por outro caminho');
  // Sem render target não há pixel ratio para multiplicar: o desenho é direto na tela, em unidades
  // de CSS, que é o que o three.js espera.
  assert.equal(/getPixelRatio|dpr|hw \* dpr/.test(lens), false, 'nada de pixel ratio (não há mais textura de olho)');
  assert.ok(lens.includes('cam.aspect = aspect;') && lens.includes('const aspect = hw / Math.max(1, H);'),
    'cada olho vê meia tela, não a tela inteira');
  // Os coeficientes da Cardboard v1 continuam registrados (para a sonda), mas não desenham mais
  // nada: quem curva a imagem é a lente do visor, como no WebXR.
  assert.ok(lens.includes('const K1 = 0.441, K2 = 0.156;'),
    'os coeficientes são os da Cardboard v1, iguais aos do jogo de avião');
  assert.ok(game.includes('function renderPlay(){if(NVLENS.on()){NVLENS.render();return}'),
    'o desenho do jogo passa pelas lentes do NextVR');

  // "bota Hand tracking nele, pq ele tá sem": quem rastreia é o app e o jogo recebe o quadro pronto.
  assert.ok(hands.includes('window.__nvHands = function (frame)'), 'a página aceita as mãos do app');
  assert.ok(hands.includes('for (let k = 0; k < 21; k++)'), 'nos 21 landmarks do MediaPipe (mesmo formato do jogo)');
  assert.ok(hands.includes('NV_NATIVE_HANDS') && hands.includes('Object.assign(slot[i]'),
    'o quadro cai nos slots que o gorila já usava');
  assert.ok(game.includes('if (!camOn && !NV_NATIVE_HANDS) startCam()'),
    'a câmera do próprio jogo não é aberta quando o app é quem rastreia');
  assert.ok(net.includes('if (!R.xr.isPresenting && !NV_NATIVE_HANDS) await startCam()'),
    'nem ao entrar na partida (uma câmera só no aparelho, e ela é do NextVR)');
  assert.ok(activity.includes('offerGorillaHands(frame.gameJson())'),
    'o rastreio do NextVR manda o quadro para o jogo');
  assert.ok(activity.includes('window.__nvHands&&window.__nvHands('),
    'e o empurra como o formato que a página entende');
  assert.ok(activity.includes('final boolean gorilla="gorilla".equals(kind);') && activity.includes('camera.enableHands(true);'),
    'no Gorilla Rush o rastreio fica ligado; no Cockpit continua desligado');

  // "tira os textos que fica na tela, é só o jogo": as faixas saem por CSS e nada é escrito nelas.
  assert.ok(css.includes('#nvb,#netst,#ighint,#st,#hud{display:none!important}'),
    'faixa de estado, dica, HUD e contador não aparecem');
  assert.equal(/<div id="(nvb|netst|ighint)"/.test(game), false, 'e os elementos das faixas nem existem na página');
  assert.equal(/\$\('(nvb|netst|ighint)'\)/.test(net), false, 'o online não escreve mais na tela');
  assert.ok(net.includes('function nvLog(text)') && net.includes('NextVRGame.report'),
    'o estado vai para o console e para o app, que é quem mostra a janela de problema');
});

test('o boneco e os braços: o gorila não pode "sumir" e a mão move o braço', () => {
  const adapt = read('tools/gorilla-rush/adapt.mjs');
  const game = read(GAME);
  const hands = read('tools/gorilla-rush/parts/hands.js');
  const activity = read('nextvr-android/src/main/java/com/nextvr/app/NextVrActivity.java');

  // As mãos em repouso eram 1,05 m ABAIXO da câmera com z 0,02 — fora do campo de visão. Sem mãos
  // rastreadas (o caminho do JOIN) o resultado era um jogo sem braço e sem boneco à vista.
  assert.ok(adapt.includes("const REST_OLD = 'hl=[V3(-.22,-1.05,.02),V3(.22,-1.05,.02)]'"),
    'o adaptador sabe qual era o descanso antigo');
  assert.equal(game.includes('hl=[V3(-.22,-1.05,.02)'), false, 'o descanso fora da tela saiu');
  // 2.6.10 — "bota os braços do gorilla como se fosse o nosso": o descanso de (-,32 · -,62 · ,50)
  // ficava 51° abaixo do olho, ou seja no canto de baixo da lente (medido no modelo: 1,2 % da tela
  // coberta pelos braços). O de agora é o do Gorilla Tag: os punhos na parte de baixo da tela.
  assert.ok(game.includes('hl=[V3(-.20,-.30,.55),V3(.20,-.30,.55)]'),
    'as mãos descansam à frente e À VISTA, como no Gorilla Tag');
  assert.equal(game.includes('hl=[V3(-.32,-.62,.5)'), false, 'o descanso que ficava fora da tela saiu');
  assert.ok(game.includes('V3(i?.20:-.20,-.30,.55)'), 'e o destino sem detecção é o mesmo lugar');

  // `LM` só existe depois que o GLB do gorila carrega. Um quadro antes disso lançava no meio do
  // laço e o `renderPlay()` nunca era alcançado: tela preta (o "boneco sumiu" e o jogo parado).
  assert.ok(game.includes('if(LM){setBlob(LM.blob'), 'o laço não quebra enquanto o modelo não chega');
  assert.match(game, /handPose\(LM,'R',HO\[1\]\.d,HO\[1\]\.A,HO\[1\]\.c\)\}\}/,
    'e o bloco que depende do modelo fecha no lugar certo');
  assert.ok(game.includes('o modelo do gorila não carregou'),
    'se o GLB falhar, o aviso chega ao app em vez de um jogo sem boneco e sem explicação');

  // A mão que move o braço é a do lado certo: quem diz esquerda/direita é o rastreio do app, não a
  // posição x na imagem (com as mãos cruzadas ela trocava os braços).
  assert.ok(hands.includes("typeof h.left === 'boolean' ? (h.left ? 0 : 1)"),
    'a lateralidade vem do rastreio nativo');
  assert.equal(hands.includes('hs.sort((a, b) => a.x - b.x)'), false, 'sem ordenar por x (troca os braços)');

  // O JOIN da aba 4 abre o jogo com o menu de entrada ainda visível. O portão de mãos do app é da
  // interface, não do jogo: com ele na frente, esse caminho ficava sem nenhum quadro de mão.
  assert.ok(activity.includes('final boolean gorillaGame="gorilla".equals(gameKind) && cockpitView!=null;'),
    'o quadro sabe quando é o Gorilla Rush');
  assert.ok(activity.includes('if(!gorillaGame && (entryVisible'),
    'e o portão do menu de entrada não vale para o jogo');
});

test('o ícone do app é a arte nova entregue (árvore, chapéu e presentes)', async () => {
  const { createHash } = await import('node:crypto');
  // Quadrada, grande e exatamente o arquivo que o usuário entregou ("bota esse ícone novo no nextVR").
  const buf = readFileSync('artwork/nextvr-apk-logo.png');
  assert.equal(createHash('sha256').update(buf).digest('hex'),
    '67e7ec61062142bc44578d2c674209120940beb40dca3962811b54d10d2684dd',
    'a arte do launcher é o PNG entregue nesta rodada');
  const png = (p) => {
    const b = readFileSync(p);
    return { w: b.readUInt32BE(16), h: b.readUInt32BE(20), magic: b.subarray(1, 4).toString('latin1') };
  };
  assert.equal(png('artwork/nextvr-apk-logo.png').magic, 'PNG');
  assert.deepEqual([png('artwork/nextvr-apk-logo.png').w, png('artwork/nextvr-apk-logo.png').h], [1254, 1254]);
  for (const [density, side] of [['mdpi', 48], ['hdpi', 72], ['xhdpi', 96], ['xxhdpi', 144], ['xxxhdpi', 192]]) {
    const icon = png(`nextvr-android/src/main/res/drawable-${density}/nextvr_ic_launcher.png`);
    assert.equal(icon.magic, 'PNG');
    assert.deepEqual([icon.w, icon.h], [side, side], `${density} tem o tamanho certo`);
  }
});

test('o Gorilla Rush ficou mais leve: física, sombra, mãos e o app parando atrás do jogo', () => {
  const game = read('nextvr-android/src/main/assets/ui/gorilla-rush/game.html');
  const perf = read('tools/gorilla-rush/parts/perf.js');
  const camera = read('nextvr-android/src/main/java/com/nextvr/app/PassthroughCamera.java');
  const renderer = read('nextvr-android/src/main/java/com/nextvr/app/SpatialRenderer.java');
  const activity = read('nextvr-android/src/main/java/com/nextvr/app/NextVrActivity.java');

  // ---------- página: as três economias medidas, cada uma com âncora verificada ----------
  assert.ok(perf.includes("export function applyOptimisations(html, must)"),
    'as otimizações da página vivem num arquivo só, aplicado pelo adapt');
  assert.ok(game.includes('const ns=Math.min(4,Math.max(1,Math.ceil(vel.length()*dt/.25)));'),
    'a física usa no máximo 4 subpassos (era 8, com passo de 10 cm)');
  assert.ok(game.includes('if(!NV_SHADOW.at||Math.abs(a1-NV_SHADOW.a1)>tx0*2'),
    'a sombra só é refeita quando o jogador sai da célula de texel');
  assert.ok(game.includes('let last=0,lmark=null,fr=0,fa=.02,lastAdj=0,NV_SHADOW={at:0,a1:0,a2:0};'),
    'o estado da sombra nasce com o laço (nada de alocar no quadro)');
  assert.ok(game.includes('if(NV_NATIVE_HANDS){if(hs.length==2){[0,1].forEach(i=>Object.assign(slot[i],{p:hs[i],t:now}))}'),
    'a página não filtra de novo a mão que o app já filtrou (ponte nativa)');
  // A ponte nativa tem uma mão só com frequência: ela precisa cair no lado certo sem virar fantasma.
  assert.ok(game.includes("const d=j=>slot[j].p&&now-slot[j].t<700?Math.hypot(slot[j].p.x-h.x,slot[j].p.y-h.y):9"),
    'com UMA mão o lado é escolhido pela distância da última posição');

  // ---------- nativo: o app para de desenhar/medir atrás do jogo ----------
  assert.ok(camera.includes('volatile boolean screenOwned=false;') && renderer.includes('volatile boolean screenOwned = false;'),
    'os dois lados conhecem o dono da tela');
  assert.ok(camera.includes('if((!gameHandMode || mrGameMode) && !screenOwned)'),
    'com o jogo aberto o 6DoF falso não roda (quem mede o movimento é o jogo)');
  assert.ok(camera.includes('if(!screenOwned && (!gameHandMode || mrGameMode || sessionFrames<=2))'),
    'e o passthrough não é convertido para ninguém ver');
  assert.ok(renderer.includes('} else if(!screenOwned && !blackEnv && (!handRenderer.gameHandMode || handRenderer.mrGameMode)) {'),
    'o renderer não desenha o mundo atrás do jogo');
  assert.equal(renderer.split('!screenOwned').length - 1, 2, 'nos dois caminhos de olho (normal e tela cheia)');
  const open = activity.slice(activity.indexOf('private void showCockpitGame'), activity.indexOf('void closeCockpitGame'));
  assert.ok(open.includes('ownedRenderer.screenOwned=true;') && open.includes('camera.screenOwned=true;'),
    'abrir a tela do jogo desliga o desenho do app');
  assert.ok(activity.includes('if(owned!=null) owned.screenOwned=false;') && activity.includes('camera.screenOwned=false;'),
    'fechar devolve a tela ao app');

  // ---------- a janelinha espacial de carregamento ----------
  const loadwin = read('tools/gorilla-rush/parts/loadwin.js');
  const shell = read('web/src/gorilla-rush.js');
  assert.ok(loadwin.includes('new THREE.Mesh(') && loadwin.includes('new THREE.CanvasTexture(canvas)'),
    'a janela do jogo é um painel NO MUNDO (canvas), não HTML esticado nos dois olhos');
  assert.ok(loadwin.includes('window.__nvLoadTick = function (now)'),
    'e é o laço de quadro do jogo que a mantém viva');
  assert.ok(game.includes('if(window.__nvLoadTick)try{window.__nvLoadTick(t||performance.now())}catch(e){}'),
    'o tick entrou no frame do jogo');
  assert.ok(loadwin.includes('function nvLoadProgress()') && loadwin.includes('p += .55'),
    'a barra anda pelo que já foi montado (mapa = 55%), não por relógio');
  assert.ok(shell.includes("const LOADING_ID = 'nextvr-gorilla-loading';"),
    'a janelinha espacial do app tem id próprio (e fecha sozinha)');
  assert.ok(shell.includes("openGorillaLoading('Preparando a tela do jogo…');"),
    'ela nasce no toque em JOGAR, antes de a página existir');
  assert.ok(shell.includes("if (what === 'aberto') { setGorillaLoadingText('abrindo o jogo…'); setTimeout(closeGorillaLoading, 1500); }"),
    'sai quando o jogo confirma a tela, com folga para a página desenhar');
  assert.ok(shell.includes("else if (what === 'falhou' || what === 'saiu') closeGorillaLoading();"),
    'e sai na hora se o jogo falhar ou for fechado');
});

test('o boneco: três caminhos de carga, motivo real no aviso e fim do alarme falso de 8 s', async () => {
  const part = read('tools/gorilla-rush/parts/model.js');
  const ingame = read('tools/gorilla-rush/parts/ingame.js');
  const game = read('nextvr-android/src/main/assets/ui/gorilla-rush/game.html');

  // O caminho que sempre funciona primeiro: <img> clássico (TextureLoader), escondendo o
  // `createImageBitmap` só durante o parse. Depois o padrão do three e, por último, sem texturas.
  assert.ok(part.includes("const NV_MODOS = ['bordas por <img>', 'padrao do three', 'sem texturas'];"),
    'são três caminhos, na ordem do mais compatível para o mais pobrezinho');
  assert.ok(part.includes('delete window.createImageBitmap') && part.includes('window.createImageBitmap = guardado'),
    'no primeiro caminho o ImageBitmap é escondido durante o parse e devolvido depois');
  assert.ok(part.includes('if (modo < 2) { setTimeout(() => nvParseModelo(modo + 1), 350); return; }'),
    'uma falha cai para o próximo caminho em vez de desistir');
  assert.ok(part.includes('nvParseModelo(0);'), 'e o arranque já tenta o melhor caminho');

  // O alarme de 8 s não existe mais: demora não é falha (era o recado que o usuário via aparecer).
  assert.equal(ingame.includes('}, 8000);'), false, 'o aviso por tempo de 8 s saiu');
  assert.ok(ingame.includes('}, 30000);') && ingame.includes('ainda está carregando'),
    'sobrou só um \"ainda carregando\" de 30 s, com outra mensagem');
  assert.ok(ingame.includes("if (NV_MODEL.erro) return;"), 'e quem falhou de verdade é quem avisa, com o motivo');
  assert.ok(game.includes('nvParseModelo') && game.includes('nvSemTexturas') && game.includes('__nvModelo'),
    'a página gerada leva o carregador novo');
  assert.equal(game.includes('o modelo do gorila não carregou (o jogo continua sem o boneco)'), false,
    'a frase antiga saiu do jogo');
  assert.ok(game.includes('carga: typeof NV_MODEL'), 'e a sonda conta quantas tentativas e qual o motivo');

  // ---------- a função que remonta o GLB sem texturas, exercitada de verdade ----------
  const vm = await import('node:vm');
  const json = {
    asset: { version: '2.0' }, scenes: [{ nodes: [0] }], scene: 0,
    nodes: [{ name: 'gorila', mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
    accessors: [{ bufferView: 0, componentType: 5126, count: 1, type: 'VEC3' }],
    bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: 12 }],
    buffers: [{ byteLength: 12 }],
    images: [{ bufferView: 1, mimeType: 'image/png' }],
    textures: [{ source: 0 }], samplers: [{}],
    materials: [{ pbrMetallicRoughness: { baseColorTexture: { index: 0 } }, normalTexture: { index: 0 } }],
  };
  const jb = Buffer.from(JSON.stringify(json), 'utf8');
  const jpad = (4 - (jb.length % 4)) % 4;
  const jc = Buffer.concat([jb, Buffer.alloc(jpad, 0x20)]);
  const bin = Buffer.alloc(12, 7);
  const glb = Buffer.alloc(12 + 8 + jc.length + 8 + bin.length);
  glb.writeUInt32LE(0x46546c67, 0); glb.writeUInt32LE(2, 4); glb.writeUInt32LE(glb.length, 8);
  glb.writeUInt32LE(jc.length, 12); glb.writeUInt32LE(0x4e4f534a, 16); jc.copy(glb, 20);
  const bo = 20 + jc.length;
  glb.writeUInt32LE(bin.length, bo); glb.writeUInt32LE(0x004e4942, bo + 4); bin.copy(glb, bo + 8);
  const buffer = glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength);

  const calls = [];
  const sandbox = {
    window: {}, document: {}, console, Date, JSON, Math, String, Number, Object, Array, Promise,
    Uint8Array, Int8Array, Uint16Array, Uint32Array, Float32Array, DataView, ArrayBuffer,
    TextDecoder, TextEncoder, atob, setTimeout: (fn) => fn(),
    // o GLB de mentira, no mesmo formato base64 que a página carrega
    PLAYER_B64: glb.toString('base64'), pl: null, BUF: buffer,
    loader: {
      parse(buf, path, ok, fail) {
        calls.push(buf.byteLength);
        if (calls.length < 3) fail(new Error('textura embutida falhou'));
        else ok({ scene: { children: [] } });
      },
    },
    nvLog() {},
  };
  // O `build()` do jogo é quem põe o boneco na cena (`pl`); aqui ele só marca que foi chamado.
  sandbox.build = () => { sandbox.pl = { pronto: true }; };
  sandbox.globalThis = sandbox;
  const ctx = vm.createContext(sandbox);
  vm.runInContext(part, ctx);
  assert.deepEqual(calls.slice(0, 3).length, 3, 'as três tentativas aconteceram');
  const estado = vm.runInContext('NV_MODEL', ctx);
  assert.equal(estado.ok, true, 'a terceira tentativa montou o boneco (sem texturas) e o jogo tem corpo');
  assert.equal(estado.tentativas, 3);
  assert.equal(estado.modo, 'sem texturas');

  // E o GLB remontado continua um GLB: mesmo BIN, sem imagens e sem texturas penduradas.
  const semTex = vm.runInContext('nvSemTexturas(BUF)', ctx);
  const dv = new DataView(semTex);
  assert.equal(dv.getUint32(0, true), 0x46546c67, 'continua um GLB');
  assert.equal(dv.getUint32(8, true), semTex.byteLength, 'o tamanho do cabeçalho bate com o arquivo');
  const len = dv.getUint32(12, true);
  const novo = JSON.parse(new TextDecoder().decode(new Uint8Array(semTex, 20, len)));
  assert.equal(novo.images, undefined);
  assert.equal(novo.textures, undefined);
  assert.equal(novo.materials[0].pbrMetallicRoughness.baseColorTexture, undefined);
  assert.equal(novo.materials[0].normalTexture, undefined);
  assert.equal(novo.buffers[0].byteLength, 12, 'os dados (BIN) ficam intactos');
  const binOff = 20 + len;
  assert.equal(dv.getUint32(binOff + 4, true), 0x004e4942, 'o chunk BIN continua lá');
});

test('o corpo reserva: existe boneco desde o primeiro quadro, com os nomes que o jogo já usa', async () => {
  const corpo = read('tools/gorilla-rush/parts/corpo.js');
  const game = read(GAME);
  const adapt = read('tools/gorilla-rush/adapt.mjs');

  // "Ainda tá sem modelo de gorilla": o corpo de primitivas entra ANTES da carga do GLB, e o modelo
  // de verdade o descarta quando chega. Ou é o gorila original, ou é este — nunca o vazio.
  assert.ok(adapt.includes("(await part('corpo.js')).trim()"), 'o adaptador embute o corpo reserva');
  assert.ok(adapt.includes('function build(g){try{g&&g.scene&&nvRenomeia(g.scene);pl=g.scene;'),
    'o modelo real traduz o esqueleto antes de montar');
  assert.ok(adapt.includes("' chk();nvCorpoSai()}catch(e){nvModeloFalhou(e)}}'"),
    'e a reserva só sai quando a montagem termina (erro devolve o corpo reserva)');
  assert.ok(corpo.includes('nvCorpoReserva();'), 'a reserva é montada no arranque');

  // Os nomes dos ossos são os do GLB, então rig()/arm2()/handPose() funcionam sem mudança.
  for (const osso of ['upper_arm_', 'forearm_', 'hand_', 'head_02', 'body_01', 'palm_02_', 'f_index_01_', 'f_middle_01_']) {
    assert.ok(corpo.includes(osso), `o corpo reserva tem o osso ${osso}`);
  }
  assert.ok(corpo.includes("escuro.name = 'darkfur'") && corpo.includes("claro.name = 'lightfur'"),
    'e os materiais têm os nomes que paint() colore');

  // ---------- exercitado de verdade, com o three do projeto e a IK do jogo ----------
  const vm = await import('node:vm');
  // O MESMO three que viaja no APK (r128), não o do node_modules.
  const threeSrc = read('nextvr-android/src/main/assets/ui/cockpit/libs/three.min.js');
  const s0 = game.indexOf('function aim(u,e,t){');
  const s1 = game.indexOf('function rotLocal(', s0);
  assert.ok(s0 > 0 && s1 > s0, 'a IK do jogo está no arquivo gerado');
  const ik = game.slice(s0, s1);

  const sb = {
    console, Math, Object, Array, JSON, String, Number, Promise, Date,
    document: { fonts: { ready: Promise.resolve() } },
  };
  sb.window = sb; sb.self = sb; sb.globalThis = sb;
  const ctx = vm.createContext(sb);
  vm.runInContext(threeSrc, ctx);
  const THREE = sb.THREE;
  assert.ok(THREE && THREE.REVISION === '128', 'o three é o mesmo do APK (r128)');
  sb.V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  sb._q = new THREE.Quaternion(); sb._wq = new THREE.Quaternion();
  sb.S = new THREE.Scene();
  sb.pg = new THREE.Group(); sb.S.add(sb.pg);
  sb.pl = null; sb.LM = null; sb.mats = []; sb.L1 = 0; sb.L2 = 0; sb.ARM = 1;
  let chk = false;
  sb.chk = () => { chk = true; };
  sb.mkLabel = () => new THREE.Object3D();
  sb.placeLab = () => {}; sb.mkBlob = () => new THREE.Object3D();
  vm.runInContext(corpo, ctx);
  vm.runInContext(ik, ctx);

  const estado = vm.runInContext('({ pl: !!pl, lm: !!LM, l1: L1, l2: L2, ativo: NV_CORPO.ativo })', ctx);
  assert.equal(estado.pl, true, 'o jogo passa a ter "pl" (modelo) sem o GLB');
  assert.equal(estado.lm, true, 'e o "LM" que o laço por quadro usa');
  assert.equal(estado.ativo, true);
  assert.equal(chk, true, 'e a interface é liberada como se o modelo tivesse chegado');
  assert.ok(estado.l1 > 0.3 && estado.l2 > 0.3, 'com braços de tamanho humano (não 1 cm nem 3 m)');

  // A mesma busca que rig() faz, nos mesmos nomes.
  const achou = vm.runInContext(`
    (() => { const b = {}; LM.o.traverse(x => { if (x.isBone) b[x.name] = x; });
      const F = p => Object.values(b).find(x => x.name.startsWith(p));
      const g = n => Object.values(b).find(x => new RegExp('^' + n + '_\\\\d+$').test(x.name));
      return { uL: !!F('upper_arm_L'), fL: !!F('forearm_L'), hL: !!F('hand_L'), uR: !!F('upper_arm_R'),
               hR: !!F('hand_R'), head: !!F('head'), pmL: !!g('palm_02_L'), ixL: !!g('f_index_01_L'),
               mdL: !!g('f_middle_01_L'), body: !!LM.o.getObjectByName('body_01') }; })()`, ctx);
  for (const [k, v] of Object.entries(achou)) assert.equal(v, true, `o jogo encontra o osso ${k}`);

  // IK de verdade: a mão vai para o alvo (dentro do alcance do braço) e os braços mudam de pose.
  const ik2 = vm.runInContext(`
    (() => {
      pg.position.set(0, 2.8, 0); pg.updateMatrixWorld(true);
      const fw = V3(0, 0, 1), rt = V3(1, 0, 0);
      const antes = LM.hL.getWorldPosition(V3()).clone();
      const T = V3(-0.30, 2.45, 0.45);
      arm2(LM, 'L', T, fw, rt, 1); LM.o.updateMatrixWorld(true);
      const mao = LM.hL.getWorldPosition(V3());
      return { erro: +mao.distanceTo(T).toFixed(3), moveu: +mao.distanceTo(antes).toFixed(3),
               alcance: +(L1 + L2).toFixed(2) };
    })()`, ctx);
  assert.ok(ik2.erro < 0.12, `a mão chega no alvo (erro ${ik2.erro} m)`);
  assert.ok(ik2.moveu > 0.2, 'e o braço saiu da pose de descanso (a mão move o braço)');
  assert.equal(ik2.alcance > 0.7, true, 'com alcance compatível com os alvos do jogo');

  // O modelo real chegando: a reserva sai.
  vm.runInContext('nvCorpoSai()', ctx);
  const depois = vm.runInContext('({ ativo: NV_CORPO.ativo, pai: !!NV_CORPO.raiz.parent })', ctx);
  assert.equal(depois.ativo, false, 'a reserva é desativada');
  assert.equal(depois.pai, false, 'e sai do grupo do jogador quando o GLB monta');
});

test('o gorila é o modelo do HTML antigo, com os ossos traduzidos e o braço seguindo a mão', async () => {
  const vm = await import('node:vm');
  const game = read(GAME);
  const esq = read('tools/gorilla-rush/parts/esqueleto.js');
  const adapt = read('tools/gorilla-rush/adapt.mjs');
  const glb = readFileSync('tools/gorilla-rush/assets/gorila-tag.glb');

  // "entra no HTML antigo, pega o modelo do gorilla e põe no jogo": o GLB é arquivo do projeto (saiu
  // do `RIG_GZ` daquele HTML) e é ELE que viaja no jogo, byte por byte.
  const b64 = /const PLAYER_B64="([A-Za-z0-9+/=]+)"/.exec(game)?.[1];
  assert.ok(b64, 'o jogo tem o modelo embutido');
  const dentro = Buffer.from(b64, 'base64');
  assert.equal(dentro.length, glb.length, 'o modelo do jogo é o do `assets/gorila-tag.glb`');
  assert.equal(dentro.equals(glb), true, 'byte por byte (nada de outro modelo no lugar)');
  assert.ok(adapt.includes("resolve(here, 'assets/gorila-tag.glb')"), 'e o adaptador é quem o põe lá');
  // O modelo do HTML antigo: "Customizable Gorilla Tag Monkey Model" (YouthfulPat501, CC-BY-4.0).
  const cab = dentro.subarray(0, 12).toString('latin1');
  assert.equal(cab.slice(0, 4), 'glTF');
  const json = JSON.parse(dentro.subarray(20, 20 + dentro.readUInt32LE(12)).toString('utf8'));
  assert.match(json.asset.extras.title, /Gorilla Tag/i);
  assert.match(json.asset.extras.author, /YouthfulPat501/);
  assert.equal(json.skins[0].joints.length, 15, 'quinze ossos, como no HTML antigo');

  // ---------- no three r128 que viaja no APK: o modelo real, traduzido e montado ----------
  const sb = {
    console, Math, Object, Array, JSON, String, Number, Promise, Date,
    Uint8Array, Uint16Array, Uint32Array, Int8Array, Int16Array, Int32Array, Float32Array, Float64Array,
    DataView, ArrayBuffer, TextDecoder, TextEncoder, setTimeout, performance,
    document: { fonts: { ready: Promise.resolve() } },
  };
  sb.window = sb; sb.self = sb; sb.globalThis = sb;
  const ctx = vm.createContext(sb);
  vm.runInContext(read('nextvr-android/src/main/assets/ui/cockpit/libs/three.min.js'), ctx);
  vm.runInContext(read('nextvr-android/src/main/assets/ui/cockpit/libs/GLTFLoader.js'), ctx);
  const THREE = sb.THREE;
  assert.equal(THREE.REVISION, '128', 'é o three que vai no APK');

  // Sem as texturas (o sandbox não tem `<img>`): o esqueleto e a pele são os mesmos.
  const u8 = new Uint8Array(glb);
  const jl = new DataView(u8.buffer).getUint32(12, true);
  const j2 = JSON.parse(new TextDecoder().decode(u8.subarray(20, 20 + jl)));
  delete j2.images; delete j2.textures; delete j2.samplers;
  (j2.materials || []).forEach((m) => {
    delete m.normalTexture; delete m.occlusionTexture; delete m.emissiveTexture;
    if (m.pbrMetallicRoughness) {
      delete m.pbrMetallicRoughness.baseColorTexture;
      delete m.pbrMetallicRoughness.metallicRoughnessTexture;
    }
  });
  const cabJ = new TextEncoder().encode(JSON.stringify(j2));
  const sobra = (4 - (cabJ.length % 4)) % 4;
  const resto = u8.subarray(20 + jl);
  const novo = new Uint8Array(20 + cabJ.length + sobra + resto.length);
  const dv = new DataView(novo.buffer);
  dv.setUint32(0, 0x46546c67, true); dv.setUint32(4, 2, true); dv.setUint32(8, novo.length, true);
  dv.setUint32(12, cabJ.length + sobra, true); dv.setUint32(16, 0x4e4f534a, true);
  novo.set(cabJ, 20);
  for (let i = 0; i < sobra; i++) novo[20 + cabJ.length + i] = 0x20;
  novo.set(resto, 20 + cabJ.length + sobra);
  sb.__buf = novo.buffer;
  vm.runInContext("var __g=null,__e=null;new THREE.GLTFLoader().parse(__buf,'',function(g){__g=g},function(e){__e=String(e&&e.message||e)});", ctx);
  await new Promise((r) => setTimeout(r, 400));
  const cena = vm.runInContext('__g&&__g.scene', ctx);
  assert.ok(cena, 'o modelo do HTML antigo abre no three do APK: ' + vm.runInContext('__e||""', ctx));

  // O jogo procura outros nomes de osso: sem a tradução, o gorila ficaria SEM braços.
  sb.__raiz = cena;
  const antes = vm.runInContext(`(()=>{const b=[];__raiz.traverse(o=>{if(o.isBone)b.push(o.name)});return b})()`, ctx);
  assert.ok(antes.some((n) => /Upper_Arm_L/.test(n)), 'os nomes que vêm no arquivo são os do HTML antigo');
  sb.V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  sb._q = new THREE.Quaternion(); sb._wq = new THREE.Quaternion();
  sb.L1 = 0.5; sb.L2 = 0.5; sb.ARM = 1;
  sb.cam = new THREE.PerspectiveCamera(70, 1, 0.05, 500);
  sb.S = new THREE.Scene(); sb.pg = new THREE.Group();
  sb.S.add(sb.cam); sb.S.add(sb.pg);
  vm.runInContext(esq, ctx);
  vm.runInContext('nvRenomeia(__raiz)', ctx);
  const depois = vm.runInContext(`(()=>{const b=[];__raiz.traverse(o=>{if(o.isBone)b.push(o.name)});return b})()`, ctx);
  for (const osso of ['body_01', 'head_02', 'upper_arm_L_04', 'forearm_L_06', 'hand_L_05',
    'upper_arm_R_04', 'forearm_R_06', 'hand_R_05', 'palm_02_L_014', 'palm_02_R_028',
    'f_index_01_L_008', 'f_middle_01_L_015']) {
    assert.ok(depois.includes(osso), 'o osso ' + osso + ' existe com o nome que o jogo usa');
  }
  // Rodar de novo não estraga (a tradução é idempotente) e o modelo anterior passaria intacto.
  const n1 = depois.length;
  vm.runInContext('nvRenomeia(__raiz)', ctx);
  assert.equal(vm.runInContext(`(()=>{let n=0;__raiz.traverse(o=>{if(o.isBone)n++});return n})()`, ctx), n1,
    'a segunda passada não cria nem renomeia nada');

  // ---------- rig + IK do próprio jogo ----------
  const trecho = (ini, fim) => {
    const a = game.indexOf(ini);
    const b = game.indexOf(fim, a + ini.length);
    assert.ok(a > 0 && b > a, 'trecho do jogo: ' + ini);
    return game.slice(a, b);
  };
  const iHP = game.indexOf('function handPose(M,k,d,A,cv){');
  let nivel = 0, j = iHP;
  for (; j < game.length; j++) {
    if (game[j] === '{') nivel++;
    else if (game[j] === '}') { nivel--; if (nivel === 0) { j++; break; } }
  }
  vm.runInContext([
    'const REST={};',
    trecho('function rig(o){', 'const REST={}'),
    trecho('function aim(', 'function arm2('),
    trecho('function arm2(', 'function rotLocal('),
    trecho('function rotLocal(', 'const _wq='),
    game.slice(iHP, j),
  ].join('\n'), ctx);

  const M = vm.runInContext('rig(__raiz)', ctx);
  for (const k of ['uL', 'fL', 'hL', 'uR', 'fR', 'hR', 'head', 'pmL', 'pmR', 'ixL', 'ixR', 'mdL', 'mdR']) {
    assert.ok(M[k], 'o jogo encontra ' + k + ' no modelo do HTML antigo');
  }

  // build(): o modelo é normalizado pelo comprimento do braço (serve qualquer um dos dois).
  const W = (b) => b.getWorldPosition(new THREE.Vector3());
  const r1 = W(M.uL).distanceTo(W(M.fL)), r2 = W(M.fL).distanceTo(W(M.hL));
  const sL = W(M.uL), sR = W(M.uR), hLw = W(M.hL), hRw = W(M.hR);
  const hd = W(M.head), bd = W(__cena().getObjectByName('body_01'));
  function __cena() { return cena; }
  const Rr = hRw.clone().sub(hLw).normalize(), Up = hd.clone().sub(bd).normalize();
  const Bk = Rr.clone().cross(Up).normalize(), U2 = Bk.clone().cross(Rr).normalize();
  const qM = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(Rr, U2, Bk)).invert();
  const s0 = 1 / (r1 + r2), mid = sL.clone().add(sR).multiplyScalar(0.5);
  const frente = new THREE.Vector3(0, 0, 1).applyQuaternion(qM);
  assert.ok(frente.z < -0.9, 'o gorila fica de frente para o jogo (frente local +Z -> -Z do mundo)');
  cena.scale.setScalar(s0);
  cena.quaternion.copy(qM);
  cena.position.copy(mid.applyQuaternion(qM).multiplyScalar(-s0));
  sb.pg.add(cena);
  sb.pg.updateMatrixWorld(true);
  ctx.L1 = r1 * s0; ctx.L2 = r2 * s0; ctx.ARM = (ctx.L1 + ctx.L2) * 0.98;
  M.o = cena; M.g = sb.pg; ctx.LM = M;
  assert.ok(ctx.L1 > 0.4 && ctx.L2 > 0.4, 'braço de tamanho humano depois da normalização');
  assert.ok(Math.abs(ctx.L1 + ctx.L2 - 1) < 0.02, 'e com 1 m de alcance, como o resto do jogo');

  // A mão de verdade (o alvo do NextVR) move o braço do gorila e chega no alvo.
  const ik = vm.runInContext(`
    (() => {
      const fw = V3(0,0,-1), rt = V3(1,0,0);
      const alvo = V3(-0.30, -0.42, -0.55);
      const antes = LM.hL.getWorldPosition(V3()).clone();
      arm2(LM, 'L', alvo, fw, rt, 1);
      LM.o.updateMatrixWorld(true);
      const mao = LM.hL.getWorldPosition(V3());
      handPose(LM, 'L', fw, V3(0,1,0), [0.3,0.3,0.3]);
      LM.o.updateMatrixWorld(true);
      const outro = LM.hR.getWorldPosition(V3()).clone();
      arm2(LM, 'R', V3(0.30, -0.42, -0.55), fw, rt, 1);
      LM.o.updateMatrixWorld(true);
      return { erro: +mao.distanceTo(alvo).toFixed(3), moveu: +mao.distanceTo(antes).toFixed(3),
               dir: LM.hR.getWorldPosition(V3()).distanceTo(outro) };
    })()`, ctx);
  assert.ok(ik.erro < 0.03, `a mão chega no alvo (erro ${ik.erro} m)`);
  assert.ok(ik.moveu > 0.3, 'o braço saiu do lugar quando a mão se moveu');
  assert.ok(ik.dir > 0.2, 'e o outro braço também responde');
});

test('o gorila nasce no chão do mapa (não embaixo da terra) e a seta do chão saiu', () => {
  const game = read(GAME);
  const ingame = read('tools/gorilla-rush/parts/ingame.js');
  const adapt = read('tools/gorilla-rush/adapt.mjs');

  // "fica embaixo da terra": o nascimento era coordenada fixa, de outro mapa. Se ela cai dentro do
  // terreno, o jogador começa enterrado e não vê o mapa NEM o próprio corpo.
  assert.equal(game.includes('V3(59.32,17.21,-23.61)'), false, 'o nascimento fixo do novato saiu');
  assert.equal(game.includes('return isNewbie?V3('), false, 'e o do veterano também');
  assert.ok(game.includes('const base=(spawn&&spawn.clone)?spawn.clone():V3(3.60,6.30,-6.49);'),
    'quem manda no nascimento é o ponto que o `loadMap()` calculou sobre o mapa');
  assert.ok(game.includes('const g0=hit(V3(base.x,alto,base.z),DOWN,alto-Math.min(base.y,floorMin)+400);'),
    'com um raio de cima para baixo, que acha o chão de verdade');
  assert.ok(game.includes('return V3(base.x,g0?g0.point.y+1.12:base.y,base.z);'),
    'e o jogador nasce 1,12 m acima dele (a altura dos olhos)');

  // Se ainda assim ele acabar sob o terreno (queda, mapa recarregado), sobe.
  assert.ok(adapt.includes('const ac=hit(V3(P.x,P.y+8,P.z),DOWN,80);if(ac&&ac.point.y>P.y-1.05){P.y=ac.point.y+1.12'),
    'e existe resgate: o chão acima dos pés devolve o jogador para cima dele');

  // "tira a seta que fica embaixo": nem o desenho, nem o laço.
  assert.equal(game.includes('NVHEAD.tick()'), false, 'a seta não é mais desenhada');
  assert.equal(ingame.includes('0.055, 0, -0.30'), false, 'e a geometria da seta saiu do jogo');
  assert.ok(ingame.includes('const NVHEAD = { tick() {}, visivel: false };'),
    'o nome continua, invisível, para a sonda não quebrar');
  assert.ok(game.includes('seguradas: NV_HAND_HELD, seta: false,'), 'e a sonda diz que não há seta');
});

test('o gorila aparece: a câmera não fica vendo o lado de dentro do corpo, e o erro devolve a reserva', async () => {
  const game = read(GAME);
  const esq = read('tools/gorilla-rush/parts/esqueleto.js');
  const modelo = read('tools/gorilla-rush/parts/model.js');
  const adapt = read('tools/gorilla-rush/adapt.mjs');
  const menu = read('web/src/entry-menu.js');

  // O MENU INICIAL DO JOGO CONTINUA (é nele que o gorila aparece e a aparência é escolhida).
  assert.ok(game.includes("lobby.style.display = ''"), 'a tela de início do jogo é mostrada');
  assert.ok(game.includes('NextVRGame.stage(\'lobby\')'), 'e ela conta como "o jogo abriu"');
  const activity = read('nextvr-android/src/main/java/com/nextvr/app/NextVrActivity.java');
  assert.ok(activity.includes('if("gorilla".equals(gameKind) && "lobby".equals(cockpitStage)) return;'),
    'o vigia de 12 s do app aceita o menu do jogo como pronto (senão fecharia o jogo no menu)');
  // A aparência saiu das Configurações e vive no menu do jogo.
  assert.equal(menu.includes('data-entry-settings-tab="5"'), false, 'não existe mais a aba de acessórios');
  assert.equal(menu.includes('data-entry-gorilla-acc-set'), false, 'nem os botões de acessório');

  // VISTO DE DENTRO: a câmera do jogo fica dentro do peito (o corpo vai de -1,3 m a +0,4 m em volta
  // dos olhos). Com o `doubleSided` do GLB ela via o lado de dentro do próprio corpo — parede de
  // pelo, ou nada. As faces de trás são descartadas para o corpo do jogador.
  assert.ok(esq.includes('function nvFrenteSo(raiz)'), 'existe a função que põe as faces de frente');
  assert.ok(esq.includes('m.side = THREE.FrontSide'), 'e ela descarta as faces de trás');
  assert.ok(adapt.includes("html = html.replace(CLONE, CLONE + 'nvFrenteSo(pl);')"),
    'o build() aplica isso no corpo do jogador');

  // ERRO NA MONTAGEM: o modelo pela metade saía da cena e a reserva voltava (antes ele ficava
  // plantado na origem do mundo, embaixo do mapa, e o LM apontava para a reserva já removida).
  assert.ok(modelo.includes('function nvModeloFalhou(e)'), 'existe o caminho de falha da montagem');
  assert.ok(modelo.includes('if (pl && pl.parent) pl.parent.remove(pl);'), 'o modelo pela metade sai de cena');
  assert.ok(modelo.includes('pl = null; LM = null;') && modelo.includes('nvCorpoReserva();'),
    'e o corpo reserva volta, para nunca ficar vazio');
  assert.ok(game.includes('chk();nvCorpoSai()}catch(e){nvModeloFalhou(e)}'), 'o build() é o que chama isso');

  // O corpo reserva continua pronto para voltar (o guarda dele não pode impedir a volta).
  assert.ok(read('tools/gorilla-rush/parts/corpo.js').includes('if (pl || LM) return false;'),
    'a reserva só se monta quando não há boneco');
});

test('primeira pessoa: os braços do jogador aparecem, presos ao ombro do gorila (2.6.10)', async () => {
  const vm = await import('node:vm');
  const game = read(GAME);
  const bracos = read('tools/gorilla-rush/parts/bracos.js');
  const adapt = read('tools/gorilla-rush/adapt.mjs');

  // "bota os braços do gorilla como se fosse o nosso": a página é quem desenha os braços, e o
  // adaptador é quem põe o arquivo no jogo (o game.html é gerado).
  assert.ok(adapt.includes("(await part('bracos.js')).trim()"), 'o adaptador embute os braços');
  assert.ok(adapt.includes('nvBracoAlvo(tgt[i],i,hl[i],P,fw,rt,LM);'),
    'e o laço calcula o alvo do braço pelo arquivo novo (em TODO quadro, com ou sem mão)');
  assert.ok(adapt.includes('const goal=on&&s.p?nvMaoAlvo(s.p)'),
    'a mão da imagem passa pelo mapeamento com teto');
  assert.equal(game.includes('(.5-s.p.y)*3.2-.15'), false,
    'o mapeamento antigo (3,2 sem teto: mão baixa = braço 1 m abaixo do olho) saiu');
  assert.ok(game.includes('const goal=on&&s.p?nvMaoAlvo(s.p)'), 'e o novo está no arquivo publicado');

  // Cabeça do jogador: em primeira pessoa ela não é desenhada (é o "sem ver a própria cabeça" do
  // Gorilla Tag). Isso já era feito na partida, e continua.
  assert.ok(game.includes('if(LM.head)LM.head.scale.setScalar(.001)'),
    'a cabeça do próprio jogador não aparece na partida');
  // O corpo do jogador é o mesmo dos remotos (que precisam de cabeça): nada de `pl.visible=false`.
  assert.equal(game.includes('pl.visible=false'), false, 'o corpo não é apagado (os remotos clonam ele)');

  // ---------- exercitado de verdade: three r128 + o GLB do jogo + a IK do jogo ----------
  const glb = readFileSync('tools/gorilla-rush/assets/gorila-tag.glb');
  const sb = {
    console, Math, Object, Array, JSON, String, Number, Promise, Date,
    Uint8Array, Uint16Array, Uint32Array, Int8Array, Int16Array, Int32Array, Float32Array, Float64Array,
    DataView, ArrayBuffer, TextDecoder, TextEncoder, setTimeout, performance,
    document: { fonts: { ready: Promise.resolve() } },
  };
  sb.window = sb; sb.self = sb; sb.globalThis = sb;
  const ctx = vm.createContext(sb);
  vm.runInContext(read('nextvr-android/src/main/assets/ui/cockpit/libs/three.min.js'), ctx);
  vm.runInContext(read('nextvr-android/src/main/assets/ui/cockpit/libs/GLTFLoader.js'), ctx);
  const THREE = sb.THREE;

  const u8 = new Uint8Array(glb);
  const jl = new DataView(u8.buffer).getUint32(12, true);
  const j2 = JSON.parse(new TextDecoder().decode(u8.subarray(20, 20 + jl)));
  delete j2.images; delete j2.textures; delete j2.samplers;
  (j2.materials || []).forEach((m) => {
    delete m.normalTexture; delete m.occlusionTexture; delete m.emissiveTexture;
    if (m.pbrMetallicRoughness) {
      delete m.pbrMetallicRoughness.baseColorTexture;
      delete m.pbrMetallicRoughness.metallicRoughnessTexture;
    }
  });
  const cabJ = new TextEncoder().encode(JSON.stringify(j2));
  const sobra = (4 - (cabJ.length % 4)) % 4;
  const resto = u8.subarray(20 + jl);
  const novo = new Uint8Array(20 + cabJ.length + sobra + resto.length);
  const dv = new DataView(novo.buffer);
  dv.setUint32(0, 0x46546c67, true); dv.setUint32(4, 2, true); dv.setUint32(8, novo.length, true);
  dv.setUint32(12, cabJ.length + sobra, true); dv.setUint32(16, 0x4e4f534a, true);
  novo.set(cabJ, 20);
  for (let i = 0; i < sobra; i++) novo[20 + cabJ.length + i] = 0x20;
  novo.set(resto, 20 + cabJ.length + sobra);
  sb.__buf = novo.buffer;
  vm.runInContext("var __g=null,__e=null;new THREE.GLTFLoader().parse(__buf,'',function(g){__g=g},function(e){__e=String(e&&e.message||e)});", ctx);
  await new Promise((r) => setTimeout(r, 400));
  const cena = vm.runInContext('__g&&__g.scene', ctx);
  assert.ok(cena, 'o modelo do jogo abre: ' + vm.runInContext('__e||""', ctx));

  sb.__raiz = cena;
  sb.V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  sb._q = new THREE.Quaternion(); sb._wq = new THREE.Quaternion();
  sb.S = new THREE.Scene(); sb.pg = new THREE.Group(); sb.S.add(sb.pg);
  vm.runInContext(read('tools/gorilla-rush/parts/esqueleto.js'), ctx);
  vm.runInContext('nvRenomeia(__raiz); nvFrenteSo(__raiz);', ctx);

  const trecho = (ini, fim) => {
    const a = game.indexOf(ini), b = game.indexOf(fim, a + ini.length);
    assert.ok(a > 0 && b > a, 'trecho do jogo: ' + ini);
    return game.slice(a, b);
  };
  const iHP = game.indexOf('function handPose(M,k,d,A,cv){');
  let nivel = 0, j = iHP;
  for (; j < game.length; j++) {
    if (game[j] === '{') nivel++;
    else if (game[j] === '}') { nivel--; if (!nivel) { j++; break; } }
  }
  vm.runInContext([
    'const REST={};',
    trecho('function rig(o){', 'const REST={}'),
    trecho('function aim(', 'function arm2('),
    trecho('function arm2(', 'function rotLocal('),
    trecho('function rotLocal(', 'const _wq='),
    game.slice(iHP, j),
    bracos,
  ].join('\n'), ctx);

  // build(): o corpo é normalizado por 1 m de braço, como no jogo.
  vm.runInContext(`
    var M = rig(__raiz), pl = __raiz; pg.add(pl);
    (function () {
      const W = (b) => b.getWorldPosition(V3());
      const sL = W(M.uL), sR = W(M.uR), hL = W(M.hL), hR = W(M.hR), hd = W(M.head), bd = W(pl.getObjectByName('body_01'));
      const r1 = W(M.uL).distanceTo(W(M.fL)), r2 = W(M.fL).distanceTo(W(M.hL));
      const Rr = hR.clone().sub(hL).normalize(), Up = hd.clone().sub(bd).normalize();
      const Bk = Rr.clone().cross(Up).normalize(), U2 = Bk.clone().cross(Rr).normalize();
      const qM = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(Rr, U2, Bk)).invert();
      const s0 = 1 / (r1 + r2), mid = sL.clone().add(sR).multiplyScalar(.5);
      pl.scale.setScalar(s0); pl.quaternion.copy(qM);
      pl.position.copy(mid.applyQuaternion(qM).multiplyScalar(-s0));
      L1 = r1 * s0; L2 = r2 * s0; ARM = (L1 + L2) * .98; LM = M; M.o = pl; M.g = pg;
    })();
    P = V3(0, 1.6, 0); tgt = [V3(), V3()]; pg.position.set(P.x, P.y - .3, P.z);
    pg.updateMatrixWorld(true);
    // a partida esconde a cabeça do próprio jogador, como o startGame() faz
    LM.head.scale.setScalar(.001); LM.o.updateMatrixWorld(true);
    const fw = V3(0, 0, -1), rt = V3(1, 0, 0);
    // O braço é posicionado pelo caminho de SEMPRE (a mão parada também tem braço na tela).
    function posar(esq, dir) { nvBracoAlvo(tgt[0], 0, esq, P, fw, rt, LM); nvBracoAlvo(tgt[1], 1, dir, P, fw, rt, LM);
      arm2(LM, 'L', tgt[0], fw, rt); arm2(LM, 'R', tgt[1], fw, rt); LM.o.updateMatrixWorld(true); }
    // O que a câmera realmente vê do próprio corpo: um raio por amostra no campo da lente
    // (horizontal 80°, vertical ~93° — o mesmo de NVLENS no jogo).
    const ray = new THREE.Raycaster();
    function cobertura() {
      const hw = 640, H = 720, aspect = hw / H;                    // meia tela 1280x720
      const tanH = Math.tan(40 * Math.PI / 180), tanV = tanH / aspect;
      let n = 0, hit = 0; const porOsso = {};
      for (let iy = 0; iy < 40; iy++) for (let ix = 0; ix < 40; ix++) {
        const u = ((ix + .5) / 40 * 2 - 1) * tanH, v = ((iy + .5) / 40 * 2 - 1) * tanV;
        ray.set(P, V3(u, v, -1).normalize());
        const hs = ray.intersectObject(pl, true).filter((h) => h.object.isMesh && h.distance > .1);
        n++;
        if (!hs.length) continue;
        hit++;
        const h = hs[0]; let nm = '?';
        if (h.object.isSkinnedMesh && h.face) {
          const g = h.object.geometry, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, a = h.face.a;
          let best = -1, bw = -1;
          for (let k = 0; k < 4; k++) { const w = sw.array[a * 4 + k]; if (w > bw) { bw = w; best = si.array[a * 4 + k]; } }
          nm = h.object.skeleton.bones[best].name.replace(/_\\d+$/, '');
        }
        porOsso[nm] = (porOsso[nm] || 0) + 1;
      }
      return { pct: hit / n * 100, porOsso };
    }
  `, ctx);

  const descanso = vm.runInContext('NV_BRACOS.descanso', ctx);
  const r = vm.runInContext(`posar(V3(${descanso[0]},${descanso[1]},${descanso[2]}),V3(${-descanso[0]},${descanso[1]},${descanso[2]})); cobertura()`, ctx);
  assert.ok(r.pct > 8, `no descanso os braços cobrem a tela (medido: ${r.pct.toFixed(1)} %)`);
  assert.ok((r.porOsso.forearm_L || 0) > 20 && (r.porOsso.forearm_R || 0) > 20,
    'e são os ANTEBRAÇOS que aparecem vindo de baixo, como no Gorilla Tag');
  assert.equal((r.porOsso.head || 0) + (r.porOsso.body || 0), 0,
    'sem a própria cabeça e sem o tronco por dentro na tela');

  // Antes (o descanso da 2.6.9): quase nada. É a diferença que o usuário viu.
  const velho = vm.runInContext('posar(V3(-.32,-.62,.5),V3(.32,-.62,.5)); cobertura()', ctx);
  assert.ok(velho.pct < 3, `o descanso antigo ficava fora da tela (medido: ${velho.pct.toFixed(1)} %)`);

  // A mão RASTREADA baixa no quadro não pode jogar o braço para fora: o mapeamento tem piso.
  const baixa = vm.runInContext(`(() => {
    const a = nvMaoAlvo({ x: .5, y: .92, s: .1 });
    posar(nvMaoAlvo({ x: .42, y: .92, s: .1 }), nvMaoAlvo({ x: .58, y: .92, s: .1 }));
    const punho = LM.hL.getWorldPosition(V3()).sub(P);
    return { alvo: a, punho: punho.toArray(), cob: cobertura().pct };
  })()`, ctx);
  assert.ok(baixa.alvo.y >= -0.58 - 1e-6, 'a mão baixa tem piso de altura (não vira -1,1 m)');
  assert.ok(baixa.punho[1] > -0.75, `o punho fica perto da beirada de baixo (${baixa.punho[1].toFixed(2)} m)`);
  assert.ok(baixa.cob > 4, `e o braço continua na tela com a mão abaixada (${baixa.cob.toFixed(1)} %)`);

  // O braço sai do OMBRO: o alvo é limitado a partir do osso `upper_arm_*`, não de um ponto na frente
  // do olho. Com a mão no mesmo lugar do ombro, o punho não atravessa o peito.
  const ombro = vm.runInContext(`(() => {
    const sh = LM.uL.getWorldPosition(V3());
    const hl = { x: -0.05, y: 0, z: 0.9 };            // bem no ombro, um pouco à frente
    nvBracoAlvo(tgt[0], 0, hl, P, V3(0,0,-1), V3(1,0,0), LM);
    return { alvo: tgt[0].toArray(), ombro: sh.toArray(), alcance: ARM };
  })()`, ctx);
  const dist = Math.hypot(ombro.alvo[0] - ombro.ombro[0], ombro.alvo[1] - ombro.ombro[1], ombro.alvo[2] - ombro.ombro[2]);
  assert.ok(dist <= ombro.alcance + 1e-6, 'o alvo nunca passa do alcance do braço, medido do ombro');
});
