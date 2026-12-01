// Bootstrap principal do Vice VI Mobile (GTA VI Mobile — Estado de Leonida).

import { loadProfile } from './state.js';
import { unlockViceAudio } from './audio.js';
import { createMenuScreen } from './screens/menu.js';
import { mountViceWorld } from './world/game.js';
import { clear, el } from './ui/dom.js';

document.addEventListener('contextmenu', e => {
  if (e.target?.closest?.('button, .vc-app')) e.preventDefault();
});

for (const ev of ['pointerdown', 'keydown', 'touchstart']) {
  window.addEventListener(ev, unlockViceAudio, { once: true, passive: true });
}

const host = document.getElementById('vice-screen');
const toastHost = document.getElementById('vice-toasts');

export const profile = loadProfile();

let activeWorld = null;
let activeMenu = null;

export function toast(message) {
  if (!toastHost) return;
  const item = el('div', { class: 'vc-toast', text: message });
  toastHost.appendChild(item);
  setTimeout(() => {
    item.classList.add('is-leaving');
    setTimeout(() => item.remove(), 320);
  }, 3100);
}

export function go(screenName, params = {}) {
  if (activeWorld) {
    activeWorld.dispose();
    activeWorld = null;
  }
  if (activeMenu) {
    activeMenu.dispose?.();
    activeMenu = null;
  }
  clear(host);
  document.body.dataset.screen = screenName;

  if (screenName === 'world') {
    activeWorld = mountViceWorld({
      host,
      profile,
      initialMissionId: params.missionId || null,
      initialVehicleId: params.vehicleId || null,
      initialVehicleColor: params.vehicleColor || null,
      toast,
      onExitToMenu: () => go('menu')
    });
    return activeWorld;
  }

  activeMenu = createMenuScreen({
    profile,
    toast,
    onPlay: ({ missionId = null, vehicleId = null, vehicleColor = null } = {}) =>
      go('world', { missionId, vehicleId, vehicleColor })
  });
  host.appendChild(activeMenu.node);
  return activeMenu;
}

window.addEventListener('keydown', e => {
  if (e.key === 'Escape' && document.body.dataset.screen === 'menu' && activeMenu) {
    activeMenu.onBack?.();
  }
});

if (typeof window !== 'undefined') {
  window.__viceBooted = true;
  window.__viceNav = { go, toast, profile };
}

go('menu');
