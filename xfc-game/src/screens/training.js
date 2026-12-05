// Três exercícios jogáveis: bola parada com barreira, pênalti e treino
// coletivo com companheiros ativos para passar, receber, combinar e finalizar.

import { el } from '../ui/dom.js';
import { gridKeys, xfc27Hotspot, xfc27Screen, xfc27Footer } from '../ui/reference-menu.js';
import { modeHomeButton } from '../ui/mode-home.js';
import { getTeam } from '../data/teams.js';
import { kitsOf } from '../data/kits.js';
import { createMatch } from '../match3d/match.js';
import { createControls } from '../match3d/controls.js';
import { createHud } from '../match3d/hud.js';
import { attachStadiumDome } from '../match3d/stadiums.js';

const STAGE_WIDTH = 1280;
const STAGE_HEIGHT = 720;

const DRILLS = [
  {
    id: 'freekick',
    number: '01',
    icon: '◉',
    title: 'FALTAS LIVRES',
    name: 'TREINO DE FALTAS LIVRES',
    description: 'Supere a barreira e o goleiro. As tentativas alternam distância e ângulo.',
    instruction: 'ANALÓGICO: AJUSTAR · CHUTE: BATER COLOCADO OU COM FORÇA',
    status: 'FALTA POSICIONADA · CONTORNE A BARREIRA E VENÇA O GOLEIRO.'
  },
  {
    id: 'penalty',
    number: '02',
    icon: '⚽',
    title: 'PÊNALTIS',
    name: 'TREINO DE PÊNALTIS',
    description: 'Bata da marca do pênalti, mire os cantos e enfrente um goleiro ativo.',
    instruction: 'ANALÓGICO: MIRAR · SEGURE CHUTE PARA CARREGAR',
    status: 'BOLA NA MARCA · ESCOLHA O CANTO E BATA O PÊNALTI.'
  },
  {
    id: 'team',
    number: '03',
    icon: '⌁',
    title: 'TREINO DE EQUIPE',
    name: 'TREINO DE EQUIPE',
    description: 'Use os companheiros ativos para trocar passes, fazer tabelas e concluir a jogada.',
    instruction: 'PASSE: J / BOTÃO · TROCAR: Q / BOTÃO · CHUTE: K / BOTÃO',
    status: 'TREINO COLETIVO · PROCURE UM COMPANHEIRO E ATAQUE EM CONJUNTO.'
  }
];

DRILLS.push(
  {id:'free',name:'TREINO LIVRE',title:'TREINO LIVRE',instruction:'CONDUZA LIVREMENTE · CHUTE PARA FINALIZAR',status:'CAMPO LIVRE · MOVIMENTE-SE COM A BOLA.'},
  {id:'shooting',name:'FINALIZAÇÕES',title:'FINALIZAÇÕES',instruction:'MIRE E CHUTE · OS ÂNGULOS ALTERNAM A CADA TENTATIVA',status:'FINALIZE DE DIFERENTES DISTÂNCIAS E ÂNGULOS.'},
  {id:'corner',name:'ESCANTEIOS',title:'ESCANTEIOS',instruction:'PASSE: CRUZAR · TROQUE PARA O RECEPTOR E FINALIZE',status:'CRUZE PARA OS COMPANHEIROS NA ÁREA.'},
  {id:'dribble',name:'DRIBLES',title:'DRIBLES',instruction:'CONTORNE OS CONES · PASSE PELOS PORTÕES EM ORDEM',status:'SLALOM · ALCANCE O PRIMEIRO PORTÃO.'},
  {id:'keeper',name:'TREINO DE GOLEIRO',title:'TREINO DE GOLEIRO',instruction:'ANALÓGICO: POSICIONAR · CHUTE/DRIBLE: MERGULHAR',status:'VOCÊ CONTROLA O GOLEIRO · PREPARE-SE PARA DEFENDER.'}
);

function selectedTeam(ctx, side, fallback) {
  const requested = ctx.state.selection?.[side];
  return getTeam(requested) || getTeam(fallback);
}

function returnTarget(params) {
  return params.returnTo === 'modes' ? 'modes' : 'menu';
}

