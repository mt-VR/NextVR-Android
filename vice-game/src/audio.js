// Sintetizador WebAudio offline de Vice Leonida:
// - Motor de carro/moto dinâmico conforme RPM/velocidade
// - Sirene policial VCPD quando há perseguição ativa
// - Rádio FM com 4 estações procedurais em tempo real (Synthwave, Latin, Miami Bass, Sunset)
// - Tiros, buzina, derrapagem, reparo na oficina e fanfarra de missão concluída

import { RADIO_STATIONS } from './data/vehicles.js';

let ctx = null;
let unlocked = false;
let soundEnabled = true;
let sfxVol = 0.75;
let radioVol = 0.55;

let engineOsc = null;
let engineGain = null;
let sirenOsc = null;
let sirenGain = null;
let sirenPhase = 0;

let radioTimer = null;
let activeStationId = 'off';
let radioStep = 0;

function audio() {
  if (!soundEnabled || typeof window === 'undefined') return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

export function configureAudio({ sound = true, radioVolume = 0.55, sfxVolume = 0.75 } = {}) {
  soundEnabled = Boolean(sound);
  radioVol = Math.max(0, Math.min(1, Number(radioVolume) || 0));
  sfxVol = Math.max(0, Math.min(1, Number(sfxVolume) || 0));
  if (!soundEnabled) {
    stopVehicleLoop();
    setRadioStation('off');
  }
}

export function unlockViceAudio() {
  if (unlocked) return;
  const ac = audio();
  if (!ac) return;
  unlocked = true;
  const g = ac.createGain();
  g.gain.value = 0.0001;
  g.connect(ac.destination);
  const o = ac.createOscillator();
  o.frequency.value = 220;
  o.connect(g);
  o.start();
  o.stop(ac.currentTime + 0.02);
}

export function uiClick() {
  const ac = audio();
  if (!ac) return;
  const now = ac.currentTime;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = 'triangle';
  o.frequency.setValueAtTime(760, now);
  o.frequency.exponentialRampToValueAtTime(1120, now + 0.045);
  g.gain.setValueAtTime(0.14 * sfxVol, now);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
  o.connect(g);
  g.connect(ac.destination);
  o.start(now);
  o.stop(now + 0.065);
}

export function playHorn(isPolice = false) {
  const ac = audio();
  if (!ac) return;
  const now = ac.currentTime;
  const freqs = isPolice ? [640, 880] : [392, 493.88];
  for (const f of freqs) {
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(f, now);
    if (isPolice) o.frequency.linearRampToValueAtTime(f * 1.25, now + 0.28);
    g.gain.setValueAtTime(0.12 * sfxVol, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
    o.connect(g);
    g.connect(ac.destination);
    o.start(now);
    o.stop(now + 0.36);
  }
}

export function playGunshot(weaponId = 'pistol') {
  const ac = audio();
  if (!ac) return;
  const now = ac.currentTime;
  const duration = weaponId === 'shotgun' ? 0.24 : weaponId === 'fist' ? 0.09 : 0.14;

  // Ruído de impacto/estampido
  const length = Math.max(256, Math.floor(ac.sampleRate * duration));
  const buf = ac.createBuffer(1, length, ac.sampleRate);
  const ch = buf.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 2.2);
  }
  const src = ac.createBufferSource();
  src.buffer = buf;

  const filter = ac.createBiquadFilter();
  filter.type = weaponId === 'fist' ? 'lowpass' : 'bandpass';
  filter.frequency.value = weaponId === 'shotgun' ? 520 : weaponId === 'smg' ? 1350 : weaponId === 'fist' ? 280 : 980;
  filter.Q.value = 0.9;

  const g = ac.createGain();
  const peak = (weaponId === 'fist' ? 0.22 : 0.35) * sfxVol;
  g.gain.setValueAtTime(Math.max(0.001, peak), now);
  g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  src.connect(filter);
  filter.connect(g);
  g.connect(ac.destination);
  src.start(now);
  src.stop(now + duration + 0.01);
}

export function playMissionFanfare() {
  const ac = audio();
  if (!ac) return;
  const notes = [392.0, 493.88, 587.33, 783.99];
  notes.forEach((freq, idx) => {
    const now = ac.currentTime + idx * 0.11;
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.18 * sfxVol, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
    o.connect(g);
    g.connect(ac.destination);
    o.start(now);
    o.stop(now + 0.45);
  });
}

export function playSpraySound() {
  const ac = audio();
  if (!ac) return;
  const now = ac.currentTime;
  const len = Math.floor(ac.sampleRate * 0.45);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * 0.5;
  const src = ac.createBufferSource();
  src.buffer = buf;
  const hp = ac.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 2200;
  const g = ac.createGain();
  g.gain.setValueAtTime(0.18 * sfxVol, now);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
  src.connect(hp);
  hp.connect(g);
  g.connect(ac.destination);
  src.start(now);
  src.stop(now + 0.46);
}

