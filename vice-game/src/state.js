// Perfil persistente do jogador em Vice Leonida (localStorage `vice6.profile.v1`).

import { WEAPONS } from './data/missions.js';

export const STORAGE_KEY = 'vice6.profile.v1';

export function defaultProfile() {
  return {
    version: 1,
    characterId: 'lucia',
    money: 3500,
    completedMissions: [],
    ownedWeapons: ['fist', 'pistol', 'smg'],
    ammo: {
      pistol: WEAPONS.find(w => w.id === 'pistol').defaultAmmo,
      smg: WEAPONS.find(w => w.id === 'smg').defaultAmmo,
      shotgun: 24,
      rifle: 120
    },
    ownedVehicles: ['banshee-cabrio'],
    radioStation: 'flash-neon',
    settings: {
      quality: 'high',       // 'low' | 'medium' | 'high'
      sound: true,
      radioVolume: 0.55,
      sfxVolume: 0.75,
      timeMode: 'dynamic',   // 'dynamic' | 'sunset' | 'night' | 'day'
      touchSensitivity: 1.0
    },
    stats: {
      distanceDrivenMeters: 0,
      missionsPassed: 0,
      maxWantedSurvived: 0,
      carsStolen: 0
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
      ammo: { ...base.ammo, ...(parsed.ammo || {}) },
      settings: { ...base.settings, ...(parsed.settings || {}) },
      stats: { ...base.stats, ...(parsed.stats || {}) },
      completedMissions: Array.isArray(parsed.completedMissions) ? [...parsed.completedMissions] : base.completedMissions,
      ownedWeapons: Array.isArray(parsed.ownedWeapons) ? [...new Set(['fist', ...parsed.ownedWeapons])] : base.ownedWeapons,
      ownedVehicles: Array.isArray(parsed.ownedVehicles) ? [...parsed.ownedVehicles] : base.ownedVehicles
    };
  } catch {
    return base;
  }
}

export function saveProfile(profile, storage = globalThis.localStorage) {
  if (!storage || typeof storage.setItem !== 'function') return false;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(profile));
    return true;
  } catch {
    return false;
  }
}
