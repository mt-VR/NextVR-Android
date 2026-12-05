#!/usr/bin/env node
// Adaptador do Gorilla Rush para o NextVR.
//
// O jogo veio como UM arquivo HTML de 4,4 MB (mapa, rig e texturas em base64 dentro dele). Este
// script pega esse arquivo e escreve o asset do APK com as mudanças que o NextVR precisa — e só
// elas, para a próxima versão do jogo poder ser adaptada de novo sem refazer nada à mão:
//
//   1. three/GLTFLoader/SkeletonUtils/MediaPipe saem da CDN e passam a vir do próprio APK
//      (as bibliotecas são as mesmas do Cockpit VR, que já viajam no pacote);
//   2. o PeerJS (serviço de terceiros) sai e entra o NOSSO servidor WebSocket;
//   3. o lobby/menu do jogo (só responde a toque) sai do caminho: o NextVR entra direto no jogo com
//      os ajustes que o usuário escolheu nas Configurações → aba 4;
//   4. entra o menu DENTRO do jogo, com mira pelo giroscópio;
//   5. os scripts do Netlify (telemetria do site original) são removidos.
//
// Uso:  node tools/gorilla-rush/adapt.mjs "caminho/LARP GORILA RUSH.html"
import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises';
import { applyOptimisations } from './parts/perf.js';
import { dirname, resolve } from 'node:path';

const here = dirname(new URL(import.meta.url).pathname);
const root = resolve(here, '../..');
const src = process.argv[2];
if (!src) {
  console.error('uso: node tools/gorilla-rush/adapt.mjs <Gorilla Rush.html>');
  process.exit(1);
}
const outDir = resolve(root, 'nextvr-android/src/main/assets/ui/gorilla-rush');
const outFile = resolve(outDir, 'game.html');

const read = p => readFile(p, 'utf8');
const part = name => read(resolve(here, 'parts', name));
const MUST = (haystack, needle, label) => {
  if (!haystack.includes(needle)) throw new Error('âncora não encontrada: ' + label);
  return true;
};

let html = await read(src);
const before = html.length;

/* 1. Bibliotecas: do pacote, não da CDN ------------------------------------------------ */
const CDN_SCRIPTS = [
  '<script src="https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js"></script>',
  '<script src="https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/GLTFLoader.js"></script>',
  '<script src="https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/utils/SkeletonUtils.js"></script>',
  '<script src="https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js"></script>',
  '<script src="https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4.1675469240/hands.js"></script>',
];
const LOCAL_SCRIPTS = [
  '<script src="/ui/cockpit/libs/three.min.js"></script>',
  '<script src="/ui/cockpit/libs/GLTFLoader.js"></script>',
  '<script src="/ui/gorilla-rush/libs/SkeletonUtils.js"></script>',
  '<script src="/ui/cockpit/libs/hands/hands.js"></script>',
];
// Uma por uma: o arquivo original usa CRLF e as tags não estão numa linha só previsível.
CDN_SCRIPTS.forEach((tag, i) => {
  MUST(html, tag, tag);
  html = html.replace(tag, LOCAL_SCRIPTS[i] || '');
});

/* 2. MediaPipe: modelo e wasm saem do pacote (o binário SEM SIMD fica fora do APK) --------- */
const HANDS_CDN = "const H=new Hands({locateFile:f=>'https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4.1675469240/'+f});";
MUST(html, HANDS_CDN, 'locateFile do MediaPipe');
html = html.replace(HANDS_CDN, [
  '/* O MediaPipe viaja no APK (libs do Cockpit VR). Só o módulo SEM SIMD, guardado fora do',
  '   pacote por tamanho, busca na CDN — e, se não houver internet, o jogo segue sem as mãos. */',
  "const H=HANDSOBJ=new Hands({locateFile:f=>/hands_solution_wasm_bin\\.(js|wasm)$/.test(f)",
  "  ?'https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4.1675469240/'+f",
  "  :'/ui/cockpit/libs/hands/'+f});",
].join('\n'));