export function updateVehicleLoop({ inVehicle = false, speed = 0, maxSpeed = 40, isBike = false, wanted = 0, dt = 0.016 } = {}) {
  const ac = audio();
  if (!ac || !unlocked) return;

  if (inVehicle && soundEnabled) {
    if (!engineOsc) {
      engineOsc = ac.createOscillator();
      engineGain = ac.createGain();
      const lp = ac.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 340;
      engineOsc.type = isBike ? 'sawtooth' : 'triangle';
      engineOsc.frequency.value = 55;
      engineGain.gain.value = 0.001;
      engineOsc.connect(lp);
      lp.connect(engineGain);
      engineGain.connect(ac.destination);
      engineOsc.start();
    }
    const ratio = Math.min(1.15, Math.abs(speed) / Math.max(12, maxSpeed));
    const gearMod = (ratio * 3.2) % 1;
    const baseFreq = isBike ? 78 : 48;
    const targetFreq = baseFreq + gearMod * (isBike ? 95 : 62) + ratio * 46;
    engineOsc.frequency.setTargetAtTime(targetFreq, ac.currentTime, 0.05);
    engineGain.gain.setTargetAtTime((0.045 + ratio * 0.06) * sfxVol, ac.currentTime, 0.08);
  } else if (engineGain) {
    engineGain.gain.setTargetAtTime(0.0001, ac.currentTime, 0.06);
  }

  if (wanted > 0 && soundEnabled) {
    if (!sirenOsc) {
      sirenOsc = ac.createOscillator();
      sirenGain = ac.createGain();
      sirenOsc.type = 'sine';
      sirenOsc.frequency.value = 680;
      sirenGain.gain.value = 0.0001;
      sirenOsc.connect(sirenGain);
      sirenGain.connect(ac.destination);
      sirenOsc.start();
    }
    sirenPhase += dt * (2.2 + wanted * 0.45);
    const f = 720 + Math.sin(sirenPhase * Math.PI) * 210;
    sirenOsc.frequency.setTargetAtTime(f, ac.currentTime, 0.04);
    const vol = Math.min(0.075, (0.024 + wanted * 0.01) * sfxVol);
    sirenGain.gain.setTargetAtTime(vol, ac.currentTime, 0.08);
  } else if (sirenGain) {
    sirenGain.gain.setTargetAtTime(0.0001, ac.currentTime, 0.08);
  }
}

export function stopVehicleLoop() {
  if (engineOsc) {
    try { engineOsc.stop(); } catch {}
    engineOsc = null;
    engineGain = null;
  }
  if (sirenOsc) {
    try { sirenOsc.stop(); } catch {}
    sirenOsc = null;
    sirenGain = null;
  }
}

function playRadioBeat(station) {
  const ac = audio();
  if (!ac || !unlocked || !soundEnabled || radioVol <= 0.01) return;
  const now = ac.currentTime;
  const idx = radioStep % 8;
  radioStep += 1;

  const bassDeg = station.bassPattern[idx];
  if (bassDeg !== undefined && bassDeg >= 0 && station.scale[bassDeg]) {
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(station.scale[bassDeg] * 0.5, now);
    g.gain.setValueAtTime(0.085 * radioVol, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    o.connect(g);
    g.connect(ac.destination);
    o.start(now);
    o.stop(now + 0.24);
  }

  const leadDeg = station.leadPattern[idx];
  if (leadDeg !== undefined && leadDeg >= 0 && station.scale[leadDeg]) {
    const o = ac.createOscillator();
    const g = ac.createGain();
    const flt = ac.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.value = 1750;
    o.type = station.wave || 'sawtooth';
    o.frequency.setValueAtTime(station.scale[leadDeg], now);
    g.gain.setValueAtTime(0.055 * radioVol, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
    o.connect(flt);
    flt.connect(g);
    g.connect(ac.destination);
    o.start(now);
    o.stop(now + 0.28);
  }
}

export function setRadioStation(stationId) {
  activeStationId = stationId || 'off';
  if (radioTimer) {
    clearInterval(radioTimer);
    radioTimer = null;
  }
  const station = RADIO_STATIONS.find(s => s.id === activeStationId);
  if (!station || station.id === 'off' || !station.bpm) return station || RADIO_STATIONS[0];

  const stepMs = Math.round((60 / station.bpm / 2) * 1000);
  radioStep = 0;
  radioTimer = setInterval(() => playRadioBeat(station), stepMs);
  return station;
}

export function getActiveRadioStation() {
  return RADIO_STATIONS.find(s => s.id === activeStationId) || RADIO_STATIONS[0];
}