export function trainingScreen(ctx, params = {}) {
  const drill = DRILLS.find(item => item.id === params.drill);
  if (!drill) return trainingSelectScreen(ctx, params);
  return trainingSessionScreen(ctx, params, drill);
}

function trainingSelectScreen(ctx, params = {}) {
  const returnTo=returnTarget(params),back=()=>ctx.go(returnTo);
  const node=xfc27Screen('screen--training-select','training-center','Centro de Treino XFC 27');
  node.append(el('div',{class:'xfc27-dashboard-wallet','aria-label':'Moedas e gemas'},
    el('span',{text:`◉ ${Number(ctx.state.profile.coins||0).toLocaleString('pt-BR')}`}),
    el('span',{text:`◇ ${Number(ctx.state.profile.gems||0).toLocaleString('pt-BR')}`})));
  const drill=(id)=>()=>ctx.go('training',{drill:id,returnTo});
  const hit=(label,rect,run,extra={})=>xfc27Hotspot(label,rect,run,{class:'ref-button xfc27-action',...extra});
  const choice=(label,rect,run,extra={})=>xfc27Hotspot(label,rect,run,{class:'ref-button xfc27-action training-select__choice',...extra});
  node.append(hit('Treine seu time',[188,117,1017,241],drill('team'),{dataset:{drill:'team'}}));
  const cards=[
    choice('Treino de jogadores',[188,374,497,223],drill('free'),{dataset:{drill:'free'}}),
    choice('Melhorar atributos',[696,374,509,223],drill('shooting'),{dataset:{drill:'shooting'}}),
    choice('Evolução · dribles',[188,608,497,195],drill('dribble'),{dataset:{drill:'dribble'}}),
    choice('Sessão de faltas',[696,608,170,195],drill('freekick'),{dataset:{drill:'freekick'}}),
    choice('Sessão de pênaltis',[866,608,170,195],drill('penalty'),{dataset:{drill:'penalty'}}),
    choice('Sessão de escanteios',[1036,608,169,195],drill('corner'),{dataset:{drill:'corner'}}),
    choice('Treino de goleiro',[1222,116,324,687],drill('keeper'),{dataset:{drill:'keeper'}})
  ];
  node.append(...cards,
    hit('Início',[12,142,137,108],()=>ctx.go('menu')),
    hit('Meu Clube',[12,252,137,99],()=>ctx.go('squad',{teamId:ctx.state.selection?.home||'fc-barcelona'})),
    hit('Loja',[12,354,137,94],()=>ctx.go('ultimate',{section:'store',returnTo:'training'})),
    hit('Treino',[0,447,162,105],()=>cards[0].focus()),
    hit('Missões',[12,554,137,94],()=>ctx.go('ultimate',{section:'objectives',returnTo:'training'})),
    hit('Eventos',[12,649,137,91],()=>ctx.go('ultimate',{section:'events',returnTo:'training'})),
    hit('Classificações',[12,741,137,72],()=>ctx.go('ultimate',{section:'season',returnTo:'training'})),
    hit('Perfil e configurações',[1463,17,95,77],()=>ctx.go('customise',{returnTo:'training'})),
  );
  xfc27Footer(node,{select:()=>cards.find(c=>c.classList.contains('ref-current'))?.click()||cards[0].click(),back});
  return {node,onKey:gridKeys(cards,2,back)};
}