/* 3. Rede: PeerJS (terceiros) -> o nosso servidor --------------------------------------- */
const netBlock = await part('net.js');
const netStart = html.indexOf('function initPeer(id){');
MUST(html, 'function initPeer(id){', 'início da rede PeerJS');
const netEndMark = ' startGame()}';
const netEnd = html.indexOf(netEndMark, netStart);
if (netEnd < 0) throw new Error('âncora não encontrada: fim da função enter()');
html = html.slice(0, netStart) + netBlock.trim() + html.slice(netEnd + netEndMark.length);

// O anfitrião deixa de falar com N conexões e passa a falar com o servidor (que distribui).
const HOST_SEND = 'for(const k in NET.conns)try{NET.conns[k].send(m)}catch(x){}';
MUST(html, HOST_SEND, 'broadcast do anfitrião');
html = html.replace(HOST_SEND, 'nvSend(m)');
const MEMBER_SEND = 'else if(NET.hc&&NET.hc.open)NET.hc.send(Object.assign({t:\'p\'},self))';
MUST(html, MEMBER_SEND, 'envio do convidado');
html = html.replace(MEMBER_SEND, 'else nvSend(Object.assign({t:\'p\'},self))');

/* 3b. A partida começou: a página avisa o app (é a etapa que o Watchdog espera) ------------- */
MUST(html, 'function startGame(){', 'início de startGame()');
html = html.replace('function startGame(){',
  "function startGame(){try{if(typeof NextVRGame!=='undefined'&&NextVRGame&&NextVRGame.stage)NextVRGame.stage('play')}catch(e){}");

/* 3c. Mãos: as do NextVR, não uma segunda câmera ----------------------------------------- */
// A câmera do aparelho é uma só, e quem a usa é o NextVR (MediaPipe nativo). O `enter()` que abre o
// jogo já é o nosso (parts/net.js) e lá a câmera própria só abre quando NÃO há ponte nativa.

/* 3d. Lentes: a mesma correção do Cardboard 2015 que o NextVR usa ------------------------- */
const RENDER_PLAY = 'function renderPlay(){if(!vrView||R.xr.isPresenting){R.render(S,cam);return}';
MUST(html, RENDER_PLAY, 'renderPlay() do jogo');
html = html.replace(RENDER_PLAY,
  'function renderPlay(){if(NVLENS.on()){NVLENS.render();return}if(!vrView||R.xr.isPresenting){R.render(S,cam);return}');

/* 3e. Braços à vista: as mãos descansam na frente, não penduradas abaixo do campo de visão --- */
// O jogo punha as mãos em repouso 1,05 m ABAIXO da câmera, com z 0,02: fora da tela. Sem mãos
// rastreadas o gorila ficava sem braço nenhum à vista. Agora elas descansam à frente e abaixo, como
// no Gorilla Tag — é onde a mão de verdade vai aparecer quando o NextVR mandar o quadro.
const REST_OLD = 'hl=[V3(-.22,-1.05,.02),V3(.22,-1.05,.02)]';
MUST(html, REST_OLD, 'descanso das mãos (hl)');
// 2.6.10: o descanso de (-,32 · -,62 · ,50) estava 51° abaixo do olho — no canto de baixo da lente,
// fora de vista (1,2 % da tela). O de agora é o do Gorilla Tag: os punhos na parte de baixo da tela.
const REST_NOVO = 'hl=[V3(-.20,-.30,.55),V3(.20,-.30,.55)]';
html = html.replace(REST_OLD, REST_NOVO);
const GOAL_OLD = 'V3(i?.22:-.22,-1.05,.02)';
MUST(html, GOAL_OLD, 'destino das mãos sem detecção');
html = html.replace(GOAL_OLD, REST_NOVO.replace('hl=', ''));

