# Gorilla Rush dentro do NextVR

O Gorilla Tag que o NextVR desenhava sozinho (`web/src/gorilla-tag.js`) **saiu do caminho**: a tile
da Biblioteca, o card da Loja e o atalho do menu inicial agora abrem o **Gorilla Rush** — o arquivo
HTML que o usuário entregou — em tela cheia, com o estéreo, o mapa e o rastreio de mão que já vêm
dentro dele.

## O arquivo do jogo é gerado, não editado

```
tools/gorilla-rush/adapt.mjs        transforma o HTML original no asset do APK
tools/gorilla-rush/parts/net.js     o online (substitui o PeerJS)
tools/gorilla-rush/parts/ingame.js  menu com mira pelo giroscópio + arranque
tools/gorilla-rush/parts/game.css   faixa de estado / aviso do gesto
tools/gorilla-rush/parts/bracos.js  primeira pessoa: descanso das mãos, teto do mapeamento da mão,
                                    alvo do braço a partir do ombro (2.6.10)
tools/gorilla-rush/vendor/          SkeletonUtils do three r128 (o único que o Cockpit não traz)
```

Para regerar depois de uma nova versão do jogo:

```bash
npm run gorilla:adapt -- "caminho/LARP GORILA RUSH.html"
```

O script falha de propósito quando uma âncora do arquivo original não existe mais — é assim que a
gente descobre que o jogo mudou, em vez de gerar um asset silenciosamente errado. Ele também checa a
sintaxe do script gerado.

O que o adaptador muda, e só isso:

1. **Bibliotecas do APK, não da CDN.** `three`, `GLTFLoader`, `SkeletonUtils` e o MediaPipe vêm de
   `/ui/cockpit/libs/…` (as mesmas que o Cockpit VR já leva). Só o wasm do MediaPipe **sem SIMD**
   continua vindo da CDN, porque não cabe no pacote — sem internet, o jogo entra sem as mãos.
2. **O online é o nosso servidor.** O `new Peer(...)` sai; entra um WebSocket
   (`server/gorilla-rush/server.mjs`). O protocolo é o mesmo (`p` do convidado, `s` do anfitrião,
   `hello`/`full`/`promote` do servidor), então o resto da lógica do jogo não precisou mudar.
3. **O lobby do jogo sai da frente.** Ele só respondia a toque — dentro de um VR Box, inalcançável.
   A página entra direto no jogo com o que o NextVR escolheu.
4. **Menu dentro do jogo, mirado pelo giroscópio.** Um painel de verdade no mundo, 1,5 m à frente:
   a mira é o centro da visão, e ficar 0,9 s em cima de um botão aciona. Abre segurando as **duas
   mãos paradas** por 1,2 s, com **dois dedos** na tela, ou com a tecla **M**.
5. **Sem skin por padrão**: `myAcc` nasce vazio e as opções de acessório começam com "Nenhum".
6. Sem os scripts do Netlify (telemetria do site original).

## Os dois caminhos de entrada

| onde | o que acontece |
|---|---|
| Biblioteca de Apps / Loja / atalho do menu | **sozinho** (offline, sem sala) |
| Configurações → aba 4 → **ENTRAR (JOIN)** | **online**, na sala do código (ou sala pública se o campo estiver vazio) |

Sem servidor configurado, o JOIN **avisa** em vez de fingir; e o jogo, quando não consegue entrar,
joga sozinho e registra o motivo no diagnóstico e no app (nada é escrito por cima do jogo — pedido:
"tira os textos que fica na tela, é só o jogo").

## A aba 4 (Gorilla Tag) e a aba 5 (Acessórios)

`Configurações → Aba 4 · Gorilla Tag`:

* **Sala** — código (8 caracteres), modo (Casual / Pega-pego / Infecção), `ENTRAR (JOIN)` e
  `SALA PÚBLICA`.
* **Gorila** — gráficos (baixo/médio/alto), tela de dois olhos ou normal, movimento (só mãos ou
  mãos+toque), rastreio de mão (rápido/preciso).
* **O nosso servidor** — endereço (`ws://…`, aceita digitar só `IP:porta`) e o nome no jogo.

