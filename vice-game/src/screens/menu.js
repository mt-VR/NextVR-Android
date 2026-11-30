// Menu Principal Neon de GTA VI Mobile (Vice Leonida) — 100% funcional, acessível e fluido em paisagem.

import { CHARACTERS, MISSIONS } from '../data/missions.js';
import { VEHICLE_MODELS } from '../data/vehicles.js';
import { QUALITY_PRESETS } from '../world/engine.js';
import { saveProfile } from '../state.js';
import { uiClick } from '../audio.js';
import { el } from '../ui/dom.js';

export function createMenuScreen({ profile, onPlay, toast }) {
  let subview = 'home'; // 'home' | 'characters' | 'missions' | 'garage' | 'settings'

  const root = el('div', { class: 'vc-menu' });

  function render() {
    root.innerHTML = '';

    // Fundo estilizado pôr do sol Vice Beach com silhuetas de palmeiras e arranha-céus em SVG puro
    const bg = el('div', { class: 'vc-menu__bg' },
      el('div', { class: 'vc-menu__sun' }),
      el('div', { class: 'vc-menu__grid-floor' })
    );

    const activeChar = CHARACTERS.find(c => c.id === profile.characterId) || CHARACTERS[0];
    const completedCount = profile.completedMissions.length;

    const topBar = el('header', { class: 'vc-menu__header' },
      el('div', { class: 'vc-brand' },
        el('span', { class: 'vc-brand__kicker', text: 'BEM-VINDO AO ESTADO DE LEONIDA' }),
        el('h1', { class: 'vc-brand__title' },
          'VICE ',
          el('em', { class: 'vc-brand__vi', text: 'VI' }),
          el('small', { class: 'vc-brand__mobile', text: 'MOBILE' })
        )
      ),
      el('div', { class: 'vc-profile-strip' },
        el('a', {
          href: './upload-glb.html',
          class: 'vc-chip vc-chip--glb',
          style: { textDecoration: 'none', color: '#ffd166', borderColor: 'rgba(255,209,102,0.55)' },
          text: '📦 ENVIAR .GLB 3D'
        }),
        el('span', { class: 'vc-chip', text: `👤 ${activeChar.name}` }),
        el('span', { class: 'vc-chip vc-chip--cash', text: `💵 $${profile.money.toLocaleString('pt-BR')}` }),
        el('span', { class: 'vc-chip', text: `★ ${completedCount}/${MISSIONS.length} Missões` })
      )
    );

    const content = el('main', { class: 'vc-menu__content' });

    if (subview === 'home') {
      const heroCards = el('div', { class: 'vc-home-layout' },
        el('button', {
          type: 'button',
          class: 'vc-hero-play',
          onclick: () => {
            uiClick();
            onPlay({ missionId: null });
          }
        },
          el('span', { class: 'vc-hero-play__badge', text: 'MUNDO ABERTO 3D · 60 FPS' }),
          el('strong', { class: 'vc-hero-play__title', text: 'ENTRAR EM VICE LEONIDA' }),
          el('span', {
            class: 'vc-hero-play__desc',
            text: 'Explore Ocean Drive, Downtown, Canal de Biscayne e Píer de Vice Beach com carros, motos, rádio FM e perseguições VCPD.'
          }),
          el('span', { class: 'vc-hero-play__cta', text: '▶ JOGAR AGORA' })
        ),
        el('div', { class: 'vc-home-tiles' },
          el('button', {
            type: 'button',
            class: 'vc-tile',
            onclick: () => { uiClick(); subview = 'missions'; render(); }
          },
            el('strong', { text: 'CAMPANHA & GOLPES' }),
            el('span', { text: `${MISSIONS.length} missões de história em Vice Beach` })
          ),
          el('button', {
            type: 'button',
            class: 'vc-tile',
            onclick: () => { uiClick(); subview = 'characters'; render(); }
          },
            el('strong', { text: 'LUCIA & JASON' }),
            el('span', { text: `Ativo: ${activeChar.name} · Trocar dupla` })
          ),
          el('button', {
            type: 'button',
            class: 'vc-tile',
            onclick: () => { uiClick(); subview = 'garage'; render(); }
          },
            el('strong', { text: 'GARAGEM VICE MOTORS' }),
            el('span', { text: `${VEHICLE_MODELS.length} carros, motos e viaturas` })
          ),
          el('button', {
            type: 'button',
            class: 'vc-tile',
            onclick: () => { uiClick(); subview = 'settings'; render(); }
          },
            el('strong', { text: 'GRÁFICOS & ÁUDIO' }),
            el('span', { text: `Qualidade: ${QUALITY_PRESETS[profile.settings.quality]?.label || 'Alta'}` })
          )
        )
      );
      content.appendChild(heroCards);
    } else if (subview === 'characters') {
      content.append(
        subHeader('ESCOLHA SEU PROTAGONISTA'),
        el('div', { class: 'vc-sub-grid vc-sub-grid--two' },
          ...CHARACTERS.map(ch => {
            const selected = ch.id === profile.characterId;
            return el('div', { class: `vc-sub-card ${selected ? 'is-selected' : ''}` },
              el('div', {
                class: 'vc-char-swatch',
                style: { background: `linear-gradient(135deg, ${ch.outfitTop}, ${ch.outfitBottom})` }
              }, el('span', { text: ch.name[0] })),
              el('h3', { text: ch.name }),
              el('small', { class: 'vc-sub-card__role', text: ch.role }),
              el('p', { text: ch.bio }),
              el('button', {
                type: 'button',
                class: 'vc-action-btn',
                text: selected ? 'SELECIONADO ✓' : 'ESCOLHER PROTAGONISTA',
                onclick: () => {
                  profile.characterId = ch.id;
                  saveProfile(profile);
                  uiClick();
                  toast?.(`${ch.name} pronta para entrar em Leonida!`);
                  render();
                }
              })
            );
          })
        )
      );
    } else if (subview === 'missions') {
      content.append(
        subHeader('MISSÕES DE HISTÓRIA — LEONIDA'),
        el('div', { class: 'vc-sub-grid' },
          ...MISSIONS.map(m => {
            const done = profile.completedMissions.includes(m.id);
            return el('div', { class: `vc-sub-card ${done ? 'is-selected' : ''}` },
              el('small', { class: 'vc-sub-card__role', text: done ? 'CONCLUÍDA ✓' : `CAPÍTULO ${m.number} · ${m.giver}` }),
              el('h3', { text: m.title }),
              el('p', { text: m.summary }),
              el('div', { class: 'vc-sub-card__row' },
                el('strong', { text: `+$${m.reward.toLocaleString('pt-BR')}` }),
                el('button', {
                  type: 'button',
                  class: 'vc-action-btn',
                  text: 'INICIAR MISSÃO',
                  onclick: () => {
                    uiClick();
                    onPlay({ missionId: m.id });
                  }
                })
              )
            );
          })
        )
      );
    } else if (subview === 'garage') {
      content.append(
        subHeader('CATÁLOGO VICE MOTORS'),
        el('div', { class: 'vc-sub-grid' },
          ...VEHICLE_MODELS.map(v => el('div', { class: 'vc-sub-card' },
            el('small', { class: 'vc-sub-card__role', text: `${v.brand.toUpperCase()} · ${v.category.toUpperCase()}` }),
            el('h3', { text: v.name }),
            el('p', {
              text: `Vel. Máxima: ${Math.round(v.maxSpeed * 3.6)} km/h · Blindagem: ${v.maxHp} HP`
            }),
            el('div', { class: 'vc-color-dots' },
              ...v.colors.map(c => el('span', { class: 'vc-dot', style: { background: c } }))
            )
          ))
        )
      );
    } else if (subview === 'settings') {
      content.append(
        subHeader('AJUSTES MOBILE & GRÁFICOS'),
        el('div', { class: 'vc-settings-panel' },
          el('div', { class: 'vc-setting-row' },
            el('span', { text: 'Qualidade Gráfica 3D' }),
            el('div', { class: 'vc-btn-group' },
              ...Object.values(QUALITY_PRESETS).map(q => el('button', {
                type: 'button',
                class: `vc-action-btn ${profile.settings.quality === q.id ? 'is-active' : ''}`,
                text: q.label,
                onclick: () => {
                  profile.settings.quality = q.id;
                  saveProfile(profile);
                  uiClick();
                  render();
                }
              }))
            )
          ),
          el('div', { class: 'vc-setting-row' },
            el('span', { text: 'Clima / Iluminação de Leonida' }),
            el('div', { class: 'vc-btn-group' },
              ...[
                ['dynamic', 'Ciclo Dinâmico'],
                ['sunset', 'Pôr do Sol Vice'],
                ['night', 'Noite Neon'],
                ['day', 'Sol Tropical']
              ].map(([id, label]) => el('button', {
                type: 'button',
                class: `vc-action-btn ${profile.settings.timeMode === id ? 'is-active' : ''}`,
                text: label,
                onclick: () => {
                  profile.settings.timeMode = id;
                  saveProfile(profile);
                  uiClick();
                  render();
                }
              }))
            )
          ),
          el('div', { class: 'vc-setting-row' },
            el('span', { text: 'Áudio e Rádio FM Sintetizada' }),
            el('button', {
              type: 'button',
              class: 'vc-action-btn',
              text: profile.settings.sound ? 'SOM LIGADO 🔊' : 'SOM DESLIGADO 🔇',
              onclick: () => {
                profile.settings.sound = !profile.settings.sound;
                saveProfile(profile);
                render();
              }
            })
          )
        )
      );
    }

    const footer = el('footer', { class: 'vc-menu__footer' },
      el('span', { text: 'Toque: Analógico + Pedais + Arraste de Câmera · PC: WASD, F (Carro), Espaço (Drift/Pulo), J (Tiro), R (Rádio), M (Mapa)' })
    );

    root.append(bg, topBar, content, footer);
  }

  function subHeader(title) {
    return el('div', { class: 'vc-subheader' },
      el('button', {
        type: 'button',
        class: 'vc-back-btn',
        text: '← VOLTAR',
        onclick: () => {
          uiClick();
          subview = 'home';
          render();
        }
      }),
      el('h2', { text: title })
    );
  }

  render();

  return {
    node: root,
    onBack: () => {
      if (subview !== 'home') {
        subview = 'home';
        render();
        return true;
      }
      return false;
    }
  };
}