/* 3e3. A MÃO RASTREADA: com teto, e com o braço saindo do ombro ------------------------------ */
// O mapeamento antigo — `((s.p.y-.5)*3.2-.15)` na altura, sem limite — colocava a mão baixa 1,11 m
// abaixo do olho (fora do campo de 80°) e limitava o alcance a partir de um ponto chutado 12 cm à
// frente do olho. `nvMaoAlvo` (parts/bracos.js) põe piso/teto na altura e na profundidade, e
// `nvBracoAlvo` parte do ombro REAL do modelo.
const MAO_OLD = 'const goal=on?V3((s.p.x-.5)*1.8,(.5-s.p.y)*3.2-.15,Math.max(.4,Math.min(.9,.12/s.p.s))):V3(i?.32:-.32,-.62,.5);';
MUST(html, MAO_OLD, 'alvo da mão vinda da imagem');
html = html.replace(MAO_OLD, 'const goal=on&&s.p?nvMaoAlvo(s.p):V3(i?.20:-.20,-.30,.55);');
const BRACO_OLD = 'const sh=V3(P.x-fw.x*.12,P.y-.3,P.z-fw.z*.12),des=P.clone().addScaledVector(rt,hl[i].x).addScaledVector(V3(0,1,0),hl[i].y).addScaledVector(fw,hl[i].z),dd=des.sub(sh),w=sh.clone().add(dd.setLength(Math.min(dd.length(),ARM)));\n  tgt[i].copy(w);';
MUST(html, BRACO_OLD, 'alvo do braço no laço');
html = html.replace(BRACO_OLD, 'nvBracoAlvo(tgt[i],i,hl[i],P,fw,rt,LM);');

/* 3e2. OS BRAÇOS DO GORILA SÃO OS DO JOGADOR (primeira pessoa) -------------------------------- */
// Pedido: "bota os braços do gorilla como se fosse o nosso, o gorilla é o nosso personagem, e nós
// olha como se fossemos ele". O Gorilla Tag (pesquisado nesta rodada) não tem pernas, corta o corpo
// no tronco e mostra ao jogador os PRÓPRIOS braços e punhos. `parts/bracos.js` ajusta o descanso das
// mãos para dentro do campo de visão, põe teto no mapeamento da mão rastreada (antes uma mão baixa
// virava um braço 1 m abaixo do olho, fora da tela) e faz o braço partir do ombro de verdade.
// Ele entra ANTES do estado do laço, porque o laço usa `NV_BRACOS`/`nvMaoAlvo`/`nvBracoAlvo`.
const BRACOS_INICIO = 'const HO=[{d:null,A:null,c:[.3,.3,.3]},{d:null,A:null,c:[.3,.3,.3]}],slot=[{p:null,t:0},{p:null,t:0}],hl=[V3(-.32,-.62,.5),V3(.32,-.62,.5)]';
MUST(html, BRACOS_INICIO, 'início do estado das mãos no laço');
html = html.replace(BRACOS_INICIO,
  (await part('bracos.js')).trim() + '\n' + BRACOS_INICIO
    .replace('hl=[V3(-.32,-.62,.5),V3(.32,-.62,.5)]', 'hl=[V3(-.20,-.30,.55),V3(.20,-.30,.55)]'));

/* 3f. O modelo pode chegar depois: sem ele o jogo não pode parar de desenhar ---------------- */
// `LM` só existe quando o GLB do gorila terminou de carregar. Sem esta guarda, um quadro antes
// disso lançava dentro de `setBlob(LM.blob,…)` e o laço morria ANTES de desenhar — tela preta (ou
// congelada no último quadro). Com a guarda, o mundo continua desenhando e o gorila entra quando
// estiver pronto.
const BLOB = 'setBlob(LM.blob,P.x,P.y-1.1,P.z,g||hit(V3(P.x,P.y,P.z),DOWN,14));';
MUST(html, BLOB, 'setBlob do jogador');
html = html.replace(BLOB, 'if(LM){' + BLOB);
const HP = "handPose(LM,'R',HO[1].d,HO[1].A,HO[1].c)}";
MUST(html, HP, 'handPose (fim do bloco por quadro)');
html = html.replace(HP, HP + '}');

