// Menu Principal Neon de GTA VI Mobile (Vice Leonida) — com Showroom 3D interativo dos modelos .GLB!

import { CHARACTERS, MISSIONS } from '../data/missions.js';
import { VEHICLE_MODELS } from '../data/vehicles.js';
import { THREE, QUALITY_PRESETS, createLeonidaEnvironmentMap } from '../world/engine.js';
import { createCharacterMesh, createVehicleMesh } from '../world/entities.js';
import { preloadAllViceModels, loadCitizenTemplates } from '../world/glb-loader.js';
import { saveProfile } from '../state.js';
import { uiClick } from '../audio.js';
import { el } from '../ui/dom.js';

function mountTurntableStage(canvasHost, buildSubject) {
  if (typeof window === 'undefined' || !canvasHost) return () => {};

  let renderer = null;
  let envRT = null;
  let rafId = 0;
  let disposed = false;

  try {
    const canvas = el('canvas', { class: 'vc-turntable__canvas' });
    canvasHost.appendChild(canvas);

    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.22;

    const scene = new THREE.Scene();
    envRT = createLeonidaEnvironmentMap(renderer);
    if (envRT) scene.environment = envRT.texture;

    const hemi = new THREE.HemisphereLight('#ffe3f1', '#222b45', 1.25);
    const keyLight = new THREE.DirectionalLight('#fff2d6', 1.75);
    keyLight.position.set(5, 8, 6);
    const rimPink = new THREE.PointLight('#ff2a85', 2.4, 18);
    rimPink.position.set(-5, 3, -4);
    const rimCyan = new THREE.PointLight('#00f5d4', 2.1, 18);
    rimCyan.position.set(5, 2.5, -4);
    scene.add(hemi, keyLight, rimPink, rimCyan);

    // Piso circular neon giratório de showroom
    const podium = new THREE.Group();
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(3.4, 3.6, 0.14, 48),
      new THREE.MeshStandardMaterial({ color: '#141933', metalness: 0.55, roughness: 0.28 })
    );
    disc.position.y = -0.07;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(3.22, 3.38, 48),
      new THREE.MeshBasicMaterial({ color: '#00f5d4', side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.01;
    podium.add(disc, ring);
    scene.add(podium);

    const camera = new THREE.PerspectiveCamera(42, 16 / 10, 0.2, 80);
    const subjectGroup = new THREE.Group();
    podium.add(subjectGroup);

    const state = {
      yaw: 0.55,
      autoSpin: true,
      camDist: 6.8,
      camHeight: 2.3,
      lookY: 0.9,
      tickSubject: null
    };

    // Permite girar o modelo 3D com o dedo ou mouse
    let dragging = false;
    let lastX = 0;
    canvas.addEventListener('pointerdown', e => {
      dragging = true;
      state.autoSpin = false;
      lastX = e.clientX;
      canvas.setPointerCapture?.(e.pointerId);
    });
    canvas.addEventListener('pointermove', e => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      state.yaw += dx * 0.014;
    });
    const endDrag = () => { dragging = false; };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);

    buildSubject({ subjectGroup, podium, camera, state });

    let lastT = performance.now();
    function loop(now) {
      if (disposed) return;
      rafId = requestAnimationFrame(loop);
      const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
      lastT = now;

      const w = Math.max(200, canvasHost.clientWidth || 420);
      const h = Math.max(180, canvasHost.clientHeight || 260);
      if (canvas.width !== Math.floor(w * renderer.getPixelRatio()) || canvas.height !== Math.floor(h * renderer.getPixelRatio())) {
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      }

      if (state.autoSpin) state.yaw += dt * 0.58;
      podium.rotation.y = state.yaw;
      state.tickSubject?.(dt, now / 1000);

      camera.position.set(0, state.camHeight, state.camDist);
      camera.lookAt(0, state.lookY, 0);
      renderer.render(scene, camera);
    }
    rafId = requestAnimationFrame(loop);
  } catch {
    // Em ambientes headless sem WebGL ativo, mantém a UI funcional sem quebrar
  }

  return () => {
    disposed = true;
    if (rafId) cancelAnimationFrame(rafId);
    envRT?.dispose?.();
    renderer?.dispose?.();
  };
}

