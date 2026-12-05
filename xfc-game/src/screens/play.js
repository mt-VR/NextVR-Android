import {getCareer,careerRoster,settleManager,managerTeam} from '../data/career-services.js';
import {plannedTeam} from '../data/game-plan.js';
import {settleCareer} from '../data/career.js';
import {pendingAwardCinematic} from '../data/career-competitions.js';
import {createCareerRating} from '../data/career-rating.js';
import {graphicsSettings} from '../ui/graphics-settings.js';
// Tela da partida: a apresentação pré-jogo (cinematográfica), o jogo 3D em
// si e o resultado final.
//
// O módulo cuida da interface; o motor (regras, IA, física) fica em
// `src/match3d/match.js`.

import { el, padButton } from '../ui/dom.js';
import { xfcWordmark } from '../ui/brand.js';
import { getTeam } from '../data/teams.js';
import { kitsOf, kitSvg } from '../data/kits.js';
import { nationColors, nationKits } from '../data/nation-kits.js';
import { getNationalTeam, recordCampaignMatchResult } from '../data/worldcup.js';
import {
  getCompetition,
  competitionTeam,
  startingEleven,
  recordTournamentResult,
  nextTournamentFixture
} from '../data/tournament.js';
import { footballCard,enablePositionDrag,planToPitch,pitchToPlan,positionCard } from '../ui/game-plan.js';
import { saveProfile } from '../state.js';
import { ultimateMatchTeam, settleUtMatch } from '../data/ultimate.js';
import { flagSvg } from '../ui/flags.js';
import { createMatch } from '../match3d/match.js';
import { createControls } from '../match3d/controls.js';
import { gamepad } from '../main.js';
import { createHud } from '../match3d/hud.js';
import { matchConditionsDialog } from '../ui/match-conditions.js';
import { matchConditionsLabel, normalizeMatchConditions } from '../match3d/conditions.js';
import * as THREE from '../../vendor/three.module.min.js';
import { cheer, whistle, kickSound, applause, boo } from '../audio.js';
import { STADIUMS, attachStadiumDome } from '../match3d/stadiums.js';
import { PREMATCH_BEATS } from '../match3d/prematch.js';
import { buildLoadingCard } from './loading.js';

const STAGE_WIDTH = 1280;
const STAGE_HEIGHT = 720;
const projection = new THREE.Vector3();

function serializeOnlineValue(value, depth=0) {
  if(value==null||typeof value==='string'||typeof value==='number'||typeof value==='boolean')return value;
  if(depth>4)return undefined;
  if(Array.isArray(value))return value.map(item=>serializeOnlineValue(item,depth+1)).filter(item=>item!==undefined);
  if(typeof value!=='object')return undefined;
  if(typeof value.id==='string'&&typeof value.side==='string'&&typeof value.x==='number'){
    return {id:value.id,name:value.name,fullName:value.fullName,side:value.side,number:value.number,ovr:value.ovr,rosterId:value.rosterId,role:value.role};
  }
  const result={};
  for(const [key,item] of Object.entries(value)){
    if(['root','model','facing','engine','scene','mesh'].includes(key)||typeof item==='function')continue;
    const safe=serializeOnlineValue(item,depth+1);
    if(safe!==undefined)result[key]=safe;
  }
  return result;
}

function serializeOnlineEvent(event) {
  const safe=serializeOnlineValue(event);
  if(!safe||typeof safe.type!=='string'||safe.type.startsWith('entrance-'))return null;
  return safe;
}

function hydrateOnlineEvent(event, match) {
  if(!event||typeof event!=='object')return event;
  const hydrated={...event};
  for(const [key,value] of Object.entries(hydrated)){
    if(value&&typeof value==='object'&&!Array.isArray(value)&&typeof value.id==='string'&&typeof value.side==='string'){
      hydrated[key]=match?.world.playerById(value.id)||value;
    }
  }
  return hydrated;
}

const NATIONAL_COLORS = {
  brazil: { primary: '#f6d61b', secondary: '#16733b', trim: '#ffffff', keeperPrimary: '#246bd1', keeperSecondary: '#10274b', shorts: '#183891', socks: '#ffffff' },
  argentina: { primary: '#1e4e8c', secondary: '#ffffff', trim: '#0a1f44', keeperPrimary: '#293444', keeperSecondary: '#f4c542', shorts: '#1a1a1a', socks: '#ffffff' },
  france: { primary: '#173c78', secondary: '#e6424a', trim: '#ffffff', keeperPrimary: '#d5b52e', keeperSecondary: '#222222', shorts: '#f4f4f4', socks: '#e6424a' },
  england: { primary: '#f4f4f4', secondary: '#19366f', trim: '#d23b4b', keeperPrimary: '#42a76b', keeperSecondary: '#173523', shorts: '#19366f', socks: '#f4f4f4' },
  spain: { primary: '#d92332', secondary: '#f5ca31', trim: '#f4f4f4', keeperPrimary: '#2963bd', keeperSecondary: '#13264a', shorts: '#1a3d8f', socks: '#d92332' },
  portugal: { primary: '#b82132', secondary: '#176b43', trim: '#f0c743', keeperPrimary: '#e0e3eb', keeperSecondary: '#343a47', shorts: '#176b43', socks: '#b82132' },
  germany: { primary: '#f3f3f3', secondary: '#222222', trim: '#d6323b', keeperPrimary: '#f0bd32', keeperSecondary: '#222222', shorts: '#222222', socks: '#f3f3f3' },
  italy: { primary: '#1566a5', secondary: '#f5f5f5', trim: '#1f8b58', keeperPrimary: '#e5d644', keeperSecondary: '#263238', shorts: '#f5f5f5', socks: '#1566a5' }
};

function playableNationalTeam(team) {
  if (!team) return null;
  // `nationColors` cobre as 179 seleções que não têm uniforme no cadastro
  // (antes todas caíam no branco genérico); as 8 da carreira mantêm a paleta
  // própria em NATIONAL_COLORS.
  const colors = NATIONAL_COLORS[team.id] || nationColors(team) || team.colors;
  const players = (team.players || []).map((player, index) => {
    const rating = player.rating || 75;
    const position = player.position || 'CM';
    const forward = ['ST', 'LW', 'RW', 'CF'].includes(position);
    return {
      id: `${team.id}-${player.number || index + 1}-${index}`,
      name: player.name,
      fullName: player.name,
      number: player.number || index + 1,
      pos: position === 'AM' ? 'CAM' : position,
      ovr: rating,
      rating,
      photo: null,
      stats: {
        pace: Math.min(99, rating + (forward ? 2 : -2)),
        shooting: Math.min(99, Math.max(32, rating + (forward ? 2 : position === 'GK' ? -42 : -12))),
        passing: Math.min(99, Math.max(35, rating - (forward ? 1 : 0))),
        dribbling: Math.min(99, Math.max(34, rating + (forward ? 1 : -3))),
        defending: Math.max(25, rating - (position === 'CB' || position === 'GK' ? -2 : 16)),
        physical: Math.max(35, rating - 2)
      }
    };
  });
  // Convocação além do XI (seleções do save novo): vai para o banco.
  const substitutes = (team.bench || []).map((player, index) => ({
    id: `${team.id}-bench-${player.number || index + 12}`,
    name: player.name, fullName: player.name, number: player.number || index + 12,
    pos: player.position === 'AM' ? 'CAM' : (player.position || 'CM'),
    ovr: player.rating || 75, rating: player.rating || 75, photo: null,
    stats: { pace: 75, shooting: 70, passing: 72, dribbling: 72, defending: 65, physical: 72 }
  }));
  return {
    ...team,
    isNationalTeam: true,
    substitutes,
    shortName: team.name,
    crest: team.crest || (team.flagCode ? `assets/crests/nations/${team.flagCode}.png` : null),
    league: 'Copa do Mundo',
    formation: '4-3-3',
    colors,
    ratings: {
      att: team.ratings.ATT,
      mid: team.ratings.MID,
      def: team.ratings.DEF,
      ovr: Math.round((team.ratings.ATT + team.ratings.MID + team.ratings.DEF) / 3)
    },
    players
  };
}

function resolvePlayableTeam(id) {
  return getTeam(id) || playableNationalTeam(getNationalTeam(id)) || playableNationalTeam(getNationalTeam('brazil'));
}