`Configurações → Aba 5 · Acessórios` — os acessórios do boneco **separados**, um campo por peça
(*cor*, *óculos*, *cabeça*, *roupa*), cada campo com todas as opções à vista (`data-entry-gorilla-acc-set`).
Nada de botão que gira entre as opções: escolhe-se direto, e a primeira opção de cada campo é
**Nenhum**.

As escolhas ficam em `localStorage.nextvrGorillaPrefs` (`web/src/gorilla-rush.js`) e viram a query
string montada em `NextVrActivity.gorillaQueryFromJson` (lista branca: sala, modo, cor, acessórios,
gráficos, tela, servidor, solo/quick).

## Ponte nativa

```
shell  --NativeXR.gorillaGame(json)-->  NextVrActivity.openHtmlGame("gorilla", query)
                                          └─ WebView tela cheia (a MESMA do Cockpit VR)
página --NextVRGame.stage('boot'|'play'|'menu')-->  watchdog de 12 s
página --NextVRGame.exit()-->  closeCockpitGame() → câmera e mãos do NextVR de volta
```

O `gameKind` ("cockpit" | "gorilla") decide a página que abre, a etapa que o watchdog espera
(`flight` x `play`) e o gancho da shell (`nextvrCockpitState` x `nextvrGorillaState`).

## Lentes e mãos (2.6.6 — o jeito do WebXR)

* **A regra (2.6.6):** "as lentes não são assim, são igual a do webXr". No WebXR a página **não
  desenha lente nenhuma**: ela desenha cada olho de tela cheia e quem curva a imagem é a lente
  física do visor. Então o passe de distorção **saiu inteiro** — o círculo da 2.6.4 e o retângulo
  arredondado da 2.6.5 eram tentativas de desenhar a lente na tela, e nenhuma das duas é o que o
  NextVR faz. Não existe mais recorte, máscara, anel preto, `ShaderMaterial` nem `WebGLRenderTarget`
  no caminho do jogo (`grep -c "ShaderMaterial\|smoothstep" parts/lens.js` → 0).
* **O que ficou:** o **preset** da Cardboard 2015 — FOV 80° por olho e **IPD 67 mm** (33,5 mm por
  lado). `k1 = 0,441` e `k2 = 0,156` continuam registrados e aparecem na sonda (`__nvGorilla().lente`),
  porque é o visor que o jogador tem na mão; eles não desenham mais nada.
* **Desenho:** em `parts/lens.js`, `render()` faz, para cada olho, `R.setScissor(x, 0, w, H)` com
  `x = 0` / `w = metade da tela` (olho esquerdo) e `x = metade` / `w = metade` (direito), câmera
  deslocada de `±IPD/2` no eixo direito dela, `cam.aspect = meiaTela / altura` e
  `cam.fov = 2·atan(tan(40°)/aspect)`. Nada de textura intermediária: o jogo desenha **duas vezes**,
  não quatro (eram dois desenhos no alvo + dois do passe).
* **O Cockpit VR usa a mesma conta:** `LN_FOV = 80`, `LN_TH = tan(40°)`, `renderer.render(scene, eye)`
  por olho com scissor. O `applyRt()` do jogo de avião virou no-op (`if(!rtL)return`) e `makeRTs()`
  também: não há mais alvo de render. Os degraus de resolução (`RT_STEPS`) ficaram registrados, mas
  sem alvo não há realocação — o que também tirou o soluço que eles causavam.
* **Braços:** as mãos em repouso ficam à frente e abaixo (`hl=[V3(-.20,-.30,.55),…]`, ver 2.6.10
  acima), dentro do campo de visão, como no Gorilla Tag. Sem isso (o original usava `-1.05` em `y` e
  `z 0.02`) não havia braço nenhum à vista enquanto nenhuma mão fosse detectada.
* **Robustez do laço:** o bloco por quadro que toca o modelo (`LM`) é guardado por `if(LM){…}` — o
  GLB carrega depois do primeiro quadro, e antes um quadro sem modelo quebrava o laço antes do
  `renderPlay()`. Se o modelo não chegar em 8 s, o jogo registra o motivo (`nvLog`), que o app mostra
  na janela de problema.