/* 3g. "quase sem sair": a mão segurada continua valendo para o jogo ------------------------- */
// O laço do jogo considerava a mão perdida depois de 350 ms sem amostra nova. O rastreio do NextVR
// perde e recupera a mão o tempo todo (mão na borda, uma na frente da outra), e cada perda levava o
// braço de volta ao descanso: era o "as mãos quase nunca ficam". `parts/hands.js` segura a última
// amostra boa por até 700 ms; aqui a janela do próprio jogo acompanha essa decisão.
const HAND_WINDOW = 'on=!!xh||(s.p&&now-s.t<350)';
MUST(html, HAND_WINDOW, 'janela de validade da mão no laço do jogo');
html = html.replace(HAND_WINDOW, 'on=!!xh||(s.p&&now-s.t<900)');

/* 3g2. O GORILA: o modelo do HTML antigo, com o esqueleto traduzido -------------------------- */
// Pedido do usuário: "entra no HTML antigo, pega o modelo do gorilla e põe no jogo, o nosso
// personagem é o gorilla". O GLB saiu da constante `RIG_GZ` do HTML antigo (gunzip + base64) e está
// em `assets/gorila-tag.glb` — "Customizable Gorilla Tag Monkey Model", YouthfulPat501, CC-BY-4.0.
// Ele entra no lugar do `PLAYER_B64` que veio dentro do HTML do jogo.
const glb = await readFile(resolve(here, 'assets/gorila-tag.glb'));
const B64 = glb.toString('base64');
const PLAYER_ANTIGO = /const PLAYER_B64="[A-Za-z0-9+/=]+"/;
if (!PLAYER_ANTIGO.test(html)) throw new Error('âncora não encontrada: PLAYER_B64 do gorila');
html = html.replace(PLAYER_ANTIGO, () => 'const PLAYER_B64="' + B64 + '"');

/* 3h. O boneco: carregar o modelo por três caminhos e guardar o motivo se falhar ------------- */
// A 2.6.2 tinha UMA tentativa e escrevia o erro num elemento que o CSS esconde; num aparelho onde a
// textura embutida não carrega, o jogo ficava sem boneco e o app repetia "não carregou" sem motivo.
const MODELO_OLD = "loader.parse(Uint8Array.from(atob(PLAYER_B64),c=>c.charCodeAt(0)).buffer,'',build,e=>st('Player error: '+e));";
MUST(html, MODELO_OLD, 'carga do modelo do gorila');
// O corpo reserva entra ANTES da carga: assim existe boneco desde o primeiro quadro, mesmo que o
// GLB nunca chegue. Quando o modelo de verdade monta, `build()` descarta a reserva.
html = html.replace(MODELO_OLD, [
  (await part('esqueleto.js')).trim(),   // traduz os nomes de osso do modelo do HTML antigo
  (await part('corpo.js')).trim(),       // corpo reserva (existe boneco desde o 1º quadro)
  (await part('model.js')).trim(),       // três caminhos de carga, com o motivo real no aviso
].join('\n'));

