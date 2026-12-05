// Dados estáticos do menu de entrada NextVR v2.0.0.
export const ENTRY_VERSION = 'v2.0.0';
export const ENTRY_VERSION_ALPHA = 'v2.0.0 (Alpha)';
export const ENTRY_SUBTITLE = 'ENTRE EM OUTRO MUNDO';
export const ENTRY_TAGLINE_TOP = 'MAIS QUE UM APP';
export const ENTRY_TAGLINE_BOTTOM = 'UMA NOVA FORMA DE VER';

export const ENTRY_COLLABORATORS = Object.freeze([
  'NeyVR',
  'Faylan',
  'NanyGata',
  'JocaVR',
  // Pedido do usuário: "bota o nome welli com Verificado". Entra no fim da lista, com o mesmo selo
  // vermelho dos outros (o selo é o `data-collab-verified` que todo colaborador recebe).
  'welli',
  // E depois: "bota o nome Ryuzaki com o verificado nos colaboradores".
  'Ryuzaki',
]);

export const ENTRY_VERIFIED_NAMES = Object.freeze([
  'NeyVR',
  'Faylan',
  'NanyGata',
  'JocaVR',
  // Também vale no Login/Perfil: quem digitar "welli" ganha o selo verificado ao lado do nome.
  'welli',
  'Ryuzaki',
]);

export function isVerifiedProfileName(name) {
  const clean = String(name || '').trim().toLowerCase();
  if (!clean) return false;
  return ENTRY_VERIFIED_NAMES.some(v => v.toLowerCase() === clean);
}

export const ENTRY_COLLABORATOR_BIOS = Object.freeze({
  NeyVR: 'o Dono absoluto mais aurudo do planeta.',
  Faylan: 'o desenvolvedor mais sabido de todo o universo muita aura',
  NanyGata: '',
  JocaVR: 'o portador de jogos mais importante do planeta aurudo 67',
  Ryuzaki: 'o estrategista do aurudo, sempre um passo à frente',
});

export const ENTRY_ABOUT_TITLE = 'NextVR — realidade aumentada';

export const ENTRY_ABOUT_PARAGRAPHS = Object.freeze([
  'O NextVR é um projeto de realidade virtual criado para transformar a maneira como você interage com o mundo digital usando apenas um celular e um VR Box.',
  'Nosso objetivo é aproximar a experiência de dispositivos como o Meta Quest, trazendo recursos como Hand Tracking, ambientes virtuais imersivos e uma interface moderna, futurista e intuitiva.',
  'Estamos desenvolvendo o NextVR para levar a realidade virtual a mais pessoas, sem precisar de equipamentos caros. Cada atualização representa um novo passo rumo a uma experiência mais completa, interativa e acessível.',
  'NextVR — Mais que um app, uma nova forma de ver.',
]);

export const ENTRY_ABOUT_TEXT = [ENTRY_ABOUT_TITLE, ...ENTRY_ABOUT_PARAGRAPHS].join('\n\n');

