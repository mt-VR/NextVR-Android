import {graphicsSettings} from '../ui/graphics-settings.js';
// Menu Customise do XFC 27: grade 4 × 2 de configurações, perfil, equipes,
// elenco, criação de jogador e trilha sonora, no visual azul das referências.

import { el } from '../ui/dom.js';
import { xfc27Hotspot, xfc27Screen, xfc27Footer } from '../ui/reference-menu.js';
import { xfEsportesBadge, xfcWordmark } from '../ui/brand.js';
import { saveProfile } from '../state.js';

const TILES = [
  { id: 'controls', title: 'CONTROLES', icon: 'settings', description: 'Personalize os controles do jogo.', rect: [36,164,520,148] },
  { id: 'video', title: 'VÍDEO', icon: 'playtime', description: 'Ajuste as opções gráficas e de tela.', rect: [570,164,519,148] },
  { id: 'audio', title: 'ÁUDIO', icon: 'music', description: 'Configure o som do jogo.', rect: [36,328,520,139] },
  { id: 'gameplay', title: 'JOGABILIDADE', icon: 'online', description: 'Ajuste a jogabilidade, IA e dificuldade.', rect: [570,328,519,139] },
  { id: 'language', title: 'IDIOMA', icon: 'online', description: 'Escolha o idioma do jogo.', rect: [36,482,520,130] },
  { id: 'personalization', title: 'PERSONALIZAÇÃO', icon: 'create', description: 'Altere seu time, uniformes e jogadores.', rect: [570,482,519,130] },
  { id: 'updates', title: 'ATUALIZAÇÕES', icon: 'playtime', description: 'Veja a versão instalada e conteúdos disponíveis.', rect: [36,627,520,130] },
  { id: 'about', title: 'SOBRE', icon: 'profile', description: 'Veja informações sobre o XFC 27.', rect: [570,627,519,130] }
];

const ICONS = {
  settings: '<svg viewBox="0 0 64 64"><path d="M27 3h10l2 8a22 22 0 0 1 5 2l7-4 7 8-5 6a22 22 0 0 1 1 6l8 4v10l-8 2a22 22 0 0 1-2 5l4 7-8 7-6-5a22 22 0 0 1-6 1l-4 8H22l-2-8a22 22 0 0 1-5-2l-7 4-7-8 5-6a22 22 0 0 1-1-6l-8-4V28l8-2a22 22 0 0 1 2-5l-4-7 8-7 6 5a22 22 0 0 1 6-1z" transform="translate(3 0) scale(.9)"/><circle cx="32" cy="33" r="10" fill="#102d62"/></svg>',
  profile: '<svg viewBox="0 0 64 64"><rect x="11" y="5" width="42" height="54" rx="3"/><circle cx="32" cy="23" r="8" fill="#102d62"/><path d="M21 47h22M22 53h20" stroke="#102d62" stroke-width="4" stroke-linecap="round"/></svg>',
  online: '<svg viewBox="0 0 64 64"><circle cx="38" cy="28" r="22" fill="none" stroke="currentColor" stroke-width="6"/><path d="M17 29h42M38 6c-8 9-11 17-11 23s3 15 11 21m0-44c8 9 11 17 11 23s-3 15-11 21" fill="none" stroke="currentColor" stroke-width="4"/><path d="M7 48a17 17 0 0 1 25-15l-3 8 10-1-2 10a17 17 0 0 1-30-2Z"/></svg>',
  playtime: '<svg viewBox="0 0 64 64"><path d="M12 4h40v7L40 25v14l12 14v7H12v-7l12-14V25L12 11z"/><path d="M22 13h20M22 51h20" stroke="#102d62" stroke-width="4"/></svg>',
  edit: '<svg viewBox="0 0 64 64"><path d="M8 9h48v46H8z" fill="none" stroke="currentColor" stroke-width="5"/><path d="M32 10v44M9 32h46M32 26a6 6 0 1 0 0 12 6 6 0 0 0 0-12Z" fill="none" stroke="currentColor" stroke-width="4"/><path d="m37 49 16-16 7 7-16 16-9 2z"/></svg>',
  sheet: '<svg viewBox="0 0 64 64"><path d="M8 8h48v48H8z" fill="none" stroke="currentColor" stroke-width="5"/><path d="M32 9v46M9 32h46M32 26a6 6 0 1 0 0 12 6 6 0 0 0 0-12Z" fill="none" stroke="currentColor" stroke-width="4"/></svg>',
  create: '<svg viewBox="0 0 64 64"><circle cx="25" cy="18" r="11"/><path d="M4 56c0-13 9-22 21-22s20 9 20 22"/><circle cx="49" cy="46" r="13"/><path d="M49 39v14M42 46h14" stroke="#102d62" stroke-width="4" stroke-linecap="round"/></svg>',
  music: '<svg viewBox="0 0 64 64"><path d="M37 10v35a10 10 0 1 1-6-9V17l26-7v35a10 10 0 1 1-6-9V7z"/><path d="M37 20l20-6" stroke="#102d62" stroke-width="4"/></svg>'
};