* **Mãos:** quem rastreia é o NextVR. O quadro de `PhoneXrHands.gameJson()` sai da thread de
  rastreio, espera um giro do main thread (`offerGorillaHands`/`flushGorillaHands`, um quadro
  pendente só) e chega à página em `window.__nvHands(json)`; `parts/hands.js` converte os 63 floats
  em 21 landmarks e preenche os mesmos `slot[]` que o MediaPipe da página preenchia. Com a ponte
  nativa (`NV_NATIVE_HANDS`) a câmera do jogo **não abre** — nem ao entrar, nem em
  `__nvRetryHands` — porque só existe uma câmera no aparelho e ela é do app.
* **Mão grudada:** quando o rastreio perde a mão por um instante, o jogo continua com a última mão
  boa por até **700 ms** e, dentro desse tempo, projeta até **220 ms** de movimento pela velocidade —
  o braço segue o caminho em vez de despencar. Isso vive em `parts/hands.js`
  (`NV_HOLD_MS`/`NV_EXTRAP_MS`, `nvHoldHands`), não no laço de render: o jogo recebe quadro pronto.
* **Seta de direção: fora.** A seta no chão existia porque "tá bem difícil de saber pra onde o
  gorilla vai". Em 2.6.5 o usuário pediu para tirar ("tira a seta que fica embaixo") e ela saiu do
  laço e da geometria; `NVHEAD` ficou como objeto inerte (`tick()` vazio) para a sonda
  `__nvGorilla()` não quebrar em quem já a consulta. `seta` na sonda agora é sempre `false`.
* **Sonda:** `window.__nvGorilla()` informa `seguradas` (mão mantida), `seta` e `lente` — é como se
  confere, no aparelho, que o desenho é o do NextVR e que a mão não está sendo descartada.

## Qualidade e fluidez do Cockpit VR (2.6.2)

* **Resolução do olho:** `RT_H=900` (era 560) e a textura de cada olho nasce com a **proporção da
  meia-tela** (`rtW()`), porque é para essa meia-tela que ela é esticada no `draw()`; com 1,26 fixo
  contra ~1,07 da tela a imagem saía alargada e ~15 % dos pixels eram jogados fora. A câmera de cada
  olho usa a mesma proporção (`eyeL.aspect = eyeR.aspect = aspE`) e a projeção é refeita na rotação.
* **Degraus, não passos:** a resolução adaptativa anda em `RT_STEPS = [1, .9, .8, .72, .64, .56, .5,
  .45]`, com histerese (`> 26 ms` desce, `< 17 ms` sobe) e **4 s entre decisões**. Antes ela mexia a
  cada 1,2 s em passos de 6 %, e cada mudança realoca duas texturas grandes — era esse o engasgo
  periódico. `applyRt()` não faz nada quando o tamanho não muda.
* **Calibragem em dois tempos:** nos primeiros 1,5 s de voo um único salto grosso põe a resolução no
  degrau que cabe no aparelho; depois só ajuste fino. Celular com ≤ 4 GB / ≤ 4 núcleos já começa em
  0,8 em vez de 1.
* **Rastreio de mão da página:** em voo roda a ~20 Hz (`handInt` 45 ms), cai para 12 Hz no menu, sobe
  para 80 ms quando o quadro passa de 26 ms e quase para (120 ms) quando não há mão há 3 s. É
  MediaPipe no thread principal: ele era o maior consumidor de quadro do voo.
* **Gráficos leves:** `lq` nasce **desligado** (cenário completo); continua sendo interruptor do
  menu, com teto de resolução (`rtCap`) para o adaptativo não subir acima do modo leve.
* **Sonda:** `window.__nvPerf()` no `game.html` devolve `olho`, `largura`, `degrau`, `msaa`,
  `quadroMs`, `maoMs`, `cullRaio` e `leve`. Nada é escrito na tela.
* **O que NÃO mudou:** o piso de emissão do 6DoF (`EMIT_MIN = 0.0028`, em `web/src/sixdof.js`) — a
  qualidade sobe pela resolução, não baixando o limiar do passo lento.

## O modelo do gorila: o do HTML antigo (2.6.5)

Pedido do usuário: **"entra no HTML antigo, pega o modelo do gorilla e põe no jogo, o nosso personagem
é o gorilla, e mexemos o braço dele com o Hand"**.