/* 3i. O modelo de verdade chega: a reserva sai de cena ------------------------------------- */
const BUILD_OLD = 'function build(g){pl=g.scene;';
MUST(html, BUILD_OLD, 'build() do modelo');
// 1) o esqueleto do modelo do HTML antigo é traduzido para os nomes que o jogo procura (antes de
//    `cloneMats`/`paint`, que dependem do nome do material); 2) segue o build normal; 3) só no FIM a
//    reserva sai de cena; 4) se a montagem falhar, `nvModeloFalhou` tira o modelo pela metade (que,
//    sem isso, ficava plantado na origem do mundo, embaixo do mapa) e devolve a reserva.
html = html.replace(BUILD_OLD, 'function build(g){try{g&&g.scene&&nvRenomeia(g.scene);pl=g.scene;');
const BUILD_END = ' chk()}';
MUST(html, BUILD_END, 'fim do build()');
html = html.replace(BUILD_END, ' chk();nvCorpoSai()}catch(e){nvModeloFalhou(e)}}');
// Em primeira pessoa a câmera está DENTRO do peito: com o material `doubleSided` do GLB ela via o
// lado de dentro do corpo (parede de pelo) em vez dos braços.
const CLONE = 'cloneMats(pl,mats);paint(mats,color);';
MUST(html, CLONE, 'cloneMats/paint do build()');
html = html.replace(CLONE, CLONE + 'nvFrenteSo(pl);');

/* 3j. O NASCIMENTO: no chão do mapa, não numa coordenada fixa ------------------------------- */
// "fica embaixo da terra": `spawnPos()` devolvia coordenadas fixas (3,60 · 6,30 · -6,49 para quem
// já jogou, 59,32 · 17,21 · -23,61 para quem é novo). Se elas caem dentro do terreno, o jogador
// começa enterrado — sem ver o mapa e sem ver o próprio corpo — e o resgate por `floorMin` o
// devolvia para o mesmo lugar. O `loadMap()` JÁ calcula um nascimento bom (`spawn`, com raio para
// baixo sobre o mapa); agora é ele que manda, com um raio de segurança do alto.
const SPAWN_OLD = 'function spawnPos(){return isNewbie?V3(59.32,17.21,-23.61):V3(3.60,6.30,-6.49)}';
MUST(html, SPAWN_OLD, 'spawnPos()');
html = html.replace(SPAWN_OLD, [
  'function spawnPos(){',
  '  const base=(spawn&&spawn.clone)?spawn.clone():V3(3.60,6.30,-6.49);',
  '  const alto=base.y+80;',
  '  const g0=hit(V3(base.x,alto,base.z),DOWN,alto-Math.min(base.y,floorMin)+400);',
  '  return V3(base.x,g0?g0.point.y+1.12:base.y,base.z);',
  '}',
].join('\n'));

/* 3k. Chão garantido: se o jogador acabar sob o terreno, ele sobe ---------------------------- */
// Vale para queda, mapa recarregado e nascimento herdado: um raio de 8 m acima dos pés encontra o
// chão e, se ele estiver acima dos pés, o jogador sobe para cima dele em vez de cair no vazio.
const FLOOR_OLD = 'if(P.y<floorMin){P.copy(spawnPos());vel.set(0,0,0)}';
MUST(html, FLOOR_OLD, 'resgate por floorMin');
html = html.replace(FLOOR_OLD, FLOOR_OLD +
  '\n {const ac=hit(V3(P.x,P.y+8,P.z),DOWN,80);if(ac&&ac.point.y>P.y-1.05){P.y=ac.point.y+1.12;if(vel.y<0)vel.y=0}}');

/* 3l. A tela de início do jogo na proporção certa ------------------------------------------ */
// O menu inicial do gorila continua (pedido: "o menu inicial do gorilla vai continuar"). Ele desenha
// o boneco girando atrás do HTML do jogo; com o modo VR ligado a câmera ficaria com a proporção de
// MEIA tela (a da partida) e o boneco sairia espremido. Aqui ele é desenhado na proporção inteira.
const LOBBY_DRAW = 'cam.position.set(0,.8,2.8);cam.lookAt(0,.65,0);R.render(S,cam);return';
MUST(html, LOBBY_DRAW, 'desenho da tela de início');
html = html.replace(LOBBY_DRAW,
  'cam.position.set(0,.8,2.8);cam.lookAt(0,.65,0);' +
  '{const a0=cam.aspect,f0=cam.fov;cam.aspect=innerWidth/Math.max(1,innerHeight);cam.fov=70;' +
  'cam.updateProjectionMatrix();R.render(S,cam);cam.aspect=a0;cam.fov=f0;cam.updateProjectionMatrix()}return');

