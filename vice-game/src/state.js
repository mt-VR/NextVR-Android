// Perfil persistente do jogador (Rafael) em Vice Leonida (`vice6.profile.v1`).

import { WEAPONS } from './data/missions.js';

export const STORAGE_KEY = 'vice6.profile.v1';

export function defaultProfile() {
  return {
    version: 2,
    characterId: 'rafael',
    money: 3500,
    completedMissions: [],
    ownedWeapons: ['fist', 'pistol', 'smg', 'rifle'],
    ammo: {
      pistol: WEAPONS.find(w => w.id === 'pistol').defaultAmmo,
      smg: WEAPONS.find(w => w.id === 'smg').defaultAmmo,
      shotgun: 36,
      rifle: WEAPONS.find(w => w.id === 'rifle').defaultAmmo
    },
    ownedVehicles: ['banshee-cabrio'],
    radioStation: 'flash-neon',
    settings: {
      quality: 'medium',     // Equilibrado por padrão para fluidez sem travamentos!
      sound: true,
      radioVolume: 0.55,
      sfxVolume: 0.75,
      timeMode: 'sunset',    // Céu meio rosa de fim de tarde como padrão!
      touchSensitivity: 1.0
    },
    stats: {
      distanceDrivenMeters: 0,
      missionsPassed: 0,
      maxWantedSurvived: 0,
      carsStolen: 0,
      banksRobbed: 0,
      ferrisRides: 0
    }
  };
}

export function loadProfile(storage = globalThis.localStorage) {
  const base = defaultProfile();
  if (!storage || typeof storage.getItem !== 'function') return base;
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return base;
    return {
      ...base,
      ...parsed,
      characterId: 'rafael', // Protagonista único: Rafael!
      ammo: { ...base.ammo, ...(parsed.ammo || {}) },
      settings: { ...base.settings, ...(parsed.settings || {}) },
      stats: { ...base.stats, ...(parsed.stats || {}) },
      completedMissions: Array.isArray(parsed.completedMissions) ? [...parsed.completedMissions] : base.completedMissions,
      ownedWeapons: Array.isArray(parsed.ownedWeapons) ? [...new Set(['fist', 'pistol', 'rifle', ...parsed.ownedWeapons])] : base.ownedWeapons,
      ownedVehicles: Array.isArray(parsed.ownedVehicles) ? [...parsed.ownedVehicles] : base.ownedVehicles
    };
  } catch {
    return base;
  }
}

export function saveProfile(profile, storage = globalThis.localStorage) {
  if (!storage || typeof storage.setItem !== 'function') return false;
  try {
    profile.characterId = 'rafael';
    storage.setItem(STORAGE_KEY, JSON.stringify(profile));
    return true;
  } catch {
    return false;
  }
}