* **De onde veio:** o HTML antigo (`gorilla-tag-mapa-gorila-handtracking.html`) carrega o rig dentro
  da constante `RIG_GZ` (base64 + gzip). Extraído, são **331 688 bytes** de glTF 2.0 —
  "Customizable Gorilla Tag Monkey Model", de **YouthfulPat501** (Sketchfab, **CC-BY-4.0**), com
  **15 ossos**, 3 malhas com pele e 3 texturas embutidas (jpeg). Ele está em
  `tools/gorilla-rush/assets/gorila-tag.glb` e é o `PLAYER_B64` do jogo gerado, byte por byte
  (o `adapt.mjs` escreve a base64 do arquivo; o teste compara os dois).
* **O esqueleto é traduzido:** os ossos dele têm outro nome — `Upper Arm R_6`, `Lower Arm R_5`,
  `Wrist R_4`, `Main_13`, `Head_0` — e não existem palma nem dedo do meio. `parts/esqueleto.js`
  (`nvRenomeia`) roda na chegada do modelo, ANTES de `cloneMats`/`rig`, e traduz para os nomes que o
  jogo já procura (`upper_arm_R_04`, `forearm_R_06`, `hand_R_05`, `body_01`, `head_02`,
  `f_index_01_*`, `f_middle_01_*`) e **cria o osso da palma** (`palm_02_*`), filho do pulso,
  apontando para os dedos. O nome do material do tronco vira `darkfur`, que é o que o `paint()`
  colore. A tradução é idempotente: o modelo anterior (que já usa os nomes de destino) passaria
  intacto, e rodar duas vezes não muda nada.
* **Nada mais mudou:** `rig()`, `arm2()`, `handPose()`, `faceCam()`, `placeLab()` e `mkModel()`
  continuam iguais — é por isso que **a mão do NextVR move o braço do gorila**: o alvo da mão vai
  para `arm2()`, que resolve a IK nos ossos do modelo, seja ele qual for. O `build()` normaliza o
  tamanho pelo comprimento do braço (`s0 = 1/(r1+r2)`), então o modelo entra no mesmo 1 m de alcance
  do resto do jogo. O corpo reserva (`corpo.js`) fica como rede de segurança: ou é o modelo do HTML
  antigo, ou é o reserva — nunca o vazio.

## O boneco: carga do modelo e corpo reserva (2.6.4)

**Corpo reserva (`parts/corpo.js`).** "Ainda tá sem modelo de gorilla": o GLB é um arquivo de 238 KB
com duas texturas embutidas, e se qualquer etapa dele falhar no aparelho o jogo ficava **sem corpo e
sem braços**, com o único aviso na janela de problema. Agora o corpo existe **desde o primeiro
quadro**, montado com primitivas (tronco, cabeça, olhos, braços, mãos) e com o **mesmo esqueleto por
nome** que o modelo real — `upper_arm_L`, `forearm_L`, `hand_L`, `head_02`, `body_01`, `palm_02_L`,
`f_index_01_L`, `f_middle_01_L`. Como os nomes são os mesmos, `rig()`, `arm2()`, `handPose()`,
`faceCam()`, `placeLab()` e `setBlob()` funcionam sem mudança: o boneco reserva **responde à IK das
mãos** igual ao original (teste do projeto roda a IK do próprio jogo e mede a mão no alvo). Quando o
GLB termina de carregar, `build()` chama `nvCorpoSai()` e o modelo de verdade entra no lugar. Ou é o
gorila original, ou é o reserva — nunca o vazio. A sonda `__nvGorilla()` mostra `corpo` e `reserva`.



O modelo do gorila vem embutido (`PLAYER_B64`) e é carregado em `parts/model.js`, em **três
caminhos** — o primeiro que funcionar monta o boneco:

1. **Bordas por `<img>`** (`TextureLoader`): o `GLTFLoader` do three prefere `ImageBitmapLoader`, que
   busca a textura embutida por `fetch()` de uma URL `blob:`; em WebView de celular esse fetch falha
   com mais frequência do que parece, e **uma textura que falha derruba o modelo inteiro**. Aqui o
   `createImageBitmap` é escondido só durante o parse (`delete window.createImageBitmap`), o three
   usa o `<img>` clássico e a textura carrega.