export function createMenuScreen({ profile, onPlay, toast }) {
  let subview = 'home'; // 'home' | 'characters' | 'missions' | 'garage' | 'settings'
  let selectedGarageIdx = 0;
  let selectedGarageColor = VEHICLE_MODELS[0].colors[0];
  let activeStageCleanup = null;

  preloadAllViceModels();

  const root = el('div', { class: 'vc-menu' });

  function cleanupStage() {
    if (activeStageCleanup) {
      activeStageCleanup();
      activeStageCleanup = null;
    }
  }

  function render() {
    cleanupStage();
    root.innerHTML = '';

    const bg = el('div', { class: 'vc-menu__bg' },
      el('div', { class: 'vc-menu__sun' }),
      el('div', { class: 'vc-menu__grid-floor' })
    );

    const activeChar = CHARACTERS.find(c => c.id === profile.characterId) || CHARACTERS[0];
    const completedCount = profile.completedMissions.length;

    const topBar = el('header', { class: 'vc-menu__header' },
      el('div', { class: 'vc-brand' },
        el('span', { class: 'vc-brand__kicker', text: 'BEM-VINDO AO ESTADO DE LEONIDA · 8 MODELOS .GLB ATIVOS' }),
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
          el('span', { class: 'vc-hero-play__badge', text: 'MUNDO ABERTO 3D · 8 MODELOS .GLB NO JOGO' }),
          el('strong', { class: 'vc-hero-play__title', text: 'ENTRAR EM VICE LEONIDA' }),
          el('span', {
            class: 'vc-hero-play__desc',
            text: 'Corvette Stingray, Fiesta Turbo, Pontiac GTO V8, Cruze VCPD, Moto 004, Motorhome Commander e cidadãos 3D já alinhados na Ocean Drive!'
          }),
          el('span', { class: 'vc-hero-play__cta', text: '▶ JOGAR AGORA' })
        ),
        el('div', { class: 'vc-home-tiles' },
          el('button', {
            type: 'button',
            class: 'vc-tile',
            onclick: () => { uiClick(); subview = 'garage'; render(); }
          },
            el('strong', { text: '🚗 GARAGEM 3D (.GLB)' }),
            el('span', { text: `Inspecione em 360° e saia dirigindo qualquer um dos ${VEHICLE_MODELS.length} veículos` })
          ),
          el('button', {
            type: 'button',
            class: 'vc-tile',
            onclick: () => { uiClick(); subview = 'characters'; render(); }
          },
            el('strong', { text: '👤 PROTAGONISTA: RAFAEL' }),
            el('span', { text: 'Protagonista único articulado + armas 3D realistas (Pistola & Fuzil)' })
          ),
          el('button', {
            type: 'button',
            class: 'vc-tile',
            onclick: () => { uiClick(); subview = 'missions'; render(); }
          },
            el('strong', { text: '★ CAMPANHA & GOLPES' }),
            el('span', { text: `${MISSIONS.length} missões de história em Vice Beach` })
          ),
          el('button', {
            type: 'button',
            class: 'vc-tile',
            onclick: () => { uiClick(); subview = 'settings'; render(); }
          },
            el('strong', { text: '⚙ GRÁFICOS & ÁUDIO' }),
            el('span', { text: `Qualidade: ${QUALITY_PRESETS[profile.settings.quality]?.label || 'Alta'}` })
          )
        )
      );
      content.appendChild(heroCards);
    } else if (subview === 'characters') {
      const stageBox = el('div', { class: 'vc-turntable' },
        el('div', { class: 'vc-turntable__hint', text: 'Arraste para girar 360° · standing_man.glb + citizen_npc_pack.glb' })
      );

      content.append(
        subHeader('PERSONAGENS 3D (.GLB) — PROTAGONISTA & CIDADÃOS'),
        el('div', { class: 'vc-garage-showcase' },
          stageBox,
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
                el('div', { class: 'vc-sub-card__row', style: { gap: '8px', flexWrap: 'wrap' } },
                  el('button', {
                    type: 'button',
                    class: 'vc-action-btn',
                    text: selected ? 'SELECIONADO ✓' : 'ESCOLHER',
                    onclick: () => {
                      profile.characterId = ch.id;
                      saveProfile(profile);
                      uiClick();
                      toast?.(`${ch.name} pronta para entrar em Leonida!`);
                      render();
                    }
                  }),
                  el('button', {
                    type: 'button',
                    class: 'vc-action-btn is-active',
                    text: '▶ JOGAR COM ' + ch.name.split(' ')[0].toUpperCase(),
                    onclick: () => {
                      profile.characterId = ch.id;
                      saveProfile(profile);
                      uiClick();
                      onPlay({ missionId: null });
                    }
                  })
                )
              );
            })
          )
        )
      );

      requestAnimationFrame(() => {
        const ch = CHARACTERS.find(c => c.id === profile.characterId) || CHARACTERS[0];
        activeStageCleanup = mountTurntableStage(stageBox, ({ subjectGroup, state }) => {
          state.camDist = 4.6;
          state.camHeight = 1.65;
          state.lookY = 0.95;

          const protag = createCharacterMesh({
            characterId: ch.id,
            topColor: ch.outfitTop,
            bottomColor: ch.outfitBottom,
            skinColor: ch.skin,
            hairColor: ch.hair,
            isProtagonist: true
          });
          protag.root.position.set(0, 0, 0.35);
          subjectGroup.add(protag.root);

          // Exibe também 2 cidadãos do pacote citizen_npc_pack ao fundo no pódio!
          loadCitizenTemplates().then(templates => {
            if (!templates || templates.length < 2) return;
            const c1 = templates[0].clone(true);
            c1.position.set(-1.35, 0, -0.55);
            c1.rotation.y = 0.35;
            const c2 = templates[Math.min(5, templates.length - 1)].clone(true);
            c2.position.set(1.35, 0, -0.55);
            c2.rotation.y = -0.35;
            subjectGroup.add(c1, c2);
          });

          state.tickSubject = dt => {
            protag.animate(dt, 0, false, false);
          };
        });
      });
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
      const activeSpec = VEHICLE_MODELS[selectedGarageIdx] || VEHICLE_MODELS[0];
      const glbFilename = (activeSpec.glbUrl || '').split('/').pop();

      const stageBox = el('div', { class: 'vc-turntable' },
        el('div', { class: 'vc-turntable__hint', text: `Arraste para girar 360° · ${glbFilename}` })
      );

      let previewVehicleMesh = null;

      const detailPanel = el('div', { class: 'vc-garage-detail' },
        el('div', { class: 'vc-garage-selector' },
          ...VEHICLE_MODELS.map((v, idx) => el('button', {
            type: 'button',
            class: `vc-garage-pill ${idx === selectedGarageIdx ? 'is-active' : ''}`,
            text: v.name,
            onclick: () => {
              selectedGarageIdx = idx;
              selectedGarageColor = v.colors[0];
              uiClick();
              render();
            }
          }))
        ),
        el('div', { class: 'vc-sub-card is-selected' },
          el('small', { class: 'vc-sub-card__role', text: `${activeSpec.brand.toUpperCase()} · ARQUIVO 3D: ${glbFilename}` }),
          el('h3', { text: activeSpec.name }),
          el('p', {
            text: `Velocidade Máxima: ${Math.round(activeSpec.maxSpeed * 3.6)} km/h · Blindagem: ${activeSpec.maxHp} HP · Comprimento: ${activeSpec.length}m`
          }),
          el('div', { class: 'vc-color-dots' },
            ...activeSpec.colors.map(c => el('button', {
              type: 'button',
              class: 'vc-dot',
              title: `Pintura ${c}`,
              style: {
                background: c,
                outline: selectedGarageColor === c ? '2px solid #fff' : 'none',
                border: 'none'
              },
              onclick: () => {
                selectedGarageColor = c;
                previewVehicleMesh?.setBodyColor(c);
                uiClick();
              }
            }))
          ),
          el('div', { class: 'vc-sub-card__row', style: { marginTop: '10px', gap: '10px', flexWrap: 'wrap' } },
            el('button', {
              type: 'button',
              class: 'vc-hero-play__cta',
              style: { marginTop: '0', border: 'none' },
              text: '▶ DIRIGIR ESTE MODELO AGORA',
              onclick: () => {
                uiClick();
                onPlay({
                  missionId: null,
                  vehicleId: activeSpec.id,
                  vehicleColor: selectedGarageColor
                });
              }
            })
          )
        )
      );

      content.append(
        subHeader('GARAGEM VICE MOTORS — SHOWROOM 3D (.GLB)'),
        el('div', { class: 'vc-garage-showcase' }, stageBox, detailPanel)
      );

      requestAnimationFrame(() => {
        activeStageCleanup = mountTurntableStage(stageBox, ({ subjectGroup, disc, state }) => {
          const isHuge = activeSpec.length > 6.5;
          state.camDist = isHuge ? 10.5 : (activeSpec.isBike ? 4.4 : 6.6);
          state.camHeight = isHuge ? 3.4 : 2.1;
          state.lookY = isHuge ? 1.35 : 0.75;

          previewVehicleMesh = createVehicleMesh(activeSpec.id, selectedGarageColor);
          subjectGroup.add(previewVehicleMesh.root);

          let previewRider = null;
          if (activeSpec.isBike) {
            const ch = CHARACTERS.find(c => c.id === profile.characterId) || CHARACTERS[0];
            previewRider = createCharacterMesh({
              characterId: ch.id,
              topColor: ch.outfitTop,
              bottomColor: ch.outfitBottom,
              skinColor: ch.skin,
              hairColor: ch.hair,
              isProtagonist: true
            });
            previewRider.root.position.set(0, 0.04, -0.1);
            previewVehicleMesh.root.add(previewRider.root);
          }

          state.tickSubject = (dt, elapsed) => {
            previewVehicleMesh.updateVisuals(dt, 6, elapsed, Boolean(activeSpec.isPolice), 1);
            previewRider?.animate(dt, 14, false, false, { mode: 'bike', steer: 0 });
          };
        });
      });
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
            el('span', { text: 'Céu & Ciclo Dia / Noite de Leonida' }),
            el('div', { class: 'vc-btn-group' },
              ...[
                ['sunset', '🌅 Fim de Tarde Rosa (Padrão Vice)'],
                ['dynamic', 'Ciclo 10 min (Dia ↔ Noite)'],
                ['day', '☀️ Dia Azul + Sol & Nuvens'],
                ['night', '🌙 Noite Preta + Postes Acesos']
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
      el('span', { text: 'Toque: Analógico + Pedais + Botão CARROS 3D · PC: WASD, F (Carro), G (Garagem 3D), Espaço (Drift/Pulo), J (Tiro), R (Rádio), M (Mapa)' })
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
    dispose: cleanupStage,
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