function logoLockup() {
  return el('div', { class: 'customise__brand', 'aria-label': 'XFC 27' },
    el('span', { class: 'customise__badge', html: xfEsportesBadge({ title: 'XF Esports' }) }),
    el('span', { class: 'customise__wordmark', html: xfcWordmark() }),
    el('b', { class: 'customise__year', text: '27' })
  );
}

export function customiseScreen(ctx, params = {}) {
  let focusIndex = Math.max(0, TILES.findIndex(tile => tile.id === params.focus));
  let dialog = null;

  const node=xfc27Screen('screen--customise','settings','Configurações XFC 27');
  const buttons=TILES.map((tile,index)=>{
    const button=xfc27Hotspot(`${tile.title}. ${tile.description}`,tile.rect,()=>activate(index),{
      class:`ref-button xfc27-action customise__tile${index===focusIndex?' is-active':''}`,
      role:'gridcell',dataset:{tile:tile.id},'aria-pressed':index===focusIndex?'true':'false'
    });
    node.append(button);return button;
  });
  // O perfil continua editável pelo ícone no topo, sem criar um cartão que não
  // existe na arte fornecida.
  node.append(xfc27Hotspot('Perfil do jogador',[1464,17,94,77],()=>openDialog({id:'profile',title:'PERFIL',description:'Seu nome, progresso e identidade XFC.'}),{class:'ref-button xfc27-action customise__profile'}));
  xfc27Footer(node,{select:()=>activate(focusIndex),back:()=>ctx.go(params.returnTo||'menu',params.returnParams||{})});

  function updateFocus() {
    buttons.forEach((button, index) => {
      const active = index === focusIndex;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  function closeDialog() {
    dialog?.remove();
    dialog = null;
  }

  function openDialog(tile) {
    closeDialog();
    const title = tile.id === 'accessibility' ? 'ACCESSIBILITY' : tile.title.replace('\n', ' ');
    const copy = tile.id === 'accessibility'
      ? 'Personalize a leitura e os controles para jogar com conforto.'
      : tile.description;
    const body = el('div', { class: 'customise__dialog-body' });
    let saveAction = () => { saveProfile(ctx.state); closeDialog(); };

    if (tile.id === 'controls') {
      const scheme=el('select',{'aria-label':'Esquema de controles'},
        ...[['classic','Clássico'],['alternate','Alternativo']].map(([value,text])=>el('option',{value,text,selected:(ctx.state.settings.controlScheme||'classic')===value})));
      scheme.addEventListener('change',()=>{ctx.state.settings.controlScheme=scheme.value;});
      body.append(el('label',{class:'customise__field'},el('span',{text:'Esquema de controles'}),scheme),
        toggleRow('Vibração',ctx.state.settings.vibration!==false,value=>{ctx.state.settings.vibration=value;}),
        el('p',{class:'customise__note',text:'Os controles de passe, chute, corrida, troca e drible permanecem ligados à partida.'}));
    } else if (tile.id === 'video') {
      const brightness=el('input',{type:'range',min:'50',max:'130',value:String(ctx.state.settings.brightness??100),'aria-label':'Brilho da tela'});
      brightness.addEventListener('input',()=>{ctx.state.settings.brightness=Number(brightness.value);});
      if (globalThis.xfcDesktop) {
        const display=el('select',{'aria-label':'Modo de tela'},el('option',{value:'fullscreen',text:'Tela cheia'}),el('option',{value:'windowed',text:'Janela'}));
        globalThis.xfcDesktop.isFullscreen().then(full=>{display.value=full?'fullscreen':'windowed';});
        display.addEventListener('change',()=>{globalThis.xfcDesktop.setFullscreen(display.value==='fullscreen');});
        body.append(el('label',{class:'customise__setting-row'},el('span',{text:'Modo de tela'}),display),
          el('p',{class:'customise__note',text:'F11 ou Alt + Enter alterna entre tela cheia e janela.'}));
      }
      body.append(graphicsSettings(ctx.state),el('label',{class:'customise__setting-row'},el('span',{text:'Brilho da tela'}),brightness));
    } else if (tile.id === 'audio') {
      const volume=el('input',{type:'range',min:'0',max:'100',value:String(ctx.state.settings.volume??78),'aria-label':'Volume geral'});
      volume.addEventListener('input',()=>{ctx.state.settings.volume=Number(volume.value);});
      body.append(el('label',{class:'customise__setting-row'},el('span',{text:'Volume geral'}),volume),
        toggleRow('Trilha sonora',ctx.state.settings.trax!==false,value=>{ctx.state.settings.trax=value;}));
    } else if (tile.id === 'gameplay') {
      const difficulty=el('select',{'aria-label':'Dificuldade'},
        ...[['easy','Fácil'],['normal','Normal'],['hard','Difícil']].map(([value,text])=>el('option',{value,text,selected:(ctx.state.settings.difficulty||'normal')===value})));
      difficulty.addEventListener('change',()=>{ctx.state.settings.difficulty=difficulty.value;});
      body.append(el('label',{class:'customise__field'},el('span',{text:'Dificuldade da IA'}),difficulty),
        toggleRow('Assistência de passe',ctx.state.settings.passAssist!==false,value=>{ctx.state.settings.passAssist=value;}));
    } else if (tile.id === 'language') {
      body.append(el('label',{class:'customise__field'},el('span',{text:'Idioma'}),
        el('select',{'aria-label':'Idioma'},el('option',{value:'pt-BR',text:'Português (Brasil)',selected:true}))),
        el('p',{class:'customise__note',text:'A interface atual do XFC 27 está disponível em Português (Brasil).'}));
    } else if (tile.id === 'personalization') {
      body.append(
        el('button',{type:'button',class:'customise__dialog-save',text:'Times e uniformes',onClick:()=>ctx.go('kickoff')}),
        el('button',{type:'button',class:'customise__dialog-save',text:'Formação e elenco',onClick:()=>ctx.go('squad',{teamId:ctx.state.selection.home||'fc-barcelona'})}),
        el('button',{type:'button',class:'customise__dialog-save',text:'Biblioteca de faces, escudos e camisas',onClick:()=>ctx.go('asset-library',{returnTo:'customise'})})
      );
    } else if (tile.id === 'updates') {
      body.append(el('p',{class:'customise__note',text:'XFC 27 para Android · conteúdo instalado localmente. As atualizações chegam junto com um novo APK validado.'}));
    } else if (tile.id === 'about') {
      const matches=Number(ctx.state.profile.matchesPlayed||0);
      body.append(el('div',{class:'customise__stats'},
        el('div',{},el('b',{text:String(matches)}),el('span',{text:'PARTIDAS'})),
        el('div',{},el('b',{text:'XFC 27'}),el('span',{text:'VERSÃO'}))),
        el('p',{class:'customise__note',text:'Jogo de futebol offline com carreira, competições, treino e Ultimate Team local.'}));
    } else if (tile.id === 'profile') {
      const name = el('input', { class: 'customise__text-input', type: 'text', maxlength: '24', value: ctx.state.profile.name || 'XFC Player', 'aria-label': 'Nome do perfil' });
      body.append(el('label', { class: 'customise__field' }, el('span', { text: 'Nome do jogador' }), name));
      saveAction = () => {
        ctx.state.profile.name = name.value.trim() || 'XFC Player';
        saveProfile(ctx.state);
        ctx.toast('Perfil atualizado.');
        closeDialog();
      };
    } else if (tile.id === 'online') {
      body.append(
        toggleRow('Status online', ctx.state.settings.online !== false, value => { ctx.state.settings.online = value; }),
        toggleRow('Jogo entre plataformas', ctx.state.settings.crossplay !== false, value => { ctx.state.settings.crossplay = value; }),
        el('p', { class: 'customise__note', text: 'As preferências ficam salvas neste aparelho.' })
      );
    } else if (tile.id === 'playtime') {
      const matches = Number(ctx.state.profile.matchesPlayed || 0);
      body.append(
        el('div', { class: 'customise__stats' },
          el('div', {}, el('b', { text: String(matches) }), el('span', { text: 'PARTIDAS' })),
          el('div', {}, el('b', { text: matches ? `${Math.max(1, Math.round(matches * 0.2))}h` : '0h' }), el('span', { text: 'TEMPO DE JOGO' }))
        ),
        el('p', { class: 'customise__note', text: 'Continue jogando para atualizar suas estatísticas.' })
      );
    } else if (tile.id === 'create-player') {
      const name = el('input', { class: 'customise__text-input', type: 'text', maxlength: '20', placeholder: 'Nome do atleta', 'aria-label': 'Nome do atleta' });
      const number = el('input', { class: 'customise__text-input customise__text-input--number', type: 'number', min: '1', max: '99', value: '10', 'aria-label': 'Número da camisa' });
      body.append(
        el('label', { class: 'customise__field' }, el('span', { text: 'Nome do atleta' }), name),
        el('label', { class: 'customise__field' }, el('span', { text: 'Número' }), number)
      );
      saveAction = () => {
        const playerName = name.value.trim();
        if (!playerName) {
          name.focus();
          return;
        }
        ctx.state.profile.createdPlayer = { name: playerName, number: Number(number.value) || 10 };
        saveProfile(ctx.state);
        ctx.toast(`${playerName} foi criado.`);
        closeDialog();
      };
    } else if (tile.id === 'trax') {
      body.append(
        toggleRow('Trilha sonora', ctx.state.settings.trax !== false, value => { ctx.state.settings.trax = value; }),
        el('p', { class: 'customise__note', text: 'Ative ou silencie a música do XFC.' })
      );
    } else if (tile.id === 'accessibility') {
      body.append(
        toggleRow('Texto ampliado', Boolean(ctx.state.settings.largeText), value => { ctx.state.settings.largeText = value; }),
        toggleRow('Alto contraste', Boolean(ctx.state.settings.highContrast), value => { ctx.state.settings.highContrast = value; }),
        toggleRow('Vibração', ctx.state.settings.vibration !== false, value => { ctx.state.settings.vibration = value; })
      );
    }

    const close = () => closeDialog();
    const panel = el('section', { class: 'customise__dialog', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
      el('button', { class: 'customise__dialog-close', type: 'button', 'aria-label': 'Fechar', onClick: close }, '×'),
      el('span', { class: 'customise__dialog-kicker', text: 'XFC 27  /  CUSTOMISE' }),
      el('h2', { class: 'customise__dialog-title', text: title }),
      el('p', { class: 'customise__dialog-copy', text: copy }),
      body,
      el('button', { class: 'customise__dialog-save', type: 'button', onClick: () => saveAction() }, tile.id === 'profile' || tile.id === 'create-player' ? 'SALVAR' : 'CONCLUÍDO')
    );
    dialog = el('div', { class: 'customise__scrim', onClick(event) { if (event.target === dialog) close(); } }, panel);
    node.appendChild(dialog);
    panel.querySelector('input')?.focus();
  }

  function toggleRow(label, initial, onChange) {
    const input = el('input', { type: 'checkbox', checked: initial ? 'checked' : null, 'aria-label': label });
    input.addEventListener('change', () => onChange(input.checked));
    return el('label', { class: 'customise__toggle-row' }, el('span', { text: label }), el('span', { class: 'customise__toggle' }, input, el('i')));
  }

  function activate(index) {
    focusIndex = (index + TILES.length) % TILES.length;
    updateFocus();
    const tile = TILES[focusIndex];
    if (tile.id === 'edit-teams') {
      ctx.go('kickoff');
    } else if (tile.id === 'team-sheets') {
      ctx.go('squad', { teamId: ctx.state.selection.home || 'fc-barcelona' });
    } else {
      openDialog(tile);
    }
  }

  if (params.panel === 'accessibility') {
    openDialog({ id: 'accessibility', title: 'ACCESSIBILITY', description: 'Ajuste a leitura e os controles.' });
  }

  return {
    node,
    onKey(event) {
      if (dialog) {
        if (event.key === 'Escape' || event.key === 'Backspace') {
          closeDialog();
          return true;
        }
        return false;
      }
      if (event.key === 'ArrowRight') { focusIndex = (focusIndex % 4) + (Math.floor(focusIndex / 4) * 4); focusIndex = Math.min(TILES.length - 1, focusIndex + 1); updateFocus(); return true; }
      if (event.key === 'ArrowLeft') { focusIndex = Math.max(0, focusIndex - 1); updateFocus(); return true; }
      if (event.key === 'ArrowDown') { focusIndex = Math.min(TILES.length - 1, focusIndex + 4); updateFocus(); return true; }
      if (event.key === 'ArrowUp') { focusIndex = Math.max(0, focusIndex - 4); updateFocus(); return true; }
      if (event.key === 'Enter' || event.key === ' ') { activate(focusIndex); return true; }
      if (event.key === 'Escape' || event.key === 'Backspace') { ctx.go(params.returnTo || 'menu',params.returnParams || {}); return true; }
      return false;
    }
  };
}