2. **Padrão do three** (com `ImageBitmap`), para o aparelho onde é o `<img>` que falha.
3. **Sem texturas**: o GLB é remontado sem `images`/`textures` (`nvSemTexturas`, com o BIN intacto) e
   o corpo, o esqueleto e os braços aparecem em branco — melhor um gorila branco do que nenhum.

O estado fica em `NV_MODEL` (ok · tentativas · modo · erro · desde) e a sonda `__nvGorilla().carga`
mostra isso no aparelho. **O aviso de 8 s saiu:** ele disparava por tempo, num celular que ainda
estava decodificando o mapa, e acusava "o modelo não carregou" sem haver falha. Agora só avisa quem
falhou de verdade — depois das três tentativas, com o motivo real — e existe um aviso separado de
"ainda carregando" aos 30 s.

## Nascimento no chão (2.6.5)

"o modelo do gorilla n carrega, e fica embaixo da terra". O `spawnPos()` do jogo devolvia coordenadas
fixas (`3,60 · 6,30 · -6,49` para quem já jogou, `59,32 · 17,21 · -23,61` para quem é novo). Se elas
caem dentro do terreno, o jogador começa **enterrado**: não vê o mapa, não vê o próprio corpo, e o
resgate por `floorMin` o devolvia para o mesmo lugar — daí a impressão de "o modelo não carrega".
Agora:

* `spawnPos()` usa o ponto que o `loadMap()` **já calculava** (`spawn`, um raio para baixo sobre o
  mapa) e, por segurança, refaz o raio de 80 m acima dele; o jogador nasce **1,12 m acima do chão**;
* a cada quadro, um raio de 8 m acima dos pés devolve o jogador para cima do terreno se ele acabar
  embaixo dele (queda, mapa recarregado, nascimento herdado).

## Primeira pessoa: os braços do jogador (2.6.10)

Pedido: **"bota os braços do gorilla como se fosse o nosso, o gorilla é o nosso personagem, e nós
olha como se fossemos ele"**. A pesquisa (GameSpot, Kotaku, UploadVR, Steam) diz o que o Gorilla Tag
faz com o boneco do jogador: o avatar **não tem pernas**, o corpo é **cortado no tronco** e, em
primeira pessoa, o jogador vê de si **os próprios braços e punhos** — não vê a cabeça, não vê o
tronco por dentro. É essa a régua usada aqui.

`tools/gorilla-rush/parts/bracos.js` entra no laço por quadro (`adapt.mjs`, âncora no estado das
mãos) e resolve três coisas medidas no modelo de verdade (three r128 + `assets/gorila-tag.glb`, com a
câmera no olho e o campo da lente Cardboard: 80° na horizontal ≈ 93° na vertical):

* **Descanso dentro da tela.** `hl` era `(-0,32 · -0,62 · 0,50)` — 51° abaixo do centro, a 0,86 m.
  Com o campo da lente isso é o canto de baixo: **1,2 % da tela** coberta pelos braços. Agora é
  `(-0,20 · -0,30 · 0,55)`: **14,2 %**, com antebraços e punhos vindo de baixo, como no Gorilla Tag.