function trainingSessionScreen(ctx, params, drill) {
  const returnTo = returnTarget(params);
  const home = selectedTeam(ctx, 'home', 'fc-barcelona');
  let away = selectedTeam(ctx, 'away', 'real-madrid');
  if (!away || away.id === home.id) away = getTeam(home.id === 'real-madrid' ? 'fc-barcelona' : 'real-madrid');
  const homeKit = kitsOf(home.id)[ctx.state.selection?.homeKit ?? 0] || kitsOf(home.id)[0];
  const awayKit = kitsOf(away.id)[ctx.state.selection?.awayKit ?? 0] || kitsOf(away.id)[0];

  const canvas = el('canvas', {
    class: 'play__canvas training__canvas',
    width: STAGE_WIDTH,
    height: STAGE_HEIGHT,
    'aria-label': `Campo 3D: ${drill.name.toLocaleLowerCase()}`
  });
  const shotsValue = el('b', { text: '0' });
  const goalsValue = el('b', { text: '0' });
  const savesValue = el('b', { text: '0' });
  const passesValue = el('b', { text: '0' });
  const combinationsValue = el('b', { text: '0' });
  const status = el('p', {
    class: 'training__status',
    'aria-live': 'polite',
    text: drill.status
  });
  const exitButton = el('button', {
    class: 'training__exit',
    type: 'button',
    'aria-label': 'Sair do exercício',
    onClick: () => ctx.go(returnTo)
  }, '‹  SAIR DO EXERCÍCIO');
  const resetButton = el('button', {
    class: 'training__reset',
    type: 'button',
    'aria-label': 'Recomeçar o exercício',
    onClick: () => {
      match?.world.prepareTraining();
      status.textContent = 'EXERCÍCIO REINICIADO · NOVA TENTATIVA PRONTA.';
    }
  }, 'RECOMEÇAR');
  const stat = (value, label) => el('div', { class: 'training__stat' }, value, el('span', { text: label }));
  const stats = el('div', { class: 'training__stats', 'aria-label': 'Estatísticas do treino' },
    stat(shotsValue, 'CHUTES'),
    stat(goalsValue, 'GOLS'),
    stat(savesValue, 'DEFESAS'),
    drill.id === 'team' ? stat(passesValue, 'PASSES') : null,
    drill.id === 'team' ? stat(combinationsValue, 'TABELAS') : null
  );
  const header = el('header', { class: 'training__header' },
    exitButton,
    el('div', { class: 'training__title' },
      el('span', { class: 'training__eyebrow', text: `XFC 27  ·  ${drill.title}` }),
      el('h1', { text: drill.name })
    ),
    stats,
    resetButton
  );
  const instructions = el('div', { class: 'training__instructions' },
    el('span', { class: 'training__camera-badge', text: 'CÂMERA PRO' }),
    el('span', { text: drill.id==='penalty'?'BATEDOR A 5 m · CHUTE INICIA A CORRIDA':'ANALÓGICO: MOVIMENTAR' }),
    el('span', { text: drill.instruction }),
    drill.id === 'team' ? el('span', { text: 'PEDALADA / CHAPÉU: FINTAS' }) : null
  );
  const roster = drill.id === 'team'
    ? el('div', { class: 'training__roster', text: '10 JOGADORES DE LINHA · PASSE · RECEPÇÃO · TABELA · FINALIZAÇÃO' })
    : null;
  const stageBox = el('div', {
    class: `play__stage training__stage${drill.id === 'team' ? ' training__stage--team' : ''}`,
    dataset: { drill: drill.id }
  }, canvas, modeHomeButton(ctx, 'mode-home-button--training'), header, status, instructions, roster);
  const node = el('div', { class: 'screen screen--play screen--training' }, stageBox);

  let match = null;
  let hud = null;
  let controls = null;
  let dome = null;
  let timer = 0;

  function showTrainingEvent(event) {
    if(event.type==='training-dribble'){
      status.textContent=`PORTÕES: ${event.completed} / ${event.total}`;return;
    }
    if (event.type === 'shot') {
      status.textContent = drill.id === 'penalty'
        ? 'PÊNALTI BATIDO! OBSERVE O GOLEIRO E PREPARE A PRÓXIMA COBRANÇA.'
        : 'CHUTE! TENTE MIRAR NOS CANTOS DO GOL.';
      hud?.showBanner(drill.id === 'penalty' ? 'PÊNALTI BATIDO!' : 'BOA FINALIZAÇÃO!', 'info', 1300);
    } else if (event.type === 'pass' && drill.id === 'team') {
      status.textContent = 'PASSE EXECUTADO · MOVIMENTE-SE PARA RECEBER A DEVOLUÇÃO.';
    } else if (event.type === 'training-save') {
      status.textContent = 'DEFESA DO GOLEIRO · A PRÓXIMA TENTATIVA JÁ VEM.';
      hud?.showBanner('DEFESA DO GOLEIRO!', 'info', 1400);
    } else if (event.type === 'training-goal') {
      status.textContent = drill.id === 'keeper' ? 'GOL SOFRIDO · REPOSICIONE-SE PARA A PRÓXIMA BOLA.' : drill.id === 'penalty' ? 'PÊNALTI CONVERTIDO! NOVA COBRANÇA EM INSTANTES.' : 'GOOOOL! NOVA TENTATIVA EM INSTANTES.';
      hud?.showBanner(drill.id==='keeper'?'GOL SOFRIDO':'GOOOOL!', 'goal', 1600);
    } else if (event.type === 'training-miss') {
      status.textContent = 'FOI PARA FORA · MUDE A DIREÇÃO E TENTE DE NOVO.';
      hud?.showBanner('TENTE OUTRO CHUTE', 'info', 1400);
    }
  }

  match = createMatch({
    canvas,
    home,
    away,
    homeKit,
    awayKit,
    minutes: 6,
    difficulty: 'easy',
    userSide: 'home',
    stadium: 0,
    training: true,
    graphicsQuality:ctx.state.profile.graphicsQuality,
      playerStyle:ctx.state.profile.playerStyle || 'modern',
    trainingDrill: drill.id,
    onEvent: showTrainingEvent
  });
  hud = createHud({ root: stageBox, home, away });
  controls = createControls({
    root: stageBox,
    onCommand: (name, payload) => {
      if (name === 'dribble') status.textContent = 'PEDALADA · CONTORNE O ADVERSÁRIO.';
      if (name === 'shoot') status.textContent = 'CHUTE! ESCOLHA UM CANTO E FINALIZE.';
      if (name === 'pass' && drill.id === 'team') status.textContent = 'PASSE · MOVIMENTE-SE PARA ABRIR UMA NOVA LINHA.';
      if(drill.id==='keeper' && ['shoot','dribble','tackle'].includes(name)){
        match.world.trainingDive(match.world.input.moveX < 0 ? -1 : 1);return;
      }
      if(drill.id==='corner' && name==='pass'){match.world.trainingCross();return;}
      match.world.command(name, payload);
    },
    onMove: (x, z) => {
      match.world.input.moveX = x;
      match.world.input.moveZ = z;
    },
    onSprint: value => {
      match.world.input.sprint = value;
    }
  });
  controls.setEnabled(true);
  hud.node.classList.add('is-visible');
  dome = attachStadiumDome(match.engine.scene, 0);

  // A partida começa em um cenário preparado para o exercício selecionado.
  match.start();
  match.engine.stop();
  match.world.setPaused(true);
  match.world.prepareTraining();
  match.world.setPaused(false);
  match.engine.start();
  window.__xfcMatch = match;
  window.__xfcTrainingMatch = match;

  const refresh = () => {
    if (!match) return;
    const player = match.controlled.home || null;
    const snapshot = match.world.snapshot();
    hud.update(snapshot, [], {
      x: match.ball.state.position.x,
      z: match.ball.state.position.z
    }, { player, visible: false, x: 0, y: 0, z: 0 });
    const trainingStats = match.world.trainingStats;
    shotsValue.textContent = String(trainingStats.shots);
    goalsValue.textContent = String(trainingStats.goals);
    savesValue.textContent = String(trainingStats.saves);
    passesValue.textContent = String(trainingStats.passes || 0);
    combinationsValue.textContent = String(trainingStats.combinations || 0);
  };
  timer = setInterval(refresh, 120);
  refresh();

  function onKey(event) {
    if (event.key === 'Escape' || event.key === 'Backspace') {
      ctx.go(returnTo);
      return true;
    }
    return false;
  }

  return {
    node,
    onKey,
    unmount() {
      clearInterval(timer);
      controls?.dispose();
      hud?.dispose();
      dome?.dispose();
      match?.dispose();
      if (window.__xfcMatch === match) delete window.__xfcMatch;
      if (window.__xfcTrainingMatch === match) delete window.__xfcTrainingMatch;
    }
  };
}