/** Time escolhido no Kick Off, clube ou seleção, com as cores do uniforme. */
function kickoffSide(id, overrideColors) {
  const club = getTeam(id);
  if (club) return { team: club, national: false };
  const nation = getNationalTeam(id);
  if (!nation) return { team: null, national: false };
  const playable = playableNationalTeam(nation);
  if (overrideColors) playable.colors = { ...playable.colors, ...overrideColors };
  return { team: playable, national: true };
}

function kitForTeam(team, index = 0) {
  if (team.isNationalTeam) {
    const kits = nationKits(team);
    return kits[index] || kits[0];
  }
  if (team.id==='xfc-ut') {
    return { name: `${team.name} Home`, colors: team.colors, pattern: 'solid', shorts: team.colors?.secondary, socks: team.colors?.secondary };
  }
  const kits = kitsOf(team.id);
  return kits[index] || kits[0];
}

function teamMark(team, className = 'team-mark') {
  if (team?.crest?.startsWith('assets/')) {
    return el('img', { class: className, src: team.crest, alt: `Escudo do ${team.name}` });
  }
  return el('span', { class: `${className} team-mark--flag`, 'aria-label': `Bandeira de ${team.name}` },
    flagSvg(team?.flagCode || 'br')
  );
}

/** Projeta um ponto do mundo 3D para as coordenadas do palco (1280x720). */
// `out` opcional: a tela de jogo projeta os 22 atletas a cada quadro e
// reaproveita o mesmo objeto em vez de alocar um novo (menos lixo para o GC).
function projectToStage(camera, position, out = null) {
  projection.set(position.x, position.y, position.z).project(camera);
  const target = out || {};
  target.x = (projection.x * 0.5 + 0.5) * STAGE_WIDTH;
  target.y = (-projection.y * 0.5 + 0.5) * STAGE_HEIGHT;
  target.z = projection.z;
  target.visible = projection.z < 1 && projection.z > -1;
  return target;
}