* **A mão rastreada não sai do campo.** O mapeamento da imagem era `(s.y-.5)*3,2-.15` **sem teto**:
  uma mão em y = 0,8 virava 1,11 m abaixo do olho — o braço inteiro fora da tela (o "os braços não
  aparecem"). `nvMaoAlvo()` usa ganho 2,2 com piso em -0,58 m, teto em +0,12 m, profundidade entre
  0,42 m e 0,85 m e lado em ±0,78 m.
* **O braço sai do ombro.** `nvBracoAlvo()` monta o alvo a partir de `upper_arm_L/R` (o ombro real do
  modelo) e corta no alcance `ARM` — antes o limite partia de um ponto chutado 12 cm à frente do
  olho, e o braço dobrava no lugar errado.

A cabeça do jogador continua fora de vista na partida (`LM.head.scale = 0,001`, como em 2.6.6) e o
mesmo `pl` é clonado para os remotos — lá a cabeça e as pernas existem, porque é o gorila que os
outros jogadores veem. O corpo **não** é apagado (`pl.visible = false` deixaria os remotos sem nada).

## O corpo visto de dentro: por que "o gorilla não aparece" (2.6.6)

O `build()` foi medido no Node, contra o GLB de verdade (texturas removidas para caber na memória):
ele **não lança**, devolve `pl` e `LM`, chama `chk()` uma vez, e a caixa do mundo é
`[[-0,47 · -1,30 · -0,30], [0,45 · 0,41 · 0,29]]` — com os ossos `maoL`, `maoR`, `cabeca`, `corpo`,
`ombroL`, escala 1,313, até 2 filhos. Ou seja: o boneco era montado. O problema estava em como ele
era **visto**, e havia dois caminhos para "não aparece":

* **Câmera dentro do corpo.** A caixa acima mostra que o peito do jogador envolve a origem — que é
  onde fica a câmera. O modelo do HTML antigo é de duas faces (`doubleSided`), então de dentro do
  peito a câmera desenhava o **lado de dentro** do pelo: uma parede que tapava o mapa ou, dependendo
  do ângulo, nada. `nvFrenteSo(pl)` (`parts/esqueleto.js`) força `THREE.FrontSide` nos materiais do
  corpo do jogador — é o que qualquer jogo em primeira pessoa faz — e é chamado depois de
  `cloneMats(pl, mats); paint(mats, color)` em `adapt.mjs`.
* **Modelo órfão na origem.** Quando uma etapa de `build()` falhava no meio, o modelo pela metade
  **ficava na cena** — plantado na origem do mundo, embaixo do mapa — enquanto `LM` continuava
  apontando para o corpo reserva já removido. `nvModeloFalhou(e)` (`parts/model.js`) remove o modelo
  pela metade, zera `pl`/`LM` e chama `nvCorpoReserva()` de novo, com o motivo em `NV_MODEL`. A
  ordem de `build()` também mudou: a reserva só **sai** no fim (`chk();nvCorpoSai()`), depois de
  tudo dar certo.

## O menu do jogo voltou a ser o menu do jogo (2.6.6)

"o jogo HTML só vai participar do next ... o menu inicial do gorilla vai continuar". A 2.6.5 escondia
`#lobby`/`#bg` via `.nv-boot` e ligava a partida sozinha. Agora:

* `parts/game.css` não esconde mais nada; a página usa a classe `nv-boot-lobby` (só o "modo de jogo"
  por cima do menu);
* `enter()` só automático com `auto=1` (JOIN/sala) ou quando `START_MODE !== 'solo'`; a biblioteca
  abre no menu do jogo, com STYLE e PLAY;
* o menu de dentro do jogo (mirado pelo giroscópio, `NVIG`) perdeu a parte de aparência e ficou com
  GORÁFICOS · TELA · MOVIMENTO · RASTREIO · SALA · SAIR DA SALA · VOLTAR AO JOGO · SAIR DO JOGO;
* **aparência saiu das Configurações do app**: a Aba 5 (acessórios) foi apagada de
  `web/src/entry-menu.js` (`renderGorillaAccessoriesPage`, os handlers `data-entry-gorilla-color` e
  `data-entry-gorilla-acc-set`), `web/src/gorilla-rush.js` não manda mais `col`/`accG/accH/accC`/`accY`
  no payload, e `NextVrActivity.gorillaQueryFromJson()` não os repassa mais para a página;
* `NextVRGame.stage('lobby')` marca o menu como "o jogo abriu" — sem isso o vigia de 12 s do app
  fecharia o jogo enquanto o jogador ainda escolhia a aparência.

## Limites conhecidos

* Como as mãos vêm do rastreio do app, o alcance e o enquadramento dependem da câmera do NextVR
  (mesma usada pela interface). Fora do APK — a página sozinha no navegador — o jogo ainda abre o
  MediaPipe dele, para não ficar sem mãos.
* O servidor é relé, não autoridade: quem simula o pega-pego é o cliente do anfitrião (como era no
  jogo original). Se o anfitrião sai, o servidor promove o próximo e a partida continua.
* Sem headset no ambiente de desenvolvimento: o que os testes garantem é o protocolo, a fiação da
  interface e o asset gerado — "ficou bom na tela" depende do teste no aparelho.