export const ENTRY_UPDATES = Object.freeze([
  {
    id: 'mao-antiga-de-volta-bracos-do-gorila-na-tela',
    tag: 'A MÃO ANTIGA DE VOLTA · OS BRAÇOS DO GORILA SÃO OS SEUS · PRIMEIRA PESSOA',
    time: 'Agora',
    heading: 'A Mão Voltou a Ser a de Antes e o Gorila Agora Tem os Braços Dele na Sua Frente',
    desc: 'A MÃO: você pediu e está desfeito — a mão de palito saiu e voltou o rastreio ANTERIOR, o da malha de 21 pontos com o filtro por junta. O app volta a publicar a mão do detector com o conserto de osso, o limite de alcance por dedo e o filtro de cada junta, e o desenho volta a ser a mão de sempre (as cinco cadeias de dedo, sem a pá rígida). O que tinha vindo na 2.6.9 para o jogo continua: o rastreio mais rápido, a mão segurada quando o detector a perde e a janelinha de carregamento. '
      + 'OS BRAÇOS DO GORILA: "o gorilla é o nosso personagem, e nós olha como se fossemos ele". A pesquisa é de como o Gorilla Tag faz o boneco do jogador: sem pernas, o corpo cortado no tronco e, em primeira pessoa, o que o jogador vê de si são OS PRÓPRIOS BRAÇOS e os punhos. Era isso que faltava aqui. O jogo só posicionava o braço quando havia mão detectada — com a mão parada, o gorila ficava sem braço nenhum na tela, e o descanso das mãos estava no canto de baixo da lente (medido no modelo: só 1,2 % da tela coberta pelos braços). '
      + 'Agora o braço é posicionado em TODO quadro: sem mão, os dois punhos descansam na parte de baixo da tela (14,2 % da tela, medido); com mão, o braço vai para onde ela está. A mão rastreada também ganhou piso e teto no mapeamento — antes uma mão baixa no quadro virava um braço 1 m abaixo do olho, fora do campo de visão, e era o "os braços não aparecem". E o braço passou a sair do OMBRO de verdade do modelo, não de um ponto chutado na frente do olho: ele dobra no lugar certo e o punho não atravessa o peito. A sua cabeça e o seu tronco continuam fora da sua vista, como no Gorilla Tag — e os outros jogadores continuam vendo o seu gorila inteiro.',
  },
  {
    id: 'mao-de-palito-gorilla-mais-leve-janelinha-de-carregando',
    tag: 'MÃO DE PALITO · GORILLA MAIS LEVE · JANELINHA DE CARREGANDO',
    time: 'Agora',
    heading: 'A Mão Virou um Palito Rígido que Não Sai do Lugar, o Gorilla Rush Ficou Mais Leve e o Carregamento Ganhou uma Janelinha',
    desc: 'A MÃO: você mandou apagar o rastreio antigo e fazer um leve, "que quase não sai da mão, pode ser de palito mesmo". Saiu a MALHA. Os 21 pontos não são mais a mão do detector (com o conserto de osso, o limite de alcance por dedo e o filtro por junta, que era de onde vinha a mão que deforma e treme): agora o app MEDE SÓ A BASE — o centro da palma, a direção do pulso para a base do dedo médio e o tamanho da palma — e reconstrói a pá a partir dela. A forma é rígida por construção, então dedo não estica, mão não entorta e, parada, não vibra. O desenho é o de palito: os dedos são tocos na linha dos nós e o polegar fica recolhido na lateral. '
      + 'O que NÃO mudou: a pinça e o punho continuam sendo medidos nos dedos de verdade (é o que clica e o que pega as janelinhas), e a mão continua sendo segurada quando o detector a perde. '
      + 'O GORILLA: com o jogo na tela, o app parou de converter a câmera e de desenhar o mundo atrás dele — trabalho que ia direto do orçamento do jogo. Na página, a física passou de até 8 subpassos para no máximo 4 (compasso de 25 cm, mesma trajetória), a sombra do mapa deixou de ser refeita a cada 3 quadros com o sol parado (só quando o jogador sai do lugar) e a página não filtra de novo a mão que o app já filtrou. '
      + 'A JANELINHA: abrir o Gorilla Rush deixou de ser uma tela parada sem explicação. Agora entra uma janela flutuante de verdade, no mundo, na frente do olho: ela começa no toque em JOGAR, muda para "abrindo o jogo" quando o app confirma a tela e a página do jogo tem a dela, com a barra andando pelo que já foi montado de verdade (mapa, depois modelo do gorila) — não por relógio.',
  },
  {
    id: 'hand-tracking-rapido-perfil-de-jogo',
    tag: 'RASTREIO · MÃO MAIS RÁPIDA · NO GORILLA O RASTREIO É OUTRO (E A MÃO NÃO SAI)',
    time: 'Agora',
    heading: 'O Hand Tracking Ficou Mais Rápido e, no Gorilla Rush, Ele É Outro: Rápido e Sem Largar a Mão',
    desc: 'A INTERFACE: o filtro anti-trem ficou mais rápido sem voltar a tremer. O corte de repouso subiu (2,2 Hz em vez de 1,2) e a reação ao movimento mais que dobrou (beta 20 em vez de 6): com a mão parada o tremor residual continua cortado, mas a bolinha e o raio deixam de "chegar atrás" da mão. O atraso ao mover caiu de ~0,007 para ~0,003 do campo, e a pinça continua sem passar pelo filtro. '
      + 'NO GORILLA RUSH você pediu outro rastreio — e agora é outro. Não existe um segundo detector no aparelho, então o que muda é o PERFIL com que o rastreio do app roda dentro da partida. O rastreio da interface é DESLIGADO ali (nada de cursor, nada de filtro de ponteiro) e entra o perfil de jogo: '
      + 'filtro muito mais leve (o braço responde no primeiro quadro de movimento — antes a mão do gorila chegava atrás do corpo), zona morta menor (sem degrau no pulso) e sondagem de segunda mão com metade da frequência, o que devolve latência a cada quadro. '
      + 'E A MÃO NÃO SAI: quando o detector perde a mão (batendo no chão, saindo do enquadramento, uma na frente da outra), o braço continua na tela por até 1,2 s (era 0,7 s), andando pela velocidade medida com força decrescente — antes ele ficava parado no ar depois de 0,2 s e, passado o tempo, ficava PENDURADO para sempre (bug corrigido nesta rodada). Passado o 1,2 s, a mão sai de verdade. '
      + 'E o detector de mãos não é mais reconstruído a cada abertura do jogo (isso custava centenas de ms e apagava o histórico de rastreio — mão lenta nos primeiros segundos): ele é reaproveitado.',
  },
  {
    id: 'anti-treme-6dof-sem-deriva-soco-sem-janelinha',
    tag: 'CORREÇÃO · MÃO SEM TREMER · 6DOF SEM DERIVA · O SOCO NÃO ABRE MAIS JANELINHA',
    time: 'Agora',
    heading: 'A Mão Parou de Tremer, o 6DoF Parou de Andar Sozinho e o Soco Não Abre Mais Nada',
    desc: 'A MÃO: agora existe um filtro anti-treme de verdade no rastreio. O detector devolve a mão parada com ~1 px de ruído por quadro, e o braço, a bolinha e o raio ficavam respirando com isso. Entrou um filtro adaptativo (One Euro) com zona morta: PARADO ele filtra muito e o tremor praticamente some; ANDANDO ele filtra pouco, então a ponta do dedo continua chegando junto com a mão — pinça e toque direto não ficaram moles. O mesmo filtro foi para o braço do gorila no jogo. Os gestos (pinça e punho) NÃO passam pelo filtro: atrasar a borda do gesto viraria clique perdido ou clique fantasma. '
      + 'O 6DOF: o mundo andava sozinho. Eram três coisas somadas. (1) Foco automático e exposição da câmera produzem um fluxo ótico pequeno e CONSTANTE mesmo com a pessoa parada, e ele era somado a cada quadro — agora esse viés é medido com a pessoa parada e descontado quando ela anda. (2) O resto de fluxo não confirmado ficava guardado e saía de uma vez, um pulo de até 17 cm no instante em que você começava a andar — agora tem teto e não vira solavanco. (3) Um impacto isolado no acelerômetro (a mão batendo no aparelho, o celular sendo ajeitado) liberava o andar por meio segundo; agora o acelerômetro precisa confirmar DOIS passos de verdade. E se ficar meio segundo sem passo nenhum, a câmera volta exatamente para a âncora do mundo. Caminhar devagar continua andando, e o limiar para andar não mudou. '
      + 'O SOCO: você mandou tirar, e saiu inteiro. Fechar a mão por 2 segundos abria um "Menu Rápido" numa janelinha flutuante no meio do campo de visão — e como ela respondia ao mesmo gesto que move as janelas, dava para arrastá-la sem querer no meio da partida. O gesto, a janela e o interruptor saíram; fechar a mão agora só fecha a mão. O menu do próprio jogo continua igual.',
  },
  {
    id: 'gorilla-lentes-webxr-menu-do-jogo-gorila-visivel',
    tag: 'CORREÇÃO · LENTES COMO AS DO WEBXR · GORILA NA TELA · MENU DE APARÊNCIA DE VOLTA AO JOGO',
    time: 'Agora',
    heading: 'As Lentes Ficaram Como as do WebXR, o Gorila Apareceu e a Aparência Voltou para o Menu do Jogo',
    desc: 'AS LENTES: você estava certo de novo — o retângulo arredondado da rodada anterior também não era a lente do WebXR. No WebXR a página NÃO desenha lente nenhuma: ela desenha cada olho de tela cheia, e quem curva a imagem é a lente física do visor. Era isso que faltava aqui: o passe de correção com recorte saiu INTEIRO (não é mais um formato novo, é a ausência da máscara). Cada olho é agora uma metade da tela, do tamanho dela, desenhada direto, sem textura intermediária — o que também gastou metade dos desenhos por quadro. O que continua valendo é o preset da Cardboard 2015: 80° de campo por olho e 67 mm entre os olhos. O mesmo foi feito no jogo de avião. '
      + 'O GORILA: o corpo do jogador envolve a câmera (o peito vai de -1,30 m a +0,41 m em volta dos olhos), e o modelo que veio do HTML antigo é de duas faces — de dentro do próprio corpo a câmera via o LADO DE DENTRO do pelo, uma parede que tapava o mapa (ou nada). Agora o corpo do jogador descarta as faces de trás e só as de frente aparecem: é assim que os jogos em primeira pessoa desenham o corpo. E a montagem do modelo ganhou rede de segurança: se alguma etapa falhar, o modelo pela metade sai da cena e o CORPO RESERVA volta — antes ele ficava plantado na origem do mundo, embaixo do mapa, com o jogo apontando para um boneco que já não existia. '
      + 'A APARÊNCIA: como você pediu, o jogo HTML agora só participa pelo NextVR, e o menu de escolher a aparência SAIU das Configurações (a aba 5 inteira, com as cores, os óculos, o chapéu e a roupa). O MENU INICIAL DO GORILA CONTINUA: é ele que abre agora quando você entra, com STYLE e PLAY, e é lá que a aparência é escolhida. O app não manda mais cor nem acessório para o jogo. O rastreio de mão continua sendo o do NextVR, mexendo os braços dele.',
  },
  {
    id: 'gorilla-modelo-antigo-lentes-retangulo-chao',
    tag: 'CORREÇÃO · O GORILA DO HTML ANTIGO ENTROU NO JOGO · LENTES COMO AS DO APP · NASCIMENTO NO CHÃO',
    time: 'Agora',
    heading: 'O Gorila É o do Jogo Antigo, as Lentes Ficaram Como as do NextVR e Ele Nasce no Chão',
    desc: 'O GORILA: você pediu e está feito — o modelo do gorila é o do HTML antigo, o mesmo que você jogava. Ele saiu de dentro daquele arquivo (o rig que viaja comprimido nele, "Customizable Gorilla Tag Monkey Model", de YouthfulPat501, licença CC-BY-4.0) e entrou no jogo no lugar do modelo que não aparecia. Os nomes dos ossos dele são outros, então o jogo traduz o esqueleto na chegada e cria o osso da palma que faltava: com isso a sua mão continua movendo o braço dele pelo mesmo caminho de sempre — é o nosso personagem, e quem mexe os braços é o rastreio de mão. '
      + 'EMBAIXO DA TERRA: o jogador nascia numa coordenada fixa que cai DENTRO do terreno — começava enterrado, sem ver o mapa e sem ver o próprio corpo, e o resgate devolvia para o mesmo lugar. Agora o nascimento vem do próprio mapa (um raio de cima para baixo acha o chão) e existe resgate: se o jogador acabar sob o terreno, ele sobe para cima dele. '
      + 'A SETA: a seta do chão saiu, como você pediu. '
      + 'AS LENTES: não são mais um círculo. O recorte passou a ser um RETÂNGULO DE CANTOS ARREDONDADOS, que é o formato que o NextVR desenha fora do jogo (e o do WebXR) — mesmas contas, mesmo tamanho de imagem, outro formato. O mesmo ajuste foi feito no jogo de avião.',
  },
  {
    id: 'gorilla-corpo-reserva-lentes-menores',
    tag: 'CORREÇÃO · O GORILA NUNCA FICA SEM BONECO · LENTES MENORES, NO TAMANHO DA INTERFACE DO NEXTVR',
    time: 'Agora',
    heading: 'O Gorila Tem Corpo Sempre, e as Lentes Ficaram no Tamanho do NextVR Fora do Jogo',
    desc: 'O BONECO: o modelo do gorila é um arquivo grande, com as texturas embutidas, e quando alguma etapa dele falha no aparelho o jogo ficava SEM corpo e SEM braços. Agora existe um CORPO RESERVA, montado com formas simples (tronco, cabeça com olhos, braços e mãos), que aparece desde o primeiro quadro — antes mesmo de o modelo grande terminar de carregar. Ele usa os MESMOS nomes de ossos do modelo original, então a sua mão continua movendo o braço dele exatamente igual. Quando o modelo de verdade chega, ele toma o lugar do reserva: ou é o gorila original, ou é este — nunca o vazio. '
      + 'AS LENTES: você pediu para diminuir, e o erro era meu. A correção da lente estava aplicada ao contrário e AMPLIAVA o centro da imagem em 1,6 vez — por isso tudo parecia grande. Agora a conta é a mesma do SDK do Cardboard que o NextVR usa fora do jogo: a imagem fica um pouco menor que a tela e o círculo dela ocupa 86 % do olho, com o anel preto em curva em volta. É o mesmo tamanho da interface do NextVR, com os mesmos 67 mm entre os olhos e os 80° de campo. '
      + 'O mesmo ajuste foi feito no jogo de avião, que usa a mesma lente.',
  },
  {
    id: 'gorilla-boneco-lentes-67-bordas',
    tag: 'CORREÇÃO · O BONECO DO GORILA CARREGA SEMPRE · LENTES CARDBOARD COM 67 MM · BORDAS ARREDONDADAS',
    time: 'Agora',
    heading: 'O Gorila Sem o Aviso de "Modelo Não Carregado", as Lentes com 67 mm e as Bordas Deixaram de Ser um Quadrado',
    desc: 'O AVISO DO BONECO: o recado "o modelo do gorila não carregou" aparecia por TEMPO — 8 segundos depois de o jogo abrir, se o boneco ainda não estivesse na tela. Num celular que ainda está decodificando o mapa, 8 segundos não é falha: é demora, e o aviso aparecia sem haver problema. Agora o boneco é carregado em TRÊS caminhos, do mais compatível para o mais simples: primeiro pelas bordas por imagem clássica (o motor 3D tenta buscar a textura embutida por um caminho que o navegador do celular costuma recusar, e uma textura recusada derrubava o modelo INTEIRO); depois pelo caminho padrão; e, se os dois falharem, o corpo aparece sem as texturas — melhor um gorila branco do que nenhum. Só depois das três tentativas o app recebe um aviso, e agora ele vem com o MOTIVO real. Se estiver só demorando, o recado é outro ("ainda carregando", aos 30 s). '
      + 'AS LENTES: a distância entre os olhos passou a 67 mm — era 64 mm — tanto no Gorilla Rush quanto no Cockpit VR, mantendo a lente do Google Cardboard 2015 (os mesmos coeficientes oficiais, k1 0,441 e k2 0,156) e os 80° por olho. '
      + 'AS BORDAS: você estava certo, a imagem era um quadrado com moldura preta em volta. A correção da lente esticava a amostra para FORA da imagem em quase toda a tela, então só uma área pequena no meio aparecia — e o resto ficava preto, com o corte em esquadro. Agora a correção é medida pelo canto do olho: no canto a imagem encosta exatamente na borda, e a tela INTEIRA de cada olho fica preenchida. O último anel escurece em curva, como a lente redonda da caixa, em vez do corte reto que fazia o quadrado. E, para a imagem não encolher ao ser corrigida, cada olho é desenhado um pouco mais aberto do que o campo que você vê — o campo entregue continua sendo o do NextVR.',
  },
  {
    id: 'cockpit-qualidade-e-sem-travamento',
    tag: 'COCKPIT VR · MAIOR QUALIDADE E MENOS TRAVAMENTO NO MESMO VOO · 900 PX POR OLHO',
    time: 'Agora',
    heading: 'O Jogo de Avião Ficou Mais Nítido e Parou de Engasgar no Meio do Voo',
    desc: 'MAIS QUALIDADE: cada olho agora é desenhado em 900 px de altura (era 560 px) — quase o triplo de pixels — e o cenário completo volta a ser o padrão: campos, árvores e nuvens, sem o modo leve ligado por conta própria. A imagem também estava ALARGADA: o olho era desenhado numa proporção fixa (1,26) e esticado numa meia-tela de ~1,07, então tudo saía mais largo do que é. Agora a textura de cada olho nasce com a proporção exata da meia-tela e a câmera de cada olho usa essa mesma proporção — inclusive depois de girar o celular. '
      + 'E MENOS TRAVAMENTO: o engasgo que voltava de tempos em tempos era eu mesmo. Para segurar o quadro, a resolução caía e subia a cada 1,2 segundo, em passos de 6 %, e cada mudança joga fora e recria duas texturas grandes — era isso que aparecia como um soluço no meio do voo. Agora a resolução anda em DEGRAUS fixos (1 · 0,9 · 0,8 · 0,72 · 0,64 · 0,56 · 0,5 · 0,45), com histerese larga (só cai acima de 26 ms por quadro, só sobe abaixo de 17 ms) e 4 segundos entre uma decisão e outra. Quando o tamanho não muda, nada é recriado. Celular mais fraco já começa num degrau abaixo, em vez de descobrir isso no meio do voo. '
      + 'O RASTREIO DE MÃO DO JOGO: ele roda no mesmo thread do desenho e era o maior consumidor de quadro. Em voo passa a rodar a ~20 Hz (o suficiente para o manche e para piscar), sobe quando o aparelho está folgado e quase para quando não há mão na tela há 3 segundos. O 6DoF continua igual: o piso de emissão do passo lento não foi tocado. '
      + 'PARA CONFERIR NO APARELHO, sem nada escrito na tela: abra a página do jogo e rode __nvPerf() — ele diz a resolução escolhida, o degrau, o MSAA, os milissegundos por quadro e o intervalo do rastreio de mão.',
  },
  {
    id: 'gorilla-rush-cardboard-maos-grudadas-seta-ryuzaki',
    tag: 'GORILLA RUSH · LENTES DA CARDBOARD 2015 · MÃOS DO APP GRUDADAS NA MÃO · SETA DE DIREÇÃO · RYUZAKI VERIFICADO',
    time: 'Agora',
    heading: 'As Lentes do Google Cardboard no Gorilla Rush, a Mão que Não Some, a Seta que Diz Para Onde o Gorila Vai e o Ryuzaki Verificado',
    desc: 'AS LENTES DO GOOGLE CARDBOARD 2015: o jogo de gorila passou a desenhar cada olho numa textura de meia tela e a corrigir a imagem com os coeficientes oficiais da lente Cardboard v1 (k1 0,441 · k2 0,156 · 80° por olho · 64 mm entre os olhos) — os MESMOS números que o jogo de avião usa e que já foram aprovados no seu VR Box. Nada de imagem pequena no canto: um olho em cada metade da tela. '
      + 'AS MÃOS FICAM GRUDADAS: quando o rastreio do app perdia a mão por um instante, o braço do gorila despencava e a mão sumia — e era isso que dava a sensação de "não tem mão no jogo". Agora a última mão boa continua valendo por até 700 ms, com até 220 ms de continuação do movimento (a mão segue o caminho em vez de congelar), e ela entra no jogo no mesmo formato de 21 pontos que o jogo já usava. Quem rastreia é o NextVR: a câmera do jogo não abre, e o rastreio do NextVR só é desligado na interface — o jogo recebe os quadros dele. '
      + 'A SETA PARA ONDE ELE VAI: um pedaço de seta no chão, discreto (42 % de opacidade), logo à frente do gorila e acompanhando a direção da cabeça — quando você olha para o lado, ela aponta para onde o gorila vai andar. Ela só existe durante a partida; fora do jogo não aparece nada. '
      + 'E O RYUZAKI ENTRA VERIFICADO na lista de colaboradores, com o selo vermelho, ao lado do welli — o estrategista do aurudo, sempre um passo à frente.',
  },
  {
    id: 'gorilla-rush-lentes-corrigidas-boneco',
    tag: 'CORREÇÃO · GORILLA RUSH: AS LENTES ESTÃO CERTAS, O GORILA TEM BRAÇOS DE NOVO E O HAND TRACKING MOVE O BRAÇO · ÍCONE NOVO',
    time: 'Agora',
    heading: 'As Lentes Cabem na Tela, o Gorila Voltou a Ter Braços na Frente e a Sua Mão Move o Braço Dele',
    desc: 'AS LENTES: o que aparecia eram DOIS QUADRADINHOS no canto de baixo, com o resto preto. O motivo era conta dobrada: o motor 3D já multiplica a área de desenho pela densidade da tela, e eu multiplicava de novo — cada olho ficava com um quarto da tela em vez de metade. Agora o desenho usa as unidades de tela normais, com os mesmos 80° por olho e os mesmos 64 mm entre os olhos da lente Cardboard 2015 do NextVR: olho esquerdo na metade esquerda, olho direito na metade direita, tela cheia. '
      + 'O BONECO: ele não tinha "sumido" do jogo — ele nunca chegava a aparecer. As duas mãos em repouso ficavam 1,05 m ABAIXO da câmera e praticamente coladas no corpo (z 0,02), fora de qualquer campo de visão; sem mão rastreada, não havia braço nenhum à vista. Agora elas descansam à frente e abaixo, como no Gorilla Tag, e é ali que a sua mão aparece. '
      + 'O HAND TRACKING: quem entrava pelo botão ENTRAR da aba 4 podia ficar com o jogo SEM mãos para sempre. O rastreio do app tinha um portão "o menu de entrada está à vista? então não manda mão", e o JOIN abre o jogo justamente antes de esse menu sair da frente — os quadros eram jogados fora nesse caminho (pela Biblioteca funcionava). O portão continua valendo para a interface e deixou de valer para o jogo. Além disso, quem manda em qual braço é qual é o rastreio (esquerda/direita de verdade), não a posição na imagem: com as mãos cruzadas os braços não trocam mais. '
      + 'MAIS DUAS COISAS QUE APARECERAM NO CAMINHO: se o modelo do gorila ainda não tivesse carregado, um quadro do jogo quebrava o laço antes de desenhar (tela preta na largada) — agora o mundo desenha e o boneco entra quando chega; e se o modelo não carregar, isso vira aviso na janela do app em vez de um jogo sem boneco e sem explicação. '
      + 'E O ÍCONE NOVO: a árvore de Natal com o chapéu do Papai Noel no logo roxo é o ícone do aplicativo, em todas as densidades.',
  },
  {
    id: 'gorilla-rush-lentes-maos',
    tag: 'GORILLA RUSH · MESMAS LENTES DO NEXTVR · HAND TRACKING DO APP · TELA SÓ COM O JOGO · ABA 5 DOS ACESSÓRIOS',
    time: 'Agora',
    heading: 'O Gorilla Rush Recebe as Lentes e as Mãos do NextVR, a Tela Fica Só com o Jogo e os Acessórios Ganham a Aba 5',
    desc: 'AS MESMAS LENTES: o jogo desenhava os dois olhos dele com FOV 70 e sem contar o pixel ratio da tela, e no aparelho isso saía torto. Agora o desenho passa pelas lentes do NextVR — os MESMOS números da Cardboard 2015 que o app usa nos jogos dele: 80° por olho, 64 mm entre os olhos e meia tela por olho, com o recorte medido no buffer de verdade. É a lente do VR Box que fecha a imagem, como no resto do NextVR. '
      + 'HAND TRACKING DE VERDADE: antes o jogo abria a câmera dele e o MediaPipe dele — só que a câmera do aparelho é UMA e estava com o app, então o jogo ficava sem mãos. Agora quem rastreia é o NextVR (o mesmo rastreio das mãos da interface, com os 21 pontos e o filtro que já existia) e cada quadro é entregue ao jogo no formato que ele já entendia. A câmera do jogo não abre mais. '
      + 'SEM TEXTO NA TELA: saíram a faixa de estado, o contador de FPS, o aviso de carregamento e o nome da sala. Sobrou o jogo. O estado (conectando, sozinho, sala) vai para o diagnóstico e para o app, que mostra a janela de problema quando a partida não abre — erro continua visível, só não fica escrito por cima do gorila. '
      + 'ABA 5 · ACESSÓRIOS: os acessórios saíram da aba do Gorilla Tag e ganharam uma aba só deles, cada um no seu campo — COR, ÓCULOS, CABEÇA e ROUPA — com todas as opções à vista para escolher direto, sem botão que fica girando entre elas. A primeira opção de cada campo continua NENHUM. '
      + 'E O WELLI ENTRA VERIFICADO: o nome dele aparece na lista de colaboradores com o selo de verificado, como os outros.',
  },
  {
    id: 'gorilla-rush-online',
    tag: 'GORILLA RUSH NO LUGAR DO GORILLA TAG · 4ª ABA · ONLINE NO NOSSO SERVIDOR',
    time: 'Agora',
    heading: 'Gorilla Rush: o Jogo Entra Direto, a Skin e a Sala Ficam na Aba 4, e o Online é um Servidor Nosso',
    desc: 'O GORILLA TAG QUE EXISTIA NO APP SAIU DA FRENTE: a tile da Biblioteca agora abre o GORILLA RUSH — o arquivo HTML que você entregou — em tela cheia, com o estéreo, o mapa e o rastreio de mão que já vêm dentro dele. '
      + 'NADA DE SERVIÇO DE TERCEIROS: o online do jogo usava o PeerJS público. Ele saiu, e entrou o NOSSO servidor (server/gorilla-rush), que roda num PC da mesma rede Wi-Fi ou em qualquer VPS. '
      + 'ENTRA SEM SKIN: o gorila nasce sem acessório nenhum; a cor, o óculos, o chapéu e a roupa são escolhidos de pé, antes de pôr o celular no VR Box. '
      + 'A ABA 4 "GORILLA TAG" tem a sala (código ou pública), o modo (Casual, Pega-pego, Infecção), a skin, os gráficos, a tela de dois olhos, o movimento, o rastreio de mão e o endereço do servidor. O botão ENTRAR (JOIN) cai direto no jogo online, sem passar pela Biblioteca; quem quer jogar sozinho abre pela Biblioteca de Apps. '
      + 'E DENTRO DO JOGO TEM MENU: segure as DUAS MÃOS paradas à frente por 1,2 s (ou dois dedos na tela) e um painel aparece no mundo — você MIRE COM A CABEÇA, pelo giroscópio, e fica 0,9 s em cima do botão para acionar. Sem toque, sem controle, sem sair do jogo.',
  },
  {
    id: 'raio-tamanho-build-62',
    tag: 'AJUSTE · O RAIO VOLTOU AO TAMANHO DA BUILD 62 (CURTO) — E A BOLINHA CONTINUA PEQUENA',
    time: 'Agora',
    heading: 'Raio do Ponteiro no Tamanho da Build 62: Curto, sem Ficar Fino Demais',
    desc: 'O PEDIDO ERA DE TAMANHO, NÃO DE ESPESSURA: o raio estava indo quase até o alvo e tomando a tela, e a correção anterior tinha deixado ele FINO em vez de CURTO. Agora o trecho desenhado é exatamente o da BUILD 62: começa a 24% do caminho e termina a 42%, com a mesma espessura de antes (.0025 no raio azul da pinça, .0019 no ponteiro). '
      + 'O QUE NÃO MUDOU: a bolinha e o pingo continuam pequenos (o ponteiro não voltou a ser grande), o cursor continua à frente da mão e o clique continua caindo onde a bolinha está — o destino do raio é o mesmo de antes, só o pedaço que se desenha é que ficou curto, igual à build 62.',
  },
  {
    id: 'cockpit-vr-entra-direto',
    tag: 'CORREÇÃO · COCKPIT VR: UM TOQUE E VOCÊ JÁ ESTÁ NO AVIÃO (AVIÃO SORTEADO) · RAIO MENOR',
    time: 'Agora',
    heading: 'Cockpit VR Sem Menu no Caminho: Toca no Jogo e o Voo Começa Num Avião Sorteado',
    desc: 'PEDIU DIRETO E AGORA É DIRETO: tocar no Cockpit VR (na biblioteca ou na Loja) entra no voo na hora, com um avião SORTEADO entre os cinco — Cessna 172, Super Tucano, F-22, F-117 e F-35. O menu do NextVR deixou de ser o caminho para voar: ele era mais uma tela que podia não aparecer, e era exatamente isso que travava tudo ("não inicia e nem o menu do jogo aparece"). O menu continua existindo para ajustes, mas ninguém precisa passar por ele. '
      + 'E SE ALGO DER ERRADO, APARECE NA TELA: quando o jogo abre, a página diz isso ao app; se o app não receber essa confirmação em 6 segundos, surge uma janela dizendo em que etapa parou, com o botão TENTAR DE NOVO. Dentro da janela do jogo, o primeiro que aparece é um aviso amarelo "Cockpit VR · abrindo o voo…": se você vir só ele, o HTML carregou e o problema é no script; se não vir nem ele, a janela não carregou. Sem mais tela preta em silêncio. '
      + 'O RAIO FICOU MENOR: o ponteiro, o pingo na mão, a espessura do raio e a bolinha da ponta encolheram (o raio estava grosso e a bolinha grande demais na tela). Nada mudou no alcance nem em onde o clique cai — só no tamanho do que se vê.',
  },
  {
    id: 'cockpit-vr-voo-direto-e-raio',
    tag: 'CORREÇÃO · COCKPIT VR ABRE NO VOO DIRETO · CURSOR E RAIO SAEM DA MÃO (A BOLINHA NÃO FICA MAIS PRA DENTRO)',
    time: 'Agora',
    heading: 'O Cockpit VR Entra no Avião na Primeira Pinça, e o Raio Aponta Para Onde Você Aponta',
    desc: 'DUAS COISAS, e as duas eram visíveis na tela do aparelho. '
      + 'PRIMEIRA: escolher o avião no menu do NextVR não abria o voo — a tela ficava no próprio menu. O motivo era o portão que eu tinha posto na rodada anterior: o app pedia a permissão de Câmera e só abria a página DEPOIS da resposta do Android. Quando o diálogo não voltava, o voo ficava esperando para sempre. Agora o voo abre na hora (a câmera é solta, a página entra em 0,9 s), a permissão é pedida em paralelo e, quando o Android responde, o jogo que já está na tela levanta as mãos dele sem precisar sair e entrar de novo. '
      + 'SEGUNDA: o cursor (a bolinha) e o raio. O alvo do raio era o MEIO DA PALMA, então o feixe saía das pontas dos dedos e voltava para dentro da mão — desenhado por baixo da própria silhueta, era exatamente a "bolinha do raio pra dentro". Agora o alvo é a mão APONTADA: o pulso cruzado com a base do dedo médio, esticado para fora, o que põe o cursor à frente das pontas dos dedos. Mover a mão continua movendo o cursor igual (sem ganho, sem viés, sem tremor extra); o que muda é que ele aparece fora da mão, no lugar para onde você está apontando. E como o cursor, o destino do raio e o hit-test do clique leem o mesmo número, o que você vê é onde você clica. '
      + 'Além disso: a folga do feixe para sair da silhueta subiu (com a mão perto da câmera ela ocupa metade da tela e o raio parava dentro dela), e a bolinha da ponta do raio agora aparece sempre no modo ponteiro, não só quando há um alvo embaixo. Se o voo não montar a tela em 12 segundos, o NextVR avisa na tela com o que o próprio jogo escreveu (biblioteca que faltou, mão, câmera) — em vez de ficar parado sem explicação.',
  },
  {
    id: 'cockpit-vr-voo-que-abre',
    tag: 'CORREÇÃO · COCKPIT VR (O JOGO DE AVIÃO): AGORA ABRE E VOA SEM DEPENDER DA INTERNET',
    time: 'Agora',
    heading: 'O Cockpit VR Abre de Verdade: Bibliotecas e Rastreio de Mão Viajam no APK, e a Tela Diz o Que Está Acontecendo',
    desc: 'O COCKPIT VR não abria — ou abria preto — por dois motivos concretos, e os dois saíram da frente. '
      + 'PRIMEIRO: o jogo buscava o three.js (o motor 3D), o carregador de modelos e o MediaPipe (o rastreio de mão dele) em CDN, na internet. Sem rede, ou com a rede bloqueada para o app, a página ficava esperando e o voo nunca montava. Agora essas bibliotecas e o RASTREIO DE MÃO DO JOGO viajam dentro do APK, entregues com o tipo certo (application/wasm, sem o qual o Chromium recusa o módulo do MediaPipe), e a internet virou só plano B. '
      + 'SEGUNDO: para as mãos do jogo funcionarem, o APP precisa ter a permissão de Câmera — antes, quem nunca tinha ligado o rastreio de mão do NextVR abria o voo com as mãos mudas. Agora a permissão é pedida antes de a página abrir, o NextVR solta a câmera antes de entregar a tela e não a toma de volta enquanto o voo estiver aberto. '
      + 'E mais: os botões que entregam a tela (VOAR · VR CARDBOARD e TELA ÚNICA) subiram para o alto do menu do Cockpit VR, presos na janela; antes ficavam abaixo de cinco aviões e seis ajustes e ninguém achava o começo. Os gráficos leves vêm ligados (o cenário cheio num celular dentro do VR Box parece travado) e continuam com interruptor no menu. '
      + 'Por fim, o jogo agora FALA na tela: no canto de baixo aparece uma linha de estado em português — quantas bibliotecas subiram, se o MediaPipe do jogo vê a mão e qual o recado da câmera. Se alguma etapa falhar, o motivo está escrito ali, em vez de uma tela preta.',
  },
  {
    id: 'library-store-games-hands',
    tag: 'CORRIGIDO · BIBLIOTECA DE APPS DE VOLTA, TODOS OS JOGOS NA LOJA & MÃOS QUE VOLTAM',
    time: 'Agora',
    heading: 'A Biblioteca de Apps Voltou, Todos os Jogos Estão na Loja e o Rastreio de Mão se Recupera Sozinho',
    desc: 'A BIBLIOTECA DE APPS: ela não tinha sumido — o botão dela na dock abria o ANEL, igual ao botão do anel, então só sobravam os apps grandes na tela. Agora o botão do ANEL abre o anel (e fecha no segundo toque) e o botão da BIBLIOTECA abre a biblioteca de verdade, a grade com busca, filtros e ordenação. Pedir a biblioteca com o anel aberto (pelo centro do anel, pela dock ou pela Loja) fecha o anel e abre a janela em vez de perdê-la, e segurar a bolinha continua sendo o atalho. '
      + 'TODOS OS JOGOS NA LOJA: a vitrine ganhou a seção JOGOS DO NEXTVR com todos eles — VRFS, ShootTheDie, paintdrawer, Gorilla Tag, Beat Saber, Hyper Dash, Roblox, Cockpit VR e Táxi Driver —, cada um com card e o botão que abre; os apps ficam na seção de baixo. A lista é uma só: o filtro Jogos da biblioteca é a mesma lista da Loja, então nenhum jogo pode existir num lugar e faltar no outro (e Beat Saber, Hyper Dash e Roblox agora também têm tile na biblioteca). O carrossel da Loja na tela de entrada recebeu o Cockpit VR. '
      + 'HAND TRACKING: ao devolver a câmera ao NextVR (depois do jogo HTML, de um app em tela cheia ou de uma sessão), o renderizador sai do modo de mão de jogo — que troca a silhueta e o ponteiro —, a pose antiga é descartada e a câmera é reaberta; se o WebView do jogo ainda estiver segurando a Camera2 por alguns quadros, uma segunda tentativa automática devolve o rastreio, em vez de a mão ficar muda. E toda volta do app ao primeiro plano rearma o rastreio, sem precisar fechar e abrir o NextVR.',
  },
  {
    id: 'cockpit-vr-planevr',
    tag: 'NOVO · COCKPIT VR (PLANEVR) NO NEXTVR: MENU PELAS MÃOS, VOO COM AS MÃOS DO JOGO',
    time: 'Agora',
    heading: 'O Cockpit VR Entrou no NextVR: Você Escolhe o Avião com as Mãos e o Jogo Assume a Câmera',
    desc: 'O COCKPIT VR (o jogo de avião do planeVR que você mandou) agora é um jogo do NextVR, na LOJA e na BIBLIOTECA. '
      + 'O MENU dele não é mais aquela tela cheia de "6DoF falso" e "Controle: NÃO": virou uma janela do NextVR, desenhada aqui dentro e operada pelo NOSSO rastreio de mão — aponte o feixe, faça a pinça e escolha entre os cinco aviões (Cessna 172, Super Tucano, F-22, F-117 e F-35), o modo (VR Cardboard ou tela única), o som, os gráficos leves, o assistente de voo, o motor ligado e o 6DoF do jogo (3DoF/6DoF e a força). '
      + 'NO VOO a tela é toda do jogo, como ele foi feito para rodar: ele desenha os dois olhos com a distorção da lente do VR Box e rastreia as mãos com o MediaPipe DELE, usando a câmera do aparelho. Enquanto isso o rastreio de mão do NextVR está DESLIGADO — sem feixe, sem cursor, sem mão desenhada — e a nossa câmera é fechada antes de a página abrir, senão o jogo receberia "câmera em uso por outro app". '
      + 'PARA SAIR: as duas mãos em pinça por dois segundos (o mesmo acorde de duas mãos que o NextVR já usa), o ✕ no alto da tela do jogo, ou o Voltar do Android — e o NextVR volta exatamente como estava, com a câmera e as mãos. O jogo precisa de internet na primeira abertura (three.js e MediaPipe vêm de CDN), e isso é avisado na tela dele.',
  },
  {
    id: 'ray-outside-6dof-dock-colors',
    tag: 'NOVO · RAIO FORA DA MÃO (ORDEM DE PINTURA), ÍCONE NOVO DO APP, TÁXI DRIVER NA LOJA, 6DOF EM PASSO LENTO',
    time: 'Agora',
    heading: 'O Raio Sai de Fora da Mão, o Ícone do App é a Arte Nova e o Táxi Driver Abre pela Loja',
    desc: 'O RAIO: o problema não era só onde ele começava. A mão e o feixe ficam no mesmo plano e o desenho é em ordem (profundidade desligada), então pintar o feixe DEPOIS da mão fazia a bolinha aparecer por cima dos dedos — dentro da mão. Agora a silhueta é pintada por ÚLTIMO, por cima do feixe: o que encostar nela fica escondido. E o começo do feixe é empurrado para fora da caixa da mão, medida nos 21 landmarks, com no mínimo 0,072 do plano do olho — a bolinha (raio 0,016) não tem como encostar no dedo. Os anéis de toque continuam por cima do dedo, que é onde eles precisam estar. '
      + 'O ÍCONE DO APP agora é a arte nova do NextVR (a que você mandou), gerada em todas as densidades do launcher. Ela NÃO fica na tela de entrada — a tela de entrada voltou a ser o logo de sempre, como era antes. '
      + 'O TÁXI DRIVER saiu do menu principal (o menu voltou a ter cinco cards) e continua na LOJA, com o selo VR BOX, e na BIBLIOTECA quando está instalado. E o "não abre" era um defeito de verdade: o botão só tentava abrir se o app já tivesse aparecido em alguma lista carregada, e no começo da sessão nenhuma lista chegou — então ele desistia calado. Agora quem decide é o próprio Android: o pedido vai para o lado nativo do NextVR, que pergunta ao sistema se existe a activity do jogo e a inicia; se não existir, aparece um aviso com o nome do pacote, em vez de o toque não fazer nada. '
      + 'O 6DOF: passo lento deixou de ser descartado (o resto fica guardado e sai somado no passo confirmado, com o mesmo limiar de 0,0028 — sem deriva nova) e a confirmação passou a ser em duas de três medições. As CORES DA DOCK nas configurações vão três por fileira, com folga.',
  },
  {
    id: 'cardboard-vr-box',
    tag: 'NOVO · JOGOS CARDBOARD / VR BOX (TÁXI DRIVER E CIA.) ABRINDO EM TELA CHEIA',
    time: 'Agora',
    heading: 'Jogos de Cardboard e VR Box: o Táxi Driver Abre no Seu Visor, e o NextVR Volta Igual',
    desc: 'O NextVR agora reconhece os jogos que desenham o próprio estéreo — Cardboard e Daydream, como o Táxi Driver VR — por quatro pistas do APK: as bibliotecas do SDK, a categoria de VR do manifesto, as classes com/google/cardboard dentro do dex de um build Unity e até o nome do pacote. '
      + 'Esses jogos NÃO viram janelinha: eles já trazem a correção de lente do VR Box dentro da imagem, e rodar isso dentro do nosso frame aplicaria a nossa correção por cima (borrão). Então eles recebem a TELA INTEIRA, do mesmo jeito que o ícone do app na gaveta do Android, e o NextVR volta exatamente como estava quando você sai. '
      + 'Na biblioteca a tile deles ganha o selo VR BOX (sem ✕, porque eles abrem), e em Configurações › PhoneXR › Cardboard & VR Box tem a lista dos seus apps instalados com “Abrir em tela cheia” — serve para qualquer jogo que o reconhecimento automático não pegar. Nada de runtime, nada de Shizuku: é o startActivity do próprio ícone.',
  },
  {
    id: 'orb-454-ray-tabs',
    tag: 'NOVO · ANEL 4-5-4 (TREZE APPS), ANEL EXCLUSIVO, TRÊS ABAS NAS CONFIGURAÇÕES & RAIO FORA DA MÃO',
    time: 'Agora',
    heading: 'Anel 4-5-4 com Treze Apps, Nada Flutuante por Cima Dele, Três Abas de Configurações e o Raio Saindo da Pinça',
    desc: 'O anel agora é 4 EM CIMA, 5 NO MEIO e 4 EMBAIXO — treze lugares, com muito mais ar entre os ícones (as fileiras de quatro abrem 110 px e a de cinco, 62 px), e o botão da dock passou a desenhar as mesmas treze bolinhas. '
      + 'O ANEL É EXCLUSIVO: ao abrir, todas as janelinhas flutuantes que estavam abertas fecham, e enquanto ele está na tela NENHUMA outra janela nasce — só os treze apps dele abrem (e eles fecham o anel antes de aparecer). '
      + 'As configurações do menu de entrada ganharam a ABA 3 (TELA & DOCK): idioma e modo espacial na aba 1, mãos e gestos na aba 2, e cor da dock, ordem de profundidade, ambiente MR, FPS e os panoramas na aba 3 — a terceira página também rola até a vista, que antes parava fora da tela. '
      + 'O centro de brilho ficou MENOR (escala 1.45 em vez de 1.68) e continua com um tamanho só, igual de perto e de longe. '
      + 'E o RAIO saiu de dentro da mão: ele nascia no X e no Y de um índice solto do array achatado de landmarks — que é a ponta do polegar, não o meio da palma — e por isso aparecia colado no dedão; agora nasce no ponto da PINÇA, entre a ponta do polegar e a do indicador, e o feixe sai da borda da mão em vez de brotar dentro dela.',
  },
  {
    id: 'palm-cursor',
    tag: 'CORRIGIDO · PALM CURSOR: PALMA PARA A CÂMERA ACENDE, DORSO APAGA (META QUEST 3S)',
    time: 'Agora',
    heading: 'Palm Cursor: Mais Nada de Bolinha Piscando, Sumindo ou Trocando de Lado',
    desc: 'A bolinha entre o polegar e o indicador aparece com a PALMA VOLTADA PARA A CÂMERA/HEADSET e '
      + 'some quando é o DORSO da mão que está voltado para lá — o gesto do Meta Quest, medido pela '
      + 'geometria da mão em 3D: a normal da palma (pulso, MCP do indicador e MCP do dedo mínimo) vezes '
      + 'a direção palma → olho. Nada de "a mão está alta, então está virada": altura, posição dos dedos '
      + 'e o desenho 2D não decidem nada. Antes eram dois juízes discordando a cada quadro — o sinal que '
      + 'vinha do rastreador e uma segunda decisão do lado da interface — e era isso que fazia a bolinha '
      + 'piscar, desaparecer com a mão parada e trocar de lado quando as mãos se cruzavam. O sentido da '
      + 'normal estava invertido na mão física (a bolinha nascia com o DORSO da mão voltado para a '
      + 'câmera) — e a regra 2D estava invertida no mesmo sentido, então os dois concordavam entre si e '
      + 'nenhum teste via: agora os dois seguem a mesma conta do menu de palma nativo, que já estava '
      + 'certa. E o centro de brilho passou a ter UM tamanho só, sempre o mesmo. Agora existe '
      + 'uma medida só, com suavização, histerese (acende num limiar, apaga em outro mais baixo), '
      + 'tolerância a falha curta e saída em fade. Cada mão tem o seu cursor. O gatilho de pinça da '
      + 'bolinha (Dock/Apps pela direita, Brilho e Som pela esquerda) não mudou.',
  },
  {
    id: 'hand-tracking-deep',
    tag: 'CORRIGIDO · RASTREAMENTO: SEM TREMOR, SEM DEDO CONTORCENDO',
    time: 'Agora',
    heading: 'Mãos Estáveis: o Tremor e a Deformação Foram Corrigidos na Raiz',
    desc: 'Três causas reais, medidas no código do rastreador: (1) o filtro One Euro dos 63 landmarks '
      + 'estava, na prática, desligado — 150 Hz a 30 quadros/s passa ~97 % do valor cru — e o ganho de '
      + 'velocidade não separava tremor de movimento, então o ruído de ~1 px por quadro elevava o corte '
      + 'e passava direto; agora o repouso é filtrado com zona morta (tremor abaixo dela não é publicado) '
      + 'e o movimento devolve o valor cru em um quadro. (2) O limite de alcance cortava cada landmark '
      + 'contra um teto fixo, então um solavanco de um quadro esticava o dedo e ele voltava no seguinte: '
      + 'agora o corte é contra o raio do quadro anterior e existe consistência anatômica — o comprimento '
      + 'de cada osso do dedo é aprendido em fração da palma e só é corrigido quando salta, sem congelar '
      + 'articulação nenhuma. (3) Reaparecer depois de uma falha virou TRANSLACÃO da mão inteira (antes '
      + 'só o pulso era misturado e a palma esticava). De brinde, a previsão deixou de ser feita duas '
      + 'vezes (no nativo e no shell), que era o que fazia a mão passar do ponto em movimento rápido.',
  },
  {
    id: 'direct-touch',
    tag: 'NOVO · TOQUE DIRETO: O DEDO TEM QUE ENCOSTAR E EMPURRAR (META QUEST)',
    time: 'Agora',
    heading: 'Toque Direto: Chega de Abrir App Só Passando o Dedo Por Cima',
    desc: 'O toque da mão virou uma máquina de estados de verdade: APROXIMAR acende o botão e não faz mais '
      + 'nada. ENCOSTAR mostra o contacto na ponta do dedo. EMPURRAR o vidro confirma a pressão e executa a '
      + 'ação, UMA vez por pressão. Segurar apertado não repete nada, e só depois de tirar o dedo da área de '
      + 'contacto é que existe outro clique. Saiu do código o caminho antigo — escolher o alvo por o dedo '
      + 'passar por cima e clicar quando o dedo fazia um movimento pequeno para cima (era isso que abria '
      + 'aplicativos por acidente, porque o tremor do rastreamento passava dos mesmos limiares). A profundidade '
      + 'agora é medida em metros contra o PLANO do alvo: a ponta precisa atravessar o vidro (6 mm) ou avançar '
      + '3 cm na direção dele, com 2 quadros de confirmação, e amostras preditas do rastreador não decidem mais '
      + 'nada — quem aperta é a detecção viva. Vale para a dock, os ícones, o teclado, as janelas e a superfície '
      + 'das janelas (apertar o vidro manda DOWN, arrastar manda MOVE e soltar manda UP, então slider, rolagem e '
      + 'arrasto continuam funcionando). De brinde: o anel da ponta do dedo e a bolinha do alvo crescem com a '
      + 'pressão, e a pinça com raio continua intacta — a pinça NÃO é o mecanismo de clique.',
  },
  {
    id: 'pc-link',
    tag: 'NOVO · PC LINK: O CELULAR VIRA HEADSET DO STEAMVR',
    time: 'Agora',
    heading: 'PC Link — o Jogo do PC no Seu Headset, com as Suas Mãos',
    desc: 'Entrou a janela PC Link: o celular deixa de ser uma tela e passa a ser o HEADSET de um PC com '
      + 'SteamVR. O jogo roda no PC, a imagem chega comprimida pelo hardware e é decodificada no hardware do '
      + 'celular, uma metade por olho, preenchendo o campo de visão — e a pose da sua cabeça volta para o PC a '
      + '60 Hz, então a câmera do jogo gira com você. As mãos são as MESMAS que já movem as janelas do NextVR: '
      + '21 articulações medidas viram 31 ossos de Skeletal Input no SteamVR, com pinça no gatilho e punho no '
      + 'grab. Na janela: Wi-Fi, USB (ancoragem) ou automático, campo de IP, estado da conexão, FPS e latência '
      + 'medidos de verdade, qualidade do vídeo, IPD, altura e escala. Do lado do PC vêm dois programas '
      + 'separados: o NextVR PC Bridge e o NextVR SteamVR Driver. Nada aqui foi testado em Windows/SteamVR '
      + 'ainda — e o app diz isso onde importa: sem PC, a janela mostra "sem conexão", nunca um número de '
      + 'fachada. Áudio e XR_EXT_hand_tracking ainda não estão implementados.',
  },
  {
    id: 'orb-logos-and-pages',
    tag: 'NOVO · LOGO DE VERDADE EM CADA APP DO ANEL, BOLINHAS DE PÁGINA & MAIS ESPAÇO',
    time: 'Agora',
    heading: 'Apps Gigantes com as Logos de Verdade, Bolinhas de Página e Mais Espaço',
    desc: 'Os apps gigantes deixaram de mostrar a inicial e agora mostram a LOGO DE VERDADE de cada serviço: YouTube, Twitch, Netflix, Prime Video, Discord, WhatsApp, Instagram, X, Facebook e Spotify, cada uma na cor da própria marca, centrada no quadrado do app. Embaixo dos apps entraram DUAS BOLINHAS pequenas que dizem em que página você está — a da página atual fica branca, e com uma página só elas nem aparecem. O espaço entre os apps também aumentou: 92 px entre as colunas e 38 px entre as fileiras, para os ícones respirarem de verdade. Tudo isso sem mexer nas outras telas: a biblioteca e o launcher continuam com os ícones que já tinham.',
  },
  {
    id: 'pinch-ray-panoramas-dock-lock',
    tag: 'NOVO · RAIO DA PINÇA COMPRIDO, SEIS PANORAMAS NOVOS & DOCK TRAVADA COM OS APPS GIGANTES',
    time: 'Agora',
    heading: 'Raio da Pinça Até o Alvo, Seis Panoramas Novos e a Dock Travada Atrás dos Apps Gigantes',
    desc: 'O raio da pinça estava um toco: ele saía da mão e morria a 42% do caminho do alvo. Agora ele vai quase até o alvo (94%) e, quando não há alvo, atravessa o ambiente até 3 metros — mais grosso e mais visível também. Entraram SEIS panoramas novos em 360°: estádio de futebol à noite, a cidade Tron, a avenida cyberpunk, a casa de vidro na floresta com banheira, a fábrica de carros e a cityline ao entardecer; todos com miniatura própria e 3072x1536 no APK. Os apps gigantes ficaram com mais ar entre eles (78 px entre as colunas, 34 px entre as fileiras). E, com os apps gigantes abertos, a DOCK FICA TRAVADA: nenhum app dela abre — só abre o que você tocar dentro dos apps gigantes. As duas bolinhas (o anel e a biblioteca) continuam respondendo, porque são elas que abrem e fecham o anel.',
  },
  {
    id: 'orb-apps-no-window',
    tag: 'NOVO · APPS SOLTOS NO AMBIENTE: SEM JANELINHA, SEM BARRA, SEM BRILHO, SEM ALÇA',
    time: 'Agora',
    heading: 'Os Apps Ficaram Soltos no Ambiente: Nada de Janelinha, Barra ou Alça em Volta',
    desc: 'Saiu tudo o que estava em volta dos apps: a barra de baixo (com o TODOS, o GIROSCÓPIO ATIVO, o perfil, a hora e a bateria), a barra de aumentar e diminuir o brilho, a alça branca para mover, as telinhas de encaixe do canto, a barra de cinema e o ✕. Agora os dez ícones ficam SOLTOS no ambiente, cada um no seu espaço, com folga de 56 px entre eles e o nome embaixo — o mundo escurece e eles ficam ali, do jeito do print. Fechar é pelo mesmo botão que abriu (tocar de novo) ou pelo voltar do Android, e segurar a bolinha da biblioteca continua abrindo a biblioteca completa. A dock não some: ela escurece junto com o ambiente e fica apagada atrás dos apps, com as mãos sempre por cima para escolher.',
  },
  {
    id: 'orb-print-fixes',
    tag: 'NOVO · ÍCONES MAIORES E MAIS SEPARADOS, DOCK ESCURA COM O AMBIENTE & CANTO DE CIMA LIMPO',
    time: 'Agora',
    heading: 'Apps Maiores e Mais Separados, a Dock Escura com o Ambiente e o Canto de Cima Arrumado',
    desc: 'Seguindo o print: os apps do anel ficaram MAIORES — cada ícone tem 150 px, com 48 px de folga entre eles, e o nome continua embaixo, agora em 15 px. O raio dos cantos acompanha o dos ícones do NextVR (34 px), então nenhum app fica com quadrado duro no meio dos outros. A DOCK FICA ESCURA COM O AMBIENTE: com o anel aberto ela não some nem clareia sozinha, escurece junto com o mundo e continua ali, apagada atrás da janelinha. No canto de cima, as três telinhas de encaixe e o ✕ deixaram de ser dois enfeites soltos e viraram UM conjunto: uma pílula de vidro escuro com os três encaixes e o fechar do mesmo tamanho, ao lado. A barra de brilho e a barra de cinema saíram da janelinha do anel — ela é só os apps e a barra de status, que também ficou mais densa e legível no passthrough.',
  },
  {
    id: 'orb-floating-window',
    tag: 'NOVO · ANEL EM JANELINHA INVISÍVEL, BOTÃO 3-4-3 NA DOCK & A DOCK QUE NÃO SOME',
    time: 'Agora',
    heading: 'Anel de Apps em Janelinha Invisível, Botão 3-4-3 na Dock e a Dock de Volta ao Lugar',
    desc: 'O anel de dez apps virou uma JANELINHA FLUTUANTE INVISÍVEL, do jeito da UI dos apps espaciais: sem moldura, sem barrinha branca para mover e sem fundo preto — o mundo escurecido aparece atrás, com dez ícones e o nome embaixo, três em cima, quatro no meio e três embaixo. A DOCK NÃO SOME MAIS: ela continua ali, por baixo, e as mãos são o último desenho do render, então continuam por cima de tudo para você escolher o app com a pinça. A dock ganhou um botão novo à esquerda da biblioteca com as dez bolinhas do anel (3-4-3); a bolinha da biblioteca abre a mesma janelinha. A barra de baixo é a da referência: um ponto, a contagem de apps, as setas de página, o TODOS, o chip do GIROSCÓPIO, o perfil, a hora, a bateria e a linha branca fina embaixo.',
  },
  {
    id: 'orb-visible-pinch-ray',
    tag: 'CORREÇÃO · OS APPS DO ANEL APARECEM, PINÇA COM RAIO & DUAS MÃOS',
    time: 'Agora',
    heading: 'Os Apps do Anel Aparecem no Headset, Pinça com Raio e Duas Mãos de Verdade',
    desc: 'O anel de 10 apps voltou a aparecer no headset: a camada estava centralizada na página inteira (4096x4096) em vez de dentro da HUD (1200x800), então o ambiente escurecia e os ícones ficavam fora do recorte — era o "os aplicativos não aparece". A pinça agora tem RAIO mesmo com o Toque Direto ligado (antes esse modo desligava o ponteiro e nenhum feixe era desenhado): o raio azul sai da palma e aponta para o alvo, inclusive quando o alvo é o anel ou a Dock. O rastreamento das DUAS mãos ficou estável: uma falha de um quadro não joga mais a segunda mão para o grafo de uma mão, e uma mão que some por alguns quadros continua desenhada em vez de piscar. E a biblioteca de apps não volta mais sozinha para o menu principal: o voltar do Android fecha a janela em foco primeiro (o segundo voltar, em até 2,5 s, vai para o menu inicial), a biblioteca nunca é descartada para abrir outro app e o carregamento de 6 s ganhou um botão PULAR.',
  },
  {
    id: 'orb-hud-redesign',
    tag: 'NOVO · ANEL NA HUD, DEZ POR PÁGINA & PERFIL NO LUGAR DA DOCK',
    time: 'Agora',
    heading: 'Anel Redesenhado: Apps Gigantes na Tela, Rolagem de Páginas, Perfil e Hora',
    desc: 'O anel de 10 apps agora é uma camada presa na sua visão (não é mais janela): nada de caixa escura atrás dos ícones. Os apps aparecem gigantes no desenho 3-4-3, só dez por vez, e a rolagem (roda, arrasto ou as setas laterais) passa para a próxima página com animação. O ambiente escurece de verdade — inclusive dentro do headset — mas continua visível, e a tela toda escurece um pouco para os apps brilharem. Ao abrir o anel a Dock sai de cena, e no lugar dela ficam o SEU PERFIL e a HORA sincronizados com o aparelho. O círculo do canto volta na hora para a Dock.',
  },
  {
    id: 'orb-dock-toggle-clean',
    tag: 'NOVO · ANEL SEM CAIXAS PRETAS, DOCK SÓ PERFIL & RELÓGIO, LIGA/DESLIGA',
    time: 'Agora',
    heading: 'Anel Limpo (Sem Fundo Preto), Dock que Sai de Cena & Interruptor do Anel',
    desc: 'O anel de 10 apps agora aparece sozinho na tela: as outras janelas saem de cena (nada de caixa preta atrás dos ícones), o ambiente escurece mas continua visível e os apps ficam gigantes, com aro claro e brilho próprio. Ao tocar na bolinha, a Dock desaparece e ficam só o perfil, o relógio e a bateria; quando o anel fecha, a Dock volta inteira. E quem preferir o jeito antigo pode DESATIVAR o anel em Configurações › Anel de 10 Apps (bolinha da Dock): a bolinha volta a abrir a biblioteca de sempre.',
  },
  {
    id: 'orb-ten-apps-envs-hands',
    tag: 'NOVO · ANEL DE 10 APPS, 4 PANORAMAS & RAIO NA MÃO',
    time: 'Agora',
    heading: 'Anel de 10 Apps, 4 Panoramas Novos, Raio na Mão & Fim das Mãos Duplicadas',
    desc: 'A bolinha da Dock abre o anel de 10 apps (apps do NextVR + apps do Android) com o ambiente escurecido mas ainda visível e os apps gigantes na tela, sem nenhum painel de fundo. Quatro panoramas novos (sala gamer neon, rua à noite, cidade flutuante e estúdio VR) e os duplicados saíram de vez. O raio agora sai da mão e aponta exatamente para onde a mão aponta, seguindo a mão em velocidade absurda no estilo Quest — e a mão não se multiplica mais do nada.',
  },
  {
    id: 'internal-rec-hand-zero',
    tag: 'NOVO · PAINTDRAWER, 6DOF FIXO & 0 DELAY ULTRA',
    time: 'Agora',
    heading: 'paintdrawer, 6DoF Sem Deriva Lateral/Frontal & Hand Tracking Ultra 0 Delay',
    desc: 'Jogo paintdrawer com nova logo! Todos os apps já vêm prontos no Spatial App e na Dock sem precisar instalar, 6DoF corrigido para nunca andar para os lados ou pra frente do nada, Hand Tracking ainda mais sem delay nas 2 mãos e arco invisível nas bordas das janelas!',
  },
  {
    id: 'quest-browser-env-hand',
    tag: 'NOVO · NAVEGADOR QUEST & GRAVAÇÃO INTERNA',
    time: 'Agora',
    heading: 'Meta Quest Browser, Gravação Interna 1 Lente & Raio de Longo Alcance',
    desc: 'Gravação Interna em Tela Cheia 16:9 de 1 lente (mantendo as 2 lentes ativas no celular) nas configurações dentro do jogo, interface Meta Quest Browser e raio com seleção de qualquer distância!',
  },
  {
    id: 'mr-pistol',
    tag: 'NOVO · SHOOTTHEDIE (MR)',
    time: 'Agora',
    heading: 'ShootTheDie: Mão Única 3D com Luva Preta Fingerless, Dedos de Pele & Smartwatch',
    desc: 'Mão única 3D com luva tática preta fingerless, dedos de pele realistas e relógio no pulso direito, G18 preta com cano cinza, 6 alvos 3D à distância e botão 3D atrás para sair!',
  },
  {
    id: 'green-glove',
    tag: 'ATUALIZADO · DOCK, CAMADAS & 6DOF ULTRA',
    time: 'Agora',
    heading: 'Cor da Dock, Tela Perto Sobre/Trás Embaixo, 6DoF Ultra & Bateria Real',
    desc: 'Escolha a cor da Dock, tela puxada pra perto fica sobre as outras, 6DoF World Lock Ultra a 70 Hz e bateria sincronizada em tempo real com o celular.',
  },
]);