export function playScreen(ctx, params = {}) {
  const online = params.online?.connection ? params.online : null;
  const onlineRole = online?.role || null;
  const onlineConnection = online?.connection || null;
  let onlineUnsubscribe = null;
  let pendingRemoteSnapshot = null;
  let pendingRemoteInput = null;
  let onlineHostReady = onlineRole !== 'guest';
  const pendingGuestActions = [];
  const pendingRemoteActions = [];
  const pendingRemoteEvents = [];
  const requestsUltimateTeam = Boolean(params.ultimateMatchId || params.home === 'xfc-ut');
  const ultimateHome = params.ultimateMatchId
    ? ultimateMatchTeam(ctx.state.profile, params.ultimateMatchId)
    : null;
  if (requestsUltimateTeam && !ultimateHome) {
    const message = el('div', { class: 'play__loading play__loading--error' },
      el('b', { text: 'CONFRONTO DO ULTIMATE TEAM NÃO ENCONTRADO' }),
      el('span', { text: 'Volte ao Ultimate Team para iniciar ou retomar seu elenco.' }),
      el('button', {
        class: 'btn btn--primary', type: 'button',
        onClick: () => ctx.go('ultimate')
      }, 'VOLTAR AO ULTIMATE TEAM')
    );
    const node = el('div', { class: 'screen screen--play' },
      el('div', { class: 'play__stage' },
        el('div', { class: 'play__overlay is-visible' }, message)
      )
    );
    return {
      node,
      onKey(event) {
        if (event.key === 'Escape' || event.key === 'Backspace') {
          ctx.go('ultimate');
          return true;
        }
        return false;
      }
    };
  }
  const career=params.careerMatchId?getCareer(ctx.state.profile,params.careerKind||'player'):null;
  const careerManager=career?.kind==='manager';
  const careerClub=career&&career.pending?.id===params.careerMatchId?plannedTeam(careerRoster(career,careerManager?'manager':'player'),career.plan,careerManager?null:career.player.id):null;
  const isPlayerCareer=Boolean(careerClub&&!careerManager&&career);
  const heroId=isPlayerCareer?career.player.id:null;
  const rating=isPlayerCareer?createCareerRating():null;
  const careerPerformance={goals:0,shots:0,passes:0};
  // Kick Off com seleções: o id nacional tem prioridade e usa as cores
  // escolhidas na tela de uniformes (o clube de mesmo nome não existe aqui).
  const homePick=kickoffSide(params.home || ctx.state.selection.home, params.homeColors);
  const awayPick=kickoffSide(params.away || ctx.state.selection.away || 'real-madrid', params.awayColors);
  const home = (careerClub?.id===params.home?careerClub:null) || ultimateHome || (careerManager&&managerTeam(career,params.home)) || homePick.team || resolvePlayableTeam(params.home || ctx.state.selection.home);
  const away = (careerClub?.id===params.away?careerClub:null) || (careerManager&&managerTeam(career,params.away)) || awayPick.team || resolvePlayableTeam(params.away || ctx.state.selection.away || 'real-madrid');
  const homeKit = kitForTeam(home, params.homeKit ?? 0);
  const awayKit = kitForTeam(away, params.awayKit ?? 0);
  const userSide = params.userSide === 'away' ? 'away' : 'home';
  let matchReward = null;
  let rewarded = false;
  const minutes = params.minutes ?? 6;
  const difficulty = params.difficulty ?? 'normal';
  let activeConditions = normalizeMatchConditions({
    ...ctx.state.matchOptions,
    weather: params.weather ?? ctx.state.matchOptions?.weather,
    grassLevel: params.grassLevel ?? ctx.state.matchOptions?.grassLevel,
    ballStyle: params.ballStyle ?? ctx.state.matchOptions?.ballStyle
  });
  ctx.state.matchOptions = { ...activeConditions };

  let stage = 'prematch';
  let paused = false;
  let conditionsDialogInstance = null;
  let conditionsButton = null;
  function refreshConditionsButton() {
    if (!conditionsButton) return;
    const label = `⚙  ${matchConditionsLabel(activeConditions)}`;
    conditionsButton.textContent = label;
    conditionsButton.setAttribute('aria-label', `Configurar condições da partida: ${matchConditionsLabel(activeConditions)}`);
  }
  function updateActiveConditions(value, broadcast = true) {
    activeConditions = normalizeMatchConditions(value);
    ctx.state.matchOptions = { ...activeConditions };
    Object.assign(params, activeConditions);
    match?.setConditions(activeConditions);
    refreshConditionsButton();
    if (broadcast && onlineRole === 'host') {
      onlineConnection?.send({ type: 'match-conditions', conditions: activeConditions });
    }
    return { ...activeConditions };
  }
  function openConditions(root) {
    if (conditionsDialogInstance) return;
    conditionsDialogInstance = matchConditionsDialog(ctx, {
      initial: activeConditions,
      onChange: next => updateActiveConditions(next),
      onClose: () => {
        conditionsDialogInstance = null;
        conditionsButton?.focus({ preventScroll: true });
      }
    });
    root.append(conditionsDialogInstance.node);
  }
  // Painel da cerimônia (cena atual + legenda). Recriado a cada partida.
  let entranceCaption = null;
  let entranceSteps = [];
  let lastSnapshot = { score: [0, 0], display: "0'00", half: 1, phase: 'kickoff' };
  // Expulsão do herói da carreira.
  let spectatorMode = false, dismissalShown = false;

  const canvas = el('canvas', {
    class: 'play__canvas',
    width: STAGE_WIDTH,
    height: STAGE_HEIGHT,
    'aria-label': 'Campo de futebol em 3D'
  });

  const overlay = el('div', { class: 'play__overlay' });
  const stageBox = el('div', { class: 'play__stage' }, canvas, overlay);
  const pauseButton = el('button', {
    class: 'play__pause-button',
    type: 'button',
    dataset: { pauseButton: 'true' },
    'aria-label': 'Pausar partida',
    'aria-hidden': 'true',
    disabled: true,
    onClick: () => showPause()
  },
    el('span', { class: 'play__pause-icon', 'aria-hidden': 'true', text: 'Ⅱ' }),
    el('span', { class: 'play__pause-label', text: 'PAUSAR' })
  );
  stageBox.appendChild(pauseButton);
  const node = el('div', { class: 'screen screen--play' }, stageBox);

  function setPauseButtonVisible(visible) {
    visible=Boolean(visible&&!onlineRole);
    pauseButton.classList.toggle('is-visible', visible);
    pauseButton.disabled = !visible;
    pauseButton.setAttribute('aria-hidden', String(!visible));
  }

  // ---------------------------------------------------- pré-jogo imersivo --

  // Estádio escolhido nas telas anteriores (senão, sorteia um).
  const paramStadium = Number(params.stadium);
  let stadiumIndex = Number.isFinite(paramStadium) && paramStadium >= 0 && paramStadium < STADIUMS.length
    ? Math.floor(paramStadium)
    : Math.floor(Math.random() * STADIUMS.length);
  let dome = null;

  /** Uniforme do time para o pré-jogo (clube: blusa do kit; seleção: cores). */
  function kitArt(team, kit) {
    if (team.isNationalTeam) {
      const colors = kit?.colors || {};
      return `<svg viewBox="0 0 60 64" width="34" height="36" aria-hidden="true">
        <path d="M20 6l10 5 10-5 12 8-6 10-4-2v30H18V22l-4 2-6-10z"
          fill="${colors.primary || '#fff'}" stroke="${colors.secondary || '#111'}" stroke-width="2"/>
      </svg>`;
    }
    return kit ? kitSvg(kit, { width: 34 }) : '';
  }

  /** Escalação resumida de um lado do pré-jogo. */
  function lineupColumn(team, kit) {
    const players = startingEleven(team.id);
    const list = players.length
      ? players
      : (team.players || []).slice(0, 11).map((player, index) => ({
        name: player.name, number: player.number ?? index + 1, position: player.pos || 'CM'
      }));
    return el('section', { class: 'showcase__lineup' },
      el('header', { class: 'showcase__lineup-head' },
        teamMark(team, 'showcase__lineup-crest'),
        el('b', { text: team.shortName || team.name }),
        el('span', { class: 'showcase__lineup-kit', html: kitArt(team, kit) })
      ),
      el('ul', { class: 'showcase__lineup-list' },
        ...list.map(player => el('li', { class: 'showcase__lineup-player' },
          el('b', { class: 'showcase__lineup-number', text: String(player.number) }),
          el('span', { class: 'showcase__lineup-name', text: player.name }),
          el('i', { class: 'showcase__lineup-pos', text: player.position || '' })
        ))
      )
    );
  }

  /** Pré-jogo: a foto do estádio envolvendo o 3D — toque na tela entra. */
  function prematchShowcase() {
    const stadiumName = el('b', { class: 'showcase__name' });
    const stadiumTag = el('span', { class: 'showcase__tag' });
    const dots = el('div', { class: 'showcase__dots' },
      STADIUMS.map(() => el('i', { class: 'showcase__dot' }))
    );

    function refresh() {
      const stadium = STADIUMS[stadiumIndex];
      stadiumName.textContent = stadium.name;
      stadiumTag.textContent = stadium.tag;
      [...dots.children].forEach((dot, index) => {
        dot.classList.toggle('is-active', index === stadiumIndex);
      });
    }

    const arrow = (direction, symbol) => el('button', {
      class: 'showcase__arrow',
      type: 'button',
      'aria-label': direction === 1 ? 'Próximo estádio' : 'Estádio anterior',
      onClick: event => {
        event.stopPropagation();
        stadiumIndex = (stadiumIndex + direction + STADIUMS.length) % STADIUMS.length;
        dome?.setStadium(stadiumIndex);
        refresh();
      }
    }, symbol);

    refresh();
    conditionsButton = onlineRole === 'guest' ? null : el('button', {
      class: 'showcase__conditions-button',
      type: 'button',
      'aria-label': `Configurar condições da partida: ${matchConditionsLabel(activeConditions)}`,
      onClick: event => { event.stopPropagation(); openConditions(root); }
    }, `⚙  ${matchConditionsLabel(activeConditions)}`);

    const root = el('div', { class: 'prematch prematch--showcase', onClick: () => startMatch() },
      el('div', { class: 'showcase__chip', text: params.competition?.title || (params.worldCupMatchId ? 'XFC WORLD CUP™' : 'XFC MATCH DAY') }),
      el('div', { class: 'showcase__plaque' },
        el('span', { class: 'showcase__label', text: 'ESTÁDIO OFICIAL' }),
        stadiumName,
        stadiumTag,
        el('div', { class: 'showcase__matchup' },
          teamMark(home, 'showcase__crest'),
          el('span', { text: `${(home.shortName || home.name).toUpperCase()}  ×  ${(away.shortName || away.name).toUpperCase()}` }),
          teamMark(away, 'showcase__crest')
        ),
        dots
      ),
      el('div', { class: 'showcase__lineups' },
        lineupColumn(home, homeKit),
        lineupColumn(away, awayKit)
      ),
      el('div', { class: 'showcase__arrows' },
        arrow(-1, '‹'),
        arrow(1, '›')
      ),
      conditionsButton,
      el('div', { class: 'showcase__enter', text: 'TOQUE PARA ENTRAR EM CAMPO' })
    );

    // O estádio escolhido toma a tela (a arte oficial atrás de tudo).
    const photoRefresh = () => {
      root.style.backgroundImage =
        'linear-gradient(180deg, rgba(2, 10, 18, 0.16) 0%, rgba(2, 10, 18, 0.08) 42%, rgba(2, 10, 18, 0.74) 100%), '
        + `url("${STADIUMS[stadiumIndex].file}")`;
    };
    photoRefresh();
    // As setas trocam o palco: o fundo acompanha a troca.
    root.querySelectorAll('.showcase__arrow').forEach(button => {
      button.addEventListener('click', () => photoRefresh());
    });
    return root;
  }

  // --------------------------------------------------------------- partida --

  let match = null;
  let hud = null;
  let controls = null;
  let timer = 0;
  let initializeFrame = 0;
  let initializeTimer = 0;
  let initialized = false;
  let unmounted = false;
  // Limpezas de listeners da partida (gamepad, etc.).
  const unsubscribers = [];

  function showOnlineDisconnect(message) {
    if(!onlineRole||unmounted||stage==='result'||stage==='disconnected')return;
    stage='disconnected';paused=true;
    match?.world.setPaused(true);match?.stop();controls?.setEnabled(false);
    setPauseButtonVisible(false);
    overlay.replaceChildren(el('div',{class:'pause'},
      el('h2',{class:'pause__title',text:'CONEXÃO ENCERRADA'}),
      el('p',{class:'pause__text',text:message}),
      el('button',{class:'btn btn--primary',type:'button',text:'VOLTAR AO PvP',onClick:()=>ctx.go('pvp')})
    ));
    overlay.classList.add('is-visible');
  }

  function onOnlineMessage(message) {
    if(!onlineRole||unmounted)return;
    if(message.type==='remote-input'&&onlineRole==='host'){
      pendingRemoteInput=message.input;
      match?.world.setControlInputForSide('away',message.input);
    }else if(message.type==='remote-action'&&onlineRole==='host'){
      if(match)match.world.commandForSide('away',message.name,message.payload||{});
      else pendingRemoteActions.push(message);
    }else if(message.type==='remote-piece-options'&&onlineRole==='host'){
      match?.world.setPieceOptionsForSide('away',message.options||{});
    }else if(message.type==='match-conditions'&&onlineRole==='guest'){
      updateActiveConditions(message.conditions||{},false);
    }else if(message.type==='state'&&onlineRole==='guest'){
      pendingRemoteSnapshot=message.state;
      match?.world.applyRemoteSnapshot(message.state);
      if(!onlineHostReady){
        onlineHostReady=true;
        for(const action of pendingGuestActions.splice(0))onlineConnection?.sendAction(action.name,action.payload);
      }
    }else if(message.type==='event'&&onlineRole==='guest'){
      if(match)handleEvent(hydrateOnlineEvent(message.event,match));
      else pendingRemoteEvents.push(message.event);
    }else if(message.type==='peer-left'||message.type==='host-left'||message.type==='room-expired'){
      showOnlineDisconnect(message.type==='peer-left'?'O outro jogador saiu da sala.':'O anfitrião ou servidor encerrou a conexão.');
    }else if(message.type==='disconnected'){
      showOnlineDisconnect('A conexão com a sala foi interrompida.');
    }else if(message.type==='error'){
      ctx.toast(message.message||'Falha na conexão PvP.',{variant:'warn',duration:4500});
    }
  }
  if(onlineConnection)onlineUnsubscribe=onlineConnection.subscribe(onOnlineMessage);

  function buildMatch() {
    // Mata-mata = competição eliminatória. Nesses jogos, empate em 90' leva a
    // prorrogação (105'/120') e, persistindo, aos pênaltis. Liga/amistoso
    // continua terminando em empate.
    const knockOut = Boolean(
      params.worldCupMatchId
      || params.tournamentMatchId
      || params.competition?.knockout
      || params.competition?.format === 'Mata-mata'
      || params.competition?.format === 'Final única'
      || /final|copa|champions|libertadores|mata/i.test(params.competition?.id || '')
    );
    match = createMatch({
      knockOut,
      playerLockId:careerClub&&!careerManager?career.player.id:null,
      graphicsQuality:ctx.state.profile.graphicsQuality,
      playerStyle:ctx.state.profile.playerStyle || 'modern',
      canvas,
      home,
      away,
      homeKit,
      awayKit,
      minutes,
      difficulty,
      userSide,
      onlineHost: onlineRole === 'host',
      onlinePlayback: onlineRole === 'guest',
      seed: online?.config?.seed,
      onEvent: event => {
        handleEvent(event);
        if(onlineRole==='host'){
          const shared=serializeOnlineEvent(event);
          if(shared)onlineConnection?.send({type:'event',event:shared});
        }
      },
      gamePlans:{home:home.plan || ctx.state.profile.gamePlans?.[home.id],away:away.plan || ctx.state.profile.gamePlans?.[away.id]},
      ...activeConditions,
      stadium: stadiumIndex,
      largePitch: Boolean(careerClub)
    });
    hud = createHud({
      root: stageBox,
      stageBox,
      home,
      away,
      userSide,
      careerRating: isPlayerCareer,
      onSetPieceChange: options => {
        match?.world.setPieceOptions(options);
        if(onlineRole==='guest')onlineConnection?.sendPieceOptions(options);
      }
    });
    hud?.setRating(rating ? rating.value : 6);
    controls = createControls({
      playerCareer:!!careerClub&&!careerManager,
      padGamepad:gamepad,
      root: stageBox,
      onCharge:value=>{
        match?.world.setShotCharge(value);
        if(onlineRole==='guest'&&match)onlineConnection?.sendInput(match.world.input);
      },
      onCommand: (name, payload) => {
        // Start/Options no controle abre o mesmo menu de pausa.
        if (name === 'pause') {
          if (stage === 'entrance') { skipCeremony(); return; }
          if (stage === 'live') showPause();
          else if (stage === 'paused') resumeMatch();
          return;
        }
        if (paused || stage !== 'live') return;
        if (name === 'pass') kickSound(0.5);
        else if (name === 'lob') kickSound(0.65);
        else if (name === 'shoot') kickSound(0.9);
        if(onlineRole==='guest'){
          if(!onlineHostReady){
            if(pendingGuestActions.length<8)pendingGuestActions.push({name,payload:payload||{}});
            return;
          }
          if(!onlineConnection?.sendAction(name,payload||{}))ctx.toast('Conexão com o anfitrião perdida.',{variant:'warn'});
          return;
        }
        match.world.command(name, payload);
      },
      onMove: (x, z) => {
        // Analógico do controle também tira o jogador da saída de bola (o
        // toque no stick é gesto de "entrar em campo", como no console).
        // Precisa vir ANTES do guard de fase: no pré-jogo a fase ainda não é
        // 'live', e era justamente aí que o gamepad ficava preso.
        if (Math.hypot(x, z) > 0.2) startFromKickoff();
        if (paused || stage !== 'live') return;
        match.world.input.moveX = x;
        match.world.input.moveZ = z;
        if(onlineRole==='guest')onlineConnection?.sendInput(match.world.input);
      },
      onSprint: value => {
        if (stage !== 'live') return;
        match.world.input.sprint = value;
        if(onlineRole==='guest')onlineConnection?.sendInput(match.world.input);
      }
    });
    // Os controles só entram depois do pré-jogo.
    controls.setEnabled(false);
    // Controle Xbox/PlayStation: com ele conectado os botões virtuais somem
    // (fica só o placar e o pause) e o jogo é dirigido pelo gamepad.
    const applyPadMode = ({ connected, family }) => {
      stageBox.classList.toggle('play--gamepad', Boolean(connected));
      controls?.setPadMode?.(Boolean(connected), family);
      hud?.setPadMode?.(Boolean(connected), family);
    };
    const stopPadWatch = gamepad.onChange(applyPadMode);
    applyPadMode({ connected: gamepad.connected, family: gamepad.family });
    stageBox.dataset.padLegend = stageBox.dataset.padLegend || '';
    unsubscribers.push(stopPadWatch);
    match.start();
    // O jogo fica congelado no pré-jogo — o relógio só corre quando o
    // usuário toca para entrar em campo. O laço de render também para:
    // a arte do estádio está por cima do canvas, então cada quadro em
    // software cairia no vazio — e travaria o fio de eventos da página.
    match.world.setPaused(true);
    match.engine.stop();
    if(onlineRole==='host'){
      if(pendingRemoteInput)match.world.setControlInputForSide('away',pendingRemoteInput);
      for(const action of pendingRemoteActions.splice(0))match.world.commandForSide('away',action.name,action.payload||{});
    }else if(onlineRole==='guest'&&pendingRemoteSnapshot){
      match.world.applyRemoteSnapshot(pendingRemoteSnapshot);
      for(const event of pendingRemoteEvents.splice(0))handleEvent(hydrateOnlineEvent(event,match));
    }
    // Gancho de testes: permite inspecionar o motor da partida no navegador.
    window.__xfcMatch = match;
    // O estádio escolhido envolve o 3D (atrás da arquibancada).
    dome = attachStadiumDome(match.engine.scene, stadiumIndex);
  }

  function creditMatch(event) {
    if (onlineRole || rewarded) return;
    rewarded = true;
    const userGoals = userSide === 'home' ? event.score[0] : event.score[1];
    const rivalGoals = userSide === 'home' ? event.score[1] : event.score[0];
    if(careerClub){
      // Nota ao vivo (6→10) vira a nota oficial da partida na carreira.
      if(rating)careerPerformance.liveRating=rating.value;
      const result=careerManager?settleManager(career,params.careerMatchId,event.score):settleCareer(career,params.careerMatchId,event.score,careerPerformance);
      matchReward={coins:0,goals:result?.goals||0};saveProfile(ctx.state);return;
    }
    if(params.ultimateMatchId){
      const result=settleUtMatch(ctx.state.profile,params.ultimateMatchId,[userGoals,rivalGoals]);
      matchReward={coins:result.coins||0,goals:userGoals};saveProfile(ctx.state);return;
    }
    const outcomeBonus = userGoals > rivalGoals ? 45 : userGoals === rivalGoals ? 25 : 0;
    const coins = 65 + outcomeBonus + userGoals * 5;
    matchReward = { coins, goals: userGoals };
    ctx.state.profile.coins = Math.max(0, Number(ctx.state.profile.coins) || 0) + coins;
    ctx.state.profile.matchesPlayed = (Number(ctx.state.profile.matchesPlayed) || 0) + 1;
    ctx.state.profile.xp = (Number(ctx.state.profile.xp) || 0) + 120;

    if (params.worldCupMatchId && ctx.state.profile.worldCupCampaign) {
      recordCampaignMatchResult(
        ctx.state.profile.worldCupCampaign,
        params.worldCupMatchId,
        event.score[0],
        event.score[1]
      );
    }
    // Campeonatos (Champions, Libertadores, Copa América e Copa do Mundo):
    // o resultado entra na tabela, no calendário e na artilharia.
    if (params.tournamentMatchId && params.tournamentCompetitionId) {
      const tournament = ctx.state.profile.tournaments?.[params.tournamentCompetitionId];
      if (tournament) {
        recordTournamentResult(tournament, params.tournamentMatchId, event.score[0], event.score[1]);
      }
    }
    saveProfile(ctx.state);
  }

  function handleEvent(event) {
    if(event.type==='pass-request')controls?.passFeedback(event.reason,event.accepted);
    if(careerClub&&(event.player||event.scorer)?.rosterId===career.player.id){
      if(event.type==='goal')careerPerformance.goals++;
      if(event.type==='shot')careerPerformance.shots++;
      if(event.type==='pass')careerPerformance.passes++;
    }
    // Nota AO VIVO 0–10 (começa 6): gol +2, assistência +1, passe certo,
    // chute perigoso e drible concluído valem décimos.
    if(rating){
      if(event.type==='goal'){
        if(event.scorer?.rosterId===heroId)rating.award('goal');
        else if(event.assist?.rosterId===heroId)rating.award('assist');
      }else if(event.type==='shot'&&event.dangerous&&event.player?.rosterId===heroId)rating.award('shot');
      else if(event.type==='pass-completed'&&event.from?.rosterId===heroId)rating.award('pass');
      else if(event.type==='dribble'&&event.player?.rosterId===heroId)rating.award('dribble');
      hud?.setRating(rating.value);
    }
    // Herói expulso: oferece ENCERRAR ou ASSISTIR.
    if(isPlayerCareer&&event.type==='card'&&event.color==='red'&&event.player?.rosterId===heroId)showDismissal(event);
    if (!hud) return;
    switch (event.type) {
      case 'entrance-beat': {
        if (!entranceCaption) break;
        entranceCaption.textContent = event.caption || '';
        entranceCaption.classList.remove('is-fresh');
        // Reflow curto para a legenda entrar com fade a cada virada de cena.
        void entranceCaption.offsetWidth;
        entranceCaption.classList.add('is-fresh');
        for (const step of entranceSteps) {
          const index = PREMATCH_BEATS.findIndex(beat => beat.id === step.dataset.beat);
          step.classList.toggle('is-current', index === event.index);
          step.classList.toggle('is-done', index < event.index);
        }
        break;
      }
      case 'entrance-end': {
        beginLive();
        break;
      }
      case 'goal': {
        const team = event.team === 'home' ? home : away;
        const [homeScore, awayScore] = event.score;
        /* torcida no gol: silêncio */
        const scorerName = event.scorer?.name || (event.ownGoalBy ? `${event.ownGoalBy.name} (contra)` : 'GOL');
        // A comemoração fica no rodapé, com a camisa e o nome de quem fez o gol.
        hud.showGoalCard({
          number: event.scorer?.number,
          name: scorerName,
          score: `${homeScore} × ${awayScore}`
        });
        hud.pushEvent(`⚽ ${Math.floor(event.minute)}' ${team.name} — ${scorerName}`, 'goal');
        // A câmera fecha no autor, que corre com os braços erguidos; o nome
        // permanece sob a cabeça e no cartão da HUD durante a comemoração.
        try {
          const scorer = event.scorer?.side === event.team ? event.scorer : null;
          const celebration = event.celebration || 'classic';
          scorer?.model?.celebrate?.(3.4, celebration);
          const teammates = scorer ? (match?.teams?.[event.team]?.players || [])
            .filter(player => player.active && !player.isKeeper && player !== scorer)
            .sort((a, b) => Math.hypot(a.x - scorer.x, a.z - scorer.z)
              - Math.hypot(b.x - scorer.x, b.z - scorer.z))
            .slice(0, 2) : [];
          teammates.forEach((player, index) => {
            player.model.celebrate?.(2.6, index === 0 ? 'airplane' : 'point');
          });
        } catch { /* comemorações são detalhe visual */ }
        break;
      }
      case 'kickoff':
        break;
      case 'card': {
        const team = event.team === 'home' ? home : away;
        const color = event.color === 'red' ? '🟥' : '🟨';
        if (event.color === 'red') boo();
        else whistle('short');
        hud.pushEvent(`${color} ${Math.floor(event.minute)}' ${team.name} — ${event.player.name}`, event.color);
        break;
      }
      case 'offside': {
        whistle('double');
        hud.pushEvent('🚩 Impedimento', 'info');
        break;
      }
      case 'foul': {
        whistle(event.card === 'red' ? 'double' : 'short');
        const names = {
          slide: 'carrinho',
          challenge: 'entrada',
          charge: 'carga',
          'charge-from-behind': 'carga por trás',
          contact: 'contato irregular'
        };
        const label = names[event.kind] || 'contato irregular';
        // Sem aviso gigante: falta, pênalti e lateral aparecem só no feed.
        hud.pushEvent(`🚨 ${Math.floor(event.minute)}' ${event.player.name} • ${label}`, 'foul');
        break;
      }
      case 'restart': {
        if (event.team === userSide) {
          const instructions = {
            penalty: ['PÊNALTI • CHUTE OU PASSE', 'PÊNALTI • escolha CHUTE ou PASSE'],
            freekick: ['FALTA • PASSE OU CHUTE DIRETO', 'FALTA • escolha PASSE, ENFIADA ou CHUTE'],
            corner: ['ESCANTEIO • PASSE OU CRUZAMENTO', 'ESCANTEIO • escolha PASSE, ENFIADA ou CHUTE'],
            goalkick: ['TIRO DE META • PASSE OU LANÇAMENTO', 'TIRO DE META • escolha PASSE ou ENFIADA'],
            throwin: ['LATERAL • PASSE OU LANÇAMENTO', 'LATERAL • escolha PASSE ou ENFIADA']
          }[event.kind] || ['BOLA PARADA • PASSE OU CHUTE', 'BOLA PARADA • escolha PASSE ou CHUTE'];
          hud.pushEvent(instructions[1], 'restart');
        }
        break;
      }
      case 'addedtime':
        // Acréscimo anunciado no telão/placar, como o quarto árbitro.
        hud.showBanner(`ACRÉSCIMOS · ${event.minutes} MIN`, 'info', 2400);
        break;
      case 'halftime':
        whistle('double');
        hud.showBanner('INTERVALO', 'info', 2600);
        if(onlineRole!=='guest')match?.world.setPaused(true);
        setTimeout(() => {
          if (stage !== 'result' && stage !== 'paused') showHalftime(event);
        }, 1200);
        break;
      case 'fulltime':
        // Resultado é DOM estático: não gastar GPU redesenhando o estádio
        // por baixo do painel (também evita atrasar o painel em WebViews lentos).
        match?.stop();
        whistle('long');
        creditMatch(event);
        match?.world.setPaused(true);
        controls?.setEnabled(false);
        setTimeout(() => {
          if (stage !== 'result' && stage !== 'paused') showResult(event);
        }, 900);
        break;
      default:
        break;
    }
  }

  function startMatch() {
    if (stage !== 'prematch') return;
    if(onlineRole==='guest'){
      stage='live';paused=false;
      match?.world.setPaused(false);
      match?.engine.start();
      beginLive();
      return;
    }
    whistle('triple');
    stage = 'entrance';
    paused = false;
    overlay.classList.add('is-visible', 'is-entrance');
    // Painel da cerimônia: a cena, a legenda do momento e os quatro capítulos.
    // A ordem é fixa e o marcador anda junto com o motor (`entrance-beat`).
    entranceCaption = el('span', { class: 'entrance__caption', text: PREMATCH_BEATS[0].caption });
    entranceSteps = PREMATCH_BEATS.map((beat, index) => el('span', {
      class: `entrance__step${index === 0 ? ' is-current' : ''}`,
      dataset: { beat: beat.id },
      text: beat.label
    }));
    overlay.replaceChildren(
      el('div', { class: 'entrance' },
        el('span', { class: 'entrance__eyebrow', text: STADIUMS[stadiumIndex]?.name || 'ESTÁDIO XFC' }),
        el('div', { class: 'entrance__teams' },
          el('div', { class: 'entrance__side' },
            teamMark(home, 'entrance__crest'),
            el('b', { text: home.name })
          ),
          el('span', { class: 'entrance__vs', text: '×' }),
          el('div', { class: 'entrance__side' },
            teamMark(away, 'entrance__crest'),
            el('b', { text: away.name })
          )
        ),
        el('div', { class: 'entrance__steps' }, ...entranceSteps),
        entranceCaption,
        el('button', {
          class: 'entrance__skip showcase__enter',
          type: 'button',
          text: 'Skip',
          'aria-label': 'Pular cerimônia',
          onClick: event => {
            event.stopPropagation();
            skipCeremony();
          }
        })
      )
    );
    match?.world.setPaused(false);
    match?.engine.start();
    const started = match?.world.startEntrance?.({ duration: 3.6 });
    if (!started) beginLive();
  }

  /** Pula túnel, hino e alinhamento e vai direto ao apito. */
  function skipCeremony() {
    if (stage !== 'entrance') return;
    match?.world.skipEntrance?.();
  }

  /**
   * Analógico do controle na primeira jogada: sai do congelamento do pré-jogo
   * e entra em campo como o toque faria. Sem isso, quem joga no gamepad
   * ficava preso no relógio parado até achar o botão na tela.
   */
  function startFromKickoff() {
    if (stage !== 'prematch') return;
    startMatch();
  }

  /** Fim da entrada: HUD, controles e a saída de bola. */
  function beginLive() {
    stage = 'live';
    entranceCaption = null;
    entranceSteps = [];
    overlay.replaceChildren();
    overlay.classList.remove('is-visible', 'is-entrance');
    setPauseButtonVisible(true);
    match?.world.setCameraMode('play');
    hud?.node.classList.add('is-visible');
    controls?.setEnabled(true);
  }

  function showHalftime(event) {
    stage = 'halftime';
    setPauseButtonVisible(false);
    if(onlineRole!=='guest')match?.world.setPaused(true);
    controls?.setEnabled(false);
    overlay.replaceChildren(el('div', { class: 'pause' },
      el('h2', { class: 'pause__title', text: 'INTERVALO' }),
      el('div', { class: 'pause__score' },
        el('span', { text: home.name }),
        el('b', { text: `${event.score[0]} - ${event.score[1]}` }),
        el('span', { text: away.name })
      ),
      el('div', { class: 'pause__stats' },
        statLine('Finalizações', event.stats.home.shots, event.stats.away.shots),
        statLine('Posse de bola', `${event.stats.home.possession}%`, `${event.stats.away.possession}%`),
        statLine('Escanteios', event.stats.home.corners, event.stats.away.corners),
        statLine('Faltas', event.stats.home.fouls, event.stats.away.fouls),
        statLine('Cartões', event.stats.home.cards, event.stats.away.cards)
      ),
      el('button', {
        class: 'btn btn--primary',
        type: 'button',
        onClick: () => {
          stage = 'live';
          setPauseButtonVisible(true);
          if(onlineRole!=='guest')match?.world.setPaused(false);
          overlay.replaceChildren();
          controls?.setEnabled(true);
        }
      }, 'SEGUNDO TEMPO')
    ));
    overlay.classList.add('is-visible');
  }

  function resultStatLine(label, homeValue, awayValue) {
    return el('div', { class: 'result__stat' },
      el('span', { text: String(homeValue) }),
      el('span', { class: 'result__stat-label', text: label }),
      el('span', { text: String(awayValue) })
    );
  }

  function statLine(label, homeValue, awayValue) {
    return el('div', { class: 'pause__stat' },
      el('span', { text: String(homeValue) }),
      el('span', { class: 'pause__stat-label', text: label }),
      el('span', { text: String(awayValue) })
    );
  }

  function showResult(event) {
    stage = 'result';
    setPauseButtonVisible(false);
    controls?.setEnabled(false);
    hud?.node.classList.remove('is-visible');
    applause();
    const [homeScore, awayScore] = event.score;
    const campaign = params.worldCupMatchId ? ctx.state.profile.worldCupCampaign : null;
    const campaignResult = campaign && campaign.lastResult?.matchId === params.worldCupMatchId
      ? campaign.lastResult
      : null;
    // Pênaltis vêm do motor (`event.penalties`/`event.winner`); a campanha só
    // entra como reserva. Sem isso a final decidida nos pênaltis aparecia
    // "EMPATE" mesmo com o jogo encerrado.
    const shootout = Array.isArray(event.penalties) ? event.penalties : null;
    let winner = event.winner || (homeScore === awayScore ? null : homeScore > awayScore ? 'home' : 'away');
    if (!winner && campaignResult?.winner) winner = campaignResult.winner === home.id ? 'home' : 'away';
    const champion = winner === 'home' ? home : winner === 'away' ? away : null;
    const seasonAward = careerClub && !careerManager ? pendingAwardCinematic(career) : null;

    overlay.replaceChildren(el('div', { class: 'result' },
      el('div', { class: 'result__flare' }),
      el('h2', { class: 'result__title', text: 'RESULTADO DA PARTIDA' }),
      el('div', { class: 'result__comp', text: params.competition?.title
        || (params.worldCupMatchId ? 'XFC WORLD CUP™'
          : params.tournamentMatchId ? 'Campeonato'
            : careerClub ? 'Carreira' : 'Partida amistosa') }),
      matchReward && el('div', { class: 'result__reward' },
        el('span', { class: 'result__reward-icon', text: '✦' }),
        el('b', { text: `+${matchReward.coins} MOEDAS` }),
        el('span', { text: 'adicionadas ao Ultimate Team' })
      ),
      (shootout || campaignResult?.decidedBy === 'penalties') && el('div', { class: 'result__penalties' },
        el('b', { text: 'DISPUTA DE PÊNALTIS' }),
        shootout ? el('span', { text: `${shootout[0]} × ${shootout[1]}` }) : null
      ),
      el('div', { class: 'result__teams' },
        el('div', { class: `result__team${winner === 'home' ? ' is-winner' : ''}` },
          el('span', { class: 'result__pill result__pill--home', text: 'CASA' }),
          teamMark(home, 'result__crest'),
          el('b', { class: 'result__name', text: home.name })
        ),
        el('div', { class: 'result__score' },
          el('b', { text: String(homeScore) }),
          el('span', { text: '-' }),
          el('b', { text: String(awayScore) })
        ),
        el('div', { class: `result__team${winner === 'away' ? ' is-winner' : ''}` },
          el('span', { class: 'result__pill result__pill--away', text: 'FORA' }),
          teamMark(away, 'result__crest'),
          el('b', { class: 'result__name', text: away.name })
        )
      ),
      el('div', { class: 'result__stats' },
        resultStatLine('Posse de bola', `${event.stats?.home.possession ?? 50}%`, `${event.stats?.away.possession ?? 50}%`),
        resultStatLine('Finalizações', event.stats?.home.shots ?? 0, event.stats?.away.shots ?? 0),
        resultStatLine('Chutes ao gol', event.stats?.home.shotsOn ?? 0, event.stats?.away.shotsOn ?? 0),
        resultStatLine('Passes certos', event.stats?.home.passesOn ?? 0, event.stats?.away.passesOn ?? 0),
        resultStatLine('Defesas', event.stats?.home.saves ?? 0, event.stats?.away.saves ?? 0),
        resultStatLine('Escanteios', event.stats?.home.corners ?? 0, event.stats?.away.corners ?? 0),
        resultStatLine('Faltas', event.stats?.home.fouls ?? 0, event.stats?.away.fouls ?? 0),
        resultStatLine('Cartões', event.stats?.home.cards ?? 0, event.stats?.away.cards ?? 0)
      ),
      champion
        ? el('div', { class: 'result__winner' },
          el('span', { class: 'result__winner-label', text: 'VENCEDOR' }),
          el('b', { text: champion.name })
        )
        : el('div', { class: 'result__winner result__winner--draw' },
          el('span', { class: 'result__winner-label', text: 'EMPATE' })
        ),
      el('div', { class: 'result__actions' },
        params.tournamentMatchId
          ? el('button', {
            class: 'btn btn--primary',
            type: 'button',
            onClick: () => ctx.go('competition', {
              competitionId: params.tournamentCompetitionId,
              returnTo: params.tournamentReturnTo || 'modes',
              panel: 'play'
            })
          }, 'CONTINUAR CAMPEONATO')
          : params.worldCupMatchId
          ? el('button', {
            class: 'btn btn--primary',
            type: 'button',
            onClick: () => ctx.go('worldcup', {
              mode: params.worldCupMode || campaign?.mode || '2027',
              returnTo: params.worldCupReturnTo || 'modes',
              // Copa convocada dentro da carreira: o botão volta para a Copa
              // da carreira, e o "voltar" dela retorna às competições.
              ...(params.worldCupCareer ? {fromCareer: true, kind: 'player'} : {})
            })
          }, 'CONTINUAR COPA')
          : careerClub ? el('button',{class:'btn btn--primary',type:'button',onClick:()=>ctx.go('career',{view:'hub',kind:careerManager?'manager':'player'})},
            seasonAward ? ({'ballon-dor':'BOLA DE OURO','puskas':'PRÊMIO PUSKÁS','golden-boot':'CHUTEIRA DE OURO'}[seasonAward.id]||'VER PRÊMIO') : 'VOLTAR À CARREIRA')
          : params.ultimateMatchId ? el('button',{class:'btn btn--primary',type:'button',onClick:()=>ctx.go('ultimate')},'VOLTAR AO CLUBE')
          : el('button', {
            class: 'btn btn--primary',
            type: 'button',
            onClick: () => ctx.go('play', {
              home: home.id,
              away: away.id,
              homeKit: params.homeKit ?? 0,
              awayKit: params.awayKit ?? 0,
              minutes,
              difficulty,
              stadium: params.stadium,
              competition: params.competition || null,
              returnTo: params.returnTo || 'menu'
            })
          }, 'REJOGAR'),
        el('button', {
          class: 'btn',
          type: 'button',
          onClick: () => ctx.go(params.returnTo || 'menu')
        }, params.returnTo === 'modes' ? 'VOLTAR AOS MODOS' : 'VOLTAR AO MENU'),
        el('button', {
          class: 'btn',
          type: 'button',
          onClick: () => ctx.go('menu')
        }, 'VOLTAR AO INÍCIO')
      )
    ));
    overlay.classList.add('is-visible');
  }

  let pausePanel=null;
  function showPause() {
    if(onlineRole){ctx.toast('Partida online: a pausa local não interrompe o adversário.',{variant:'warn'});return;}
    stage='paused';paused=true;setPauseButtonVisible(false);
    match?.world.setPaused(true);match?.stop();controls?.setEnabled(false);
    if(match)Object.assign(match.world.input,{moveX:0,moveZ:0,sprint:false});
    stageBox.classList.add('is-paused');
    const snapshot=match?.world.snapshot()||lastSnapshot;
    const userTeam=userSide==='home'?home:away;
    const stats=snapshot.stats;
    const detail=el('section',{class:'pause-reference__detail',hidden:true});
    const closeDetail=()=>{detail.hidden=true;detail.replaceChildren();pausePanel=null;};
    const panel=(title,...children)=>{
      pausePanel=closeDetail;detail.hidden=false;
      detail.replaceChildren(el('header',{},el('h2',{text:title}),el('button',{type:'button',class:'pause-reference__back',onClick:closeDetail,text:'VOLTAR'})),...children);
    };
    function showPlan(){
      const pitch=el('div',{class:'game-plan__pitch','aria-label':'Campo do plano de jogo'},el('i',{class:'game-plan__circle'}));
      for(const entry of match.world.getGamePlan()){
        const player=userTeam.players.find(p=>p.id===entry.rosterId)||entry;
        const card=footballCard({...player,role:entry.role},{crest:userTeam.crest});
        let point=planToPitch(entry);positionCard(card,point);pitch.appendChild(card);
        card.dataset.playerId=entry.id;
        enablePositionDrag(card,pitch,{getPosition:()=>point,onChange:next=>{
          const base=pitchToPlan(next);
          if(!match.world.setGamePlan(entry.id,base))return;
          point=next;
          // Escalação mexida NA PARTIDA não altera a oficial: a posição vale só
          // para este jogo (fica no `match` e sai com ele). No plano de jogo
          // fora da partida (elenco/central), sim, é salva na carreira.
          if(params.careerMatchId||params.ultimateMatchId){
            if(params.ultimateMatchId&&ctx.state.profile.ut?.pending){
              const u=ctx.state.profile.ut;u.pending.squad.positions[entry.rosterId]=next;
              const saved=u.squads.find(s=>s.id===u.pending.squad.id);if(saved)saved.positions[entry.rosterId]=next;
              home.plan[entry.rosterId]=base;
            }
            return;
          }
          ctx.state.profile.gamePlans||={};ctx.state.profile.gamePlans[userTeam.id]||={};
          ctx.state.profile.gamePlans[userTeam.id][entry.rosterId]=base;
          saveProfile(ctx.state);
        }});
      }
      panel('PLANO DE JOGO',el('p',{text:'Arraste as cartinhas livremente. No teclado, selecione uma carta e use as setas. As novas posições orientam a equipe ao retomar, sem teletransportar o lance.'}),pitch);
    }
    const leave=()=>params.tournamentMatchId?ctx.go('competition',{competitionId:params.tournamentCompetitionId,returnTo:params.tournamentReturnTo||'modes',panel:'play'}):ctx.go(careerClub?'career':params.ultimateMatchId?'ultimate':'menu',careerClub?{view:'hub',kind:careerManager?'manager':'player'}:{});
    const confirm=(title,message,action)=>panel(title,el('p',{text:message}),el('button',{type:'button',class:'pause-reference__confirm',onClick:action,text:'CONFIRMAR'}));
    const actions=[
      ['resume','▶','CONTINUAR PARTIDA',resumeMatch],
      ['restart','↻','REINICIAR PARTIDA',()=>confirm('REINICIAR PARTIDA','Recomeçar este confronto do zero? O placar atual será descartado.',()=>ctx.go('play',{...params,home:home.id,away:away.id,homeKit:params.homeKit||0,awayKit:params.awayKit||0}))],
      ['settings','⚙','CONFIGURAÇÕES',()=>panel('CONFIGURAÇÕES',
        graphicsSettings(ctx.state),
        el('p',{text:'CHUTE: segure até a carga completa para superchute. CORRER: segure para correr; arraste para cima para chapéu ou para baixo para pedalada.'}),
        careerClub&&!careerManager ? el('p',{text:'Câmera Pro · acompanha seu atleta, como nos treinos.'}) : el('label',{class:'pause-reference__setting'},el('span',{text:'Câmera de transmissão'}),el('select',{'aria-label':'Distância da câmera',onChange:e=>match.world.setCameraZoom(Number(e.target.value))},
          el('option',{value:'1',selected:match.world.cameraZoom===1,text:'Padrão'}),el('option',{value:'1.2',selected:match.world.cameraZoom===1.2,text:'Mais aberta'}))),
        el('p',{text:'Teclado: WASD/setas para mover, Shift para correr, J/E para passar, K para carregar o chute e F para carrinho.'}),
        el('button',{type:'button',class:'pause-reference__back',dataset:{pauseAction:'plan'},onClick:showPlan,text:'PLANO DE JOGO'}))],
      ['facts','▥','ESTATÍSTICAS',()=>panel('ESTATÍSTICAS',el('div',{class:'pause-reference__stats'},
        ...[['Posse de bola',stats.home.possession+'%',stats.away.possession+'%'],['Finalizações',stats.home.shots,stats.away.shots],['Chutes ao gol',stats.home.shotsOn,stats.away.shotsOn],['Escanteios',stats.home.corners,stats.away.corners],['Faltas',stats.home.fouls,stats.away.fouls],['Cartões',stats.home.cards,stats.away.cards]].map(([label,a,b])=>statLine(label,a??0,b??0))))],
      ['end','⇥','SAIR DA PARTIDA',()=>confirm('SAIR DA PARTIDA','Sair sem registrar este resultado?',leave)]
    ];
    let selectedAction=resumeMatch;
    const menu=el('nav',{class:'pause-reference__menu','aria-label':'Partida pausada'},...actions.map(([id,icon,title,action],index)=>el('button',{
      type:'button',class:'pause-reference__item'+(index===0?' is-primary':''),dataset:{pauseAction:id},
      'aria-label':title,onClick:action,onFocus:()=>{selectedAction=action;}
    },el('img',{class:'pause-reference__row-art',src:`assets/ui/pause/${id}.png`,alt:'',draggable:'false'}))));
    const pause=el('div',{class:'pause-reference'},
      el('div',{class:'pause-reference__brand'},el('img',{src:'assets/ui/pause/brand.png',alt:'XFC 27',draggable:'false'})),
      menu,detail,el('footer',{class:'pause-reference__footer'},
        el('button',{type:'button','aria-label':'Selecionar',onClick:()=>selectedAction()},el('img',{src:'assets/ui/pause/select.png',alt:'',draggable:'false'})),
        el('button',{type:'button','aria-label':'Voltar',onClick:()=>pausePanel?pausePanel():resumeMatch()},el('img',{src:'assets/ui/pause/back.png',alt:'',draggable:'false'})))
    );
    overlay.replaceChildren(pause);overlay.classList.add('is-visible');
    menu.querySelector('button')?.focus({preventScroll:true});
  }

  function resumeMatch() {
    pausePanel=null;stage='live';paused=false;stageBox.classList.remove('is-paused');
    setPauseButtonVisible(true);match?.world.setPaused(false);
    overlay.replaceChildren();overlay.classList.remove('is-visible');
    if(!spectatorMode)controls?.setEnabled(true);
    match?.resumeRender();
  }

  // -------------------------------- expulsão do herói (carreira jogador) ----

  function showDismissal(event) {
    if (dismissalShown || !match) return;
    dismissalShown = true;
    match.stop();
    match.world.setPaused(true);
    controls?.setEnabled(false);
    setPauseButtonVisible(false);
    stage = 'dismissed';
    const choose = watch => {
      if (stage !== 'dismissed') return;
      if (watch) {
        spectatorMode = true;
        match.world.setSpectator(true);
        stage = 'live';
        overlay.replaceChildren();
        overlay.classList.remove('is-visible');
        setPauseButtonVisible(true);
        match.world.setPaused(false);
        match.resumeRender();
      } else {
        const snapshot = match.world.snapshot();
        const endEvent = {
          score: Array.isArray(snapshot.score) ? snapshot.score.slice() : [0, 0],
          stats: snapshot.stats,
          phase: 'fulltime'
        };
        match.stop();
        match.world.setPaused(true);
        controls?.setEnabled(false);
        creditMatch(endEvent);
        showResult(endEvent);
      }
    };
    overlay.replaceChildren(el('div', { class: 'play-dismissal' },
      el('div', { class: 'play-dismissal__card', 'aria-hidden': 'true' }),
      el('span', { class: 'play-dismissal__eyebrow', text: 'EXPULSÃO' }),
      el('h2', { class: 'play-dismissal__title', text: 'CARTÃO VERMELHO' }),
      el('p', { class: 'play-dismissal__text',
        text: `${event.player?.name || 'Seu jogador'} foi expulso. Quer encerrar a partida ou assistir o resto do jogo como espectador?` }),
      el('div', { class: 'play-dismissal__actions' },
        el('button', { class: 'btn btn--primary', type: 'button', text: 'ASSISTIR', onClick: () => choose(true) }),
        el('button', { class: 'btn', type: 'button', text: 'ENCERRAR PARTIDA', onClick: () => choose(false) })
      )
    ));
    overlay.classList.add('is-visible');
  }

  // ------------------------------------------------------------- montagem --

  // Primeiro publica uma tela estável. A criação do contexto WebGL, do estádio
  // e dos modelos pesa na CPU; ela acontece só depois que a tela anterior foi
  // retirada do host e o WebView já teve oportunidade de pintar este estado.
  // A arte de carregamento (a mesma da tela "Carregando...") cobre a espera.
  overlay.replaceChildren(buildLoadingCard(params), el('span', { class: 'ref-sr', text: 'Carregando a partida…' }));
  overlay.classList.add('is-visible');

  // Buffers reaproveitados pelo laço de HUD (ver `projectToStage`).
  const projectionPoint = { x: 0, y: 0, z: 0, visible: true };
  const controlledPoint = { x: 0, y: 0, z: 0, visible: true };
  const projectedPlayers = [];
  const frame = () => {
    if (!match) return;
    const snapshot = match.world.snapshot();
    lastSnapshot = snapshot;
    if(onlineRole==='host'&&['live','halftime'].includes(stage)&&onlineConnection?.isOpen){
      const state=match.world.networkSnapshot();
      if(state)onlineConnection.send({type:'state',state});
    }
    // Etiquetas sobre a cabeça de TODOS os atletas (como no eFootball/FC Mobile).
    // Os objetos e o vetor de projeção são reaproveitados entre quadros: a HUD
    // agora desenha 8x por segundo e recriar 22 objetos por quadro (com um
    // vetor novo para cada) era lixo de memória suficiente para engasgar em
    // celular modests.
    const all = match.world.members('home').concat(match.world.members('away'));
    const controlledPlayer = all.find(player => match.world.isUserControlled(player)) || null;
    if (projectedPlayers.length !== all.length) {
      projectedPlayers.length = 0;
      for (let index = 0; index < all.length; index += 1) {
        projectedPlayers.push({ id: '', number: 0, name: '', side: '', active: true, visible: false, x: 0, y: 0, z: 0 });
      }
    }
    for (let index = 0; index < all.length; index += 1) {
      const player = all[index];
      projectToStage(match.engine.camera, {
        x: player.root.position.x,
        y: 2.32,
        z: player.root.position.z
      }, projectionPoint);
      // Verificar se está atrás do plano da câmera (não mostrar nome)
      const visible = projectionPoint.z > 0 && projectionPoint.x > 20 && projectionPoint.x < 1260
        && projectionPoint.y > 20 && projectionPoint.y < 700;
      const entry = projectedPlayers[index];
      entry.id = player.id || `${player.side}-${player.number}`;
      entry.number = player.number;
      entry.name = player.name;
      entry.side = player.side;
      entry.active = player.active !== false;
      entry.visible = visible;
      entry.x = projectionPoint.x;
      entry.y = projectionPoint.y;
      entry.z = projectionPoint.z;
    }
    let controlled = null;
    if (controlledPlayer) {
      const point = projectToStage(match.engine.camera, {
        x: controlledPlayer.root.position.x,
        y: 2.32,
        z: controlledPlayer.root.position.z
      }, controlledPoint);
      controlled = { player: controlledPlayer, x: point.x, y: point.y, z: point.z, visible: point.z > 0 };
    }
    hud?.update(snapshot, projectedPlayers, {
      x: match.ball.state.position.x,
      z: match.ball.state.position.z
    }, controlled);
  };
  return {
    node,
    mount() {
      if (initialized || unmounted) return;
      initialized = true;
      // Um requestAnimationFrame + uma tarefa separada deixam o fundo e a
      // mensagem de carregamento aparecerem antes do trabalho pesado do WebGL.
      initializeFrame = requestAnimationFrame(() => {
        initializeTimer = setTimeout(() => {
          if (unmounted) return;
          try {
            buildMatch();
            // O carregamento já escolheu estádio, uniforme e condições. Não
            // interponha outra tela de foto/"toque para entrar": vá direto à
            // entrada em campo e, dela, ao apito inicial.
            overlay.replaceChildren();
            hud?.node.classList.remove('is-visible');
            timer = setInterval(frame, 120);
            startMatch();
          } catch (error) {
            console.error('XFC: não foi possível preparar a partida 3D', error);
            overlay.replaceChildren(el('div', { class: 'play__loading play__loading--error' },
              el('b', { text: 'NÃO FOI POSSÍVEL ABRIR A PARTIDA' }),
              el('span', { text: 'Volte ao menu e tente novamente.' }),
              el('button', { class: 'btn btn--primary', type: 'button', onClick: () => ctx.go('menu') }, 'VOLTAR AO MENU')
            ));
          }
        }, 0);
      });
    },
    onKey(event) {
      if(stage==='paused'&&!pausePanel&&['ArrowUp','ArrowDown'].includes(event.key)){
        const items=[...overlay.querySelectorAll('.pause-reference__item')],index=items.indexOf(document.activeElement);
        items[(index+(event.key==='ArrowDown'?1:-1)+items.length)%items.length]?.focus();return true;
      }
      if (event.key === 'Escape' || event.key === 'Backspace') {
        if (stage === 'dismissed') { return true; } // exige escolha explícita
        if (stage === 'live') {
          showPause();
          return true;
        }
        if (stage === 'paused') {
          if(pausePanel){pausePanel();return true;}
          resumeMatch();
          return true;
        }
        if (stage === 'entrance') {
          skipCeremony();
          return true;
        }
        if (stage === 'prematch') {
          ctx.go('menu');
          return true;
        }
        ctx.go('menu');
        return true;
      }
      return false;
    },
    unmount() {
      unmounted = true;
      cancelAnimationFrame(initializeFrame);
      clearTimeout(initializeTimer);
      clearInterval(timer);
      for (const off of unsubscribers) off?.();
      unsubscribers.length = 0;
      onlineUnsubscribe?.();
      onlineUnsubscribe=null;
      if(onlineConnection){onlineConnection.send({type:'leave'});onlineConnection.close();}
      dome?.dispose();
      controls?.dispose();
      hud?.dispose();
      match?.dispose();
    }
  };
}