/* 4. Menu dentro do jogo, no laço de quadro ---------------------------------------------- */
const LOOK_LINE = "if(state!='play')return;mapG&&(mapG.visible=true);dome.visible=true;S.fog=FOG;look();";
MUST(html, LOOK_LINE, 'laço de quadro (look)');
// "tira a seta que fica embaixo": a seta do chão saiu do jogo.
html = html.replace(LOOK_LINE, LOOK_LINE + 'NVIG.tick(dt);');

/* 5. CSS e elementos nossos -------------------------------------------------------------- */
const css = await part('game.css');
MUST(html, '</style>', 'fim do CSS do jogo');
html = html.replace('</style>', css + '\n</style>');
const frag = (await part('game.html.frag')).trim();
MUST(html, '<div id="hud"></div>', 'HUD do jogo');
html = html.replace('<div id="hud"></div>', '<div id="hud"></div>\n' + frag);

/* 6. Arranque: o menu do jogo sai do caminho, entra o nosso ------------------------------- */
const ingame = await part('ingame.js');
const hands = await part('hands.js');
const lens = await part('lens.js');
const loadwin = await part('loadwin.js');
const BOOT_MARK = 'requestAnimationFrame(frame);loadMap();';
MUST(html, BOOT_MARK, 'arranque do jogo');
html = html.replace(BOOT_MARK, [hands, lens, loadwin, ingame].map(t => t.trim()).join('\n') + '\n' + BOOT_MARK);

/* 6b. OTIMIZAÇÃO (2.6.9) — "bota otimização nesse gorilla tag" ----------------------------- */
// Os patches vivem em parts/perf.js, cada um com âncora verificada: se o HTML do jogo mudar, este
// script FALHA aqui em vez de publicar um APK com a otimização ausente e o teste dizendo que ela
// está lá. O que muda está documentado no topo daquele arquivo (lentes, física e sombra).
html = applyOptimisations(html, MUST);

/* 7. Fora a telemetria do Netlify -------------------------------------------------------- */
html = html.replace(/<script async src="\/\.netlify\/scripts\/[^"]*"[^>]*><\/script>\s*/g, '');
if (/netlify/i.test(html)) throw new Error('sobrou referência ao Netlify no HTML');

/* 8. Título e aviso de origem ------------------------------------------------------------ */
html = html.replace('<title>Gorilla Rush</title>', '<title>Gorilla Rush · NextVR</title>');
html = html.replace('<!doctype html>',
  '<!doctype html>\n<!-- Gorilla Rush dentro do NextVR. Arquivo GERADO por tools/gorilla-rush/adapt.mjs:\n'
  + '     não editar à mão. As mudanças estão listadas no cabeçalho daquele script. -->');

await mkdir(resolve(outDir, 'libs'), { recursive: true });
await writeFile(outFile, html, 'utf8');

// SkeletonUtils é o único pedaço de three que o Cockpit não traz; vem de node_modules (0.128).
const skeleton = resolve(here, 'vendor/SkeletonUtils-0.128.js');
try {
  await copyFile(skeleton, resolve(outDir, 'libs/SkeletonUtils.js'));
} catch (error) {
  console.warn('aviso: SkeletonUtils.js não copiado (' + error.message + ')');
}

/* 9. Checagem de sintaxe do script do jogo ----------------------------------------------- */
const scriptStart = html.lastIndexOf('<script>');
const scriptEnd = html.indexOf('</script>', scriptStart);
const js = html.slice(scriptStart + '<script>'.length, scriptEnd);
try {
  new Function(js);
} catch (error) {
  throw new Error('o script do jogo não compila: ' + error.message);
}
console.log(`ok: ${outFile}`);
console.log(`   ${(before / 1048576).toFixed(2)} MB -> ${(html.length / 1048576).toFixed(2)} MB`);
