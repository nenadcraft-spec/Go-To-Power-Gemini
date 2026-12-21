"use strict";

/* =========================================================
   WHR MUSIC ENGINE - "NEON STATIC" (by Claude & WHR Crew)
   Originalna WHR univerzum tema, 100% proceduralna.
   ========================================================= */

const NOTE_INDEX = {
  C: 0, "C#": 1, D: 2, "D#": 3, E: 4, F: 5,
  "F#": 6, G: 7, "G#": 8, A: 9, "A#": 10, B: 11,
};

function noteFreq(note) {
  const match = note.match(/^([A-G]#?)(\d)$/);
  if (!match) return 0;
  const [, name, octaveStr] = match;
  const octave = Number(octaveStr);
  const semitoneFromA4 = NOTE_INDEX[name] + (octave - 4) * 12 - 9;
  return 440 * Math.pow(2, semitoneFromA4 / 12);
}

class MusicEngine {
  constructor(audioFX) {
    this.audioFX = audioFX || null;
    this.ctx = (audioFX && audioFX.ctx) || null;
    this.enabled = audioFX
      ? audioFX.enabled
      : localStorage.getItem(MusicEngine.KEY) !== "false";
    this.playing = false;

    this.tempo = 132;
    this.stepSeconds = 60 / this.tempo / 4;
    this.stepsPerBar = 16;
    this.currentStep = 0;
    this.nextStepTime = 0;
    this.lookaheadMs = 25;
    this.scheduleAheadSec = 0.12;
    this.timerId = null;
    this.introTimerId = null;
    this.introSources = new Set();

    this.intensity = 1;
    this.master = null;
    this.compressor = null;
    this.duckTimerId = null;

    this.bass = [
      "A2", null, null, null, "E2", null, null, null,
      "F2", null, null, null, "G2", null, null, null,
      "A2", null, null, null, "E2", null, null, null,
      "D2", null, null, null, "G2", null, null, null,
      "A2", null, "A2", null, "E2", null, "A2", null,
      "F2", null, "F2", null, "G2", null, "E2", null,
      "A2", null, "A2", null, "E2", null, "A2", null,
      "D2", null, "F2", null, "G2", null, "G2", null,
      "D2", null, "D2", null, "A2", null, "D2", null,
      "F2", null, "G2", null, "A2", null, "A2", null,
      "D2", null, "D2", null, "A2", null, "D2", null,
      "C2", null, "E2", null, "F2", null, "G2", null,
      "A2", null, "A2", "A2", "E2", null, "E2", "E2",
      "F2", null, "F2", "F2", "G2", "G2", "A2", "A2",
      "G2", null, "F2", null, "E2", null, "D2", null,
      "C2", null, "D2", null, "E2", null, "A2", null,
    ];

    this.arp = [
      null, "C5", null, "E4", null, "C5", null, "A4",
      null, "A4", null, "F4", null, "A4", null, "C5",
      null, "E5", null, "C5", null, "A4", null, "C5",
      null, "F4", null, "A4", null, "D5", null, "B4",
      "A4", "C5", "E4", "C5", "A4", "C5", "E4", "G4",
      "F4", "A4", "C5", "A4", "G4", "B4", "D5", "E4",
      "A4", "E5", "C5", "E5", "A4", "C5", "E4", "A4",
      "D4", "F4", "A4", "F4", "G4", "D5", "B4", "G4",
      "D4", "F4", "A4", "F4", "D4", "F4", "A4", "C5",
      "F4", "A4", "C5", "A4", "A4", "C5", "E5", "D5",
      "D4", "A4", "F4", "A4", "D4", "F4", "A4", "D5",
      "C4", "E4", "G4", "E4", "F4", "A4", "C5", "D5",
      "A4", "C5", "E5", "C5", "A4", "E4", "C5", "A4",
      "F4", "A4", "D5", "C5", "G4", "B4", "D5", "E5",
      "C4", "E4", "G4", "C5", "E5", "G5", "A5", "G5",
      "E5", "C5", "A4", "G4", "E4", "C4", "E4", "A4",
    ];

    this.lead = [
      null, null, null, null, null, null, null, null,
      null, null, null, null, null, null, null, null,
      null, null, null, null, null, null, null, null,
      null, null, null, null, null, null, null, null,
      "E5", null, null, "C5", null, "A4", null, null,
      "D5", null, "C5", null, "A4", null, "G4", null,
      "E5", null, null, "G5", null, "E5", null, null,
      "D5", null, "B4", null, "D5", null, "A4", null,
      "A5", null, null, "F5", null, "D5", null, null,
      "G5", null, "F5", null, "D5", null, "C5", null,
      "A5", null, null, "C6", null, "A5", null, null,
      "G5", null, "E5", null, "G5", null, "D5", null,
      "C6", "B5", "A5", "G5", "F5", "E5", "D5", "C5",
      "B4", "A4", null, null, "E5", null, "A4", null,
      "G4", null, "A4", null, "C5", null, "D5", null,
      "E5", null, null, null, null, null, null, null,
    ];

    this.hi = [
      0, 0, 0, 0, 0, 0, 0, 0,
      0, 0, 0, 0, 0, 0, 0, 0,
      0, 0, 0, 0, 0, 0, 0, 0,
      0, 0, 0, 0, 0, 0, 0, 0,
      1, 0, 1, 0, 1, 0, 1, 1,
      1, 0, 1, 0, 1, 0, 1, 1,
      1, 0, 1, 0, 1, 0, 1, 1,
      1, 0, 1, 1, 1, 0, 1, 1,
      1, 1, 1, 0, 1, 1, 1, 0,
      1, 1, 1, 0, 1, 1, 1, 0,
      1, 1, 1, 0, 1, 1, 1, 0,
      1, 1, 1, 1, 1, 1, 1, 1,
      1, 1, 1, 1, 1, 1, 1, 1,
      1, 1, 1, 1, 1, 1, 1, 1,
      1, 1, 1, 1, 1, 1, 1, 1,
      1, 1, 1, 1, 1, 1, 1, 1,
    ];
  }

  init() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!this.ctx) {
      if (!AudioContextClass) return;
      this.ctx = (this.audioFX && this.audioFX.ctx) || new AudioContextClass();
      if (this.audioFX && !this.audioFX.ctx) {
        this.audioFX.ctx = this.ctx;
      }
    }
    if (!this.master) {
      this.master = this.ctx.createGain();
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -16;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 5;
      this.compressor.attack.value = 0.003;
      this.compressor.release.value = 0.22;
      this.master.gain.value = this.intensityVolume();
      this.master.connect(this.compressor);
      this.compressor.connect(this.ctx.destination);
    }
  }

  start({ restart = false } = {}) {
    if (this.playing || !this.enabled) return;
    this.init();
    if (!this.ctx) return;
    if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});

    this.playing = true;
    if (restart) {
      this.currentStep = 0;
    }
    this.nextStepTime = this.ctx.currentTime + 0.05;
    this.scheduler();
  }

  playIntro(onComplete) {
    if (!this.enabled) {
      if (onComplete) onComplete();
      return;
    }

    this.init();
    if (!this.ctx) {
      if (onComplete) onComplete();
      return;
    }

    if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});

    this.stopIntro();

    const ctx = this.ctx;
    const now = ctx.currentTime + 0.03;
    const introGain = ctx.createGain();
    introGain.gain.value = 0.16;
    introGain.connect(this.master || ctx.destination);

    const beepFreqs = [620, 980, 1400];
    let t = now;
    beepFreqs.forEach((freq) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "square";
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.14, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      osc.connect(g);
      g.connect(introGain);
      this.introSources.add(osc);
      osc.start(t);
      osc.stop(t + 0.18);
      t += 0.19;
    });

    const sweepStart = t + 0.05;
    const sweep = ctx.createOscillator();
    const sweepGain = ctx.createGain();
    sweep.type = "sawtooth";
    sweep.frequency.setValueAtTime(300, sweepStart);
    sweep.frequency.exponentialRampToValueAtTime(2400, sweepStart + 0.55);
    sweepGain.gain.setValueAtTime(0.0001, sweepStart);
    sweepGain.gain.exponentialRampToValueAtTime(0.1, sweepStart + 0.05);
    sweepGain.gain.exponentialRampToValueAtTime(0.0001, sweepStart + 0.6);
    sweep.connect(sweepGain);
    sweepGain.connect(introGain);
    this.introSources.add(sweep);
    sweep.start(sweepStart);
    sweep.stop(sweepStart + 0.62);

    const chordStart = sweepStart + 0.66;
    ["A3", "E4", "A4"].forEach((note) => {
      const freq = noteFreq(note);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, chordStart);
      g.gain.setValueAtTime(0.0001, chordStart);
      g.gain.exponentialRampToValueAtTime(0.1, chordStart + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, chordStart + 0.5);
      osc.connect(g);
      g.connect(introGain);
      this.introSources.add(osc);
      osc.start(chordStart);
      osc.stop(chordStart + 0.52);
    });

    const totalDurationMs = (chordStart + 0.55 - now) * 1000;
    this.introTimerId = setTimeout(() => {
      this.introTimerId = null;
      this.introSources.clear();
      if (onComplete) onComplete();
    }, Math.max(0, totalDurationMs));
  }

  stopIntro() {
    clearTimeout(this.introTimerId);
    this.introTimerId = null;

    for (const source of this.introSources) {
      try {
        source.stop();
      } catch {
        // Izvor je vec zavrsen
      }
    }
    this.introSources.clear();
  }

  stop() {
    this.playing = false;
    clearTimeout(this.timerId);
    clearTimeout(this.duckTimerId);
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    localStorage.setItem(MusicEngine.KEY, String(this.enabled));

    if (!this.enabled) {
      this.stopIntro();
      this.stop();
    }
    return this.enabled;
  }

  toggle() {
    return this.setEnabled(!this.enabled);
  }

  setIntensity(level) {
    if (level >= 10) this.intensity = 4;
    else if (level >= 6) this.intensity = 3;
    else if (level >= 3) this.intensity = 2;
    else this.intensity = 1;

    this.updateMasterVolume();
  }

  intensityVolume() {
    return {
      1: 0.16,
      2: 0.145,
      3: 0.13,
      4: 0.118,
    }[this.intensity] || 0.145;
  }

  duck(duration = 260, strength = 0.5) {
    if (!this.master || !this.ctx || !this.playing) return;
    clearTimeout(this.duckTimerId);
    const now = this.ctx.currentTime;
    const normal = this.intensityVolume();
    const reduced = Math.max(0.035, normal * strength);
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setValueAtTime(this.master.gain.value, now);
    this.master.gain.linearRampToValueAtTime(reduced, now + 0.025);
    this.master.gain.linearRampToValueAtTime(normal, now + duration / 1000);
    this.duckTimerId = setTimeout(() => this.updateMasterVolume(), duration + 30);
  }

  updateMasterVolume(immediate = false) {
    if (!this.master || !this.ctx) return;
    const now = this.ctx.currentTime;
    const volume = this.intensityVolume();

    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setValueAtTime(this.master.gain.value, now);

    if (immediate) {
      this.master.gain.setValueAtTime(volume, now);
    } else {
      this.master.gain.linearRampToValueAtTime(volume, now + 0.25);
    }
  }

  scheduler() {
    if (!this.playing) return;
    while (this.nextStepTime < this.ctx.currentTime + this.scheduleAheadSec) {
      this.scheduleStep(this.currentStep, this.nextStepTime);
      this.nextStepTime += this.stepSeconds;
      this.currentStep = (this.currentStep + 1) % this.bass.length;
    }
    this.timerId = setTimeout(() => this.scheduler(), this.lookaheadMs);
  }

  scheduleStep(step, time) {
    const barStep = step % this.stepsPerBar;

    if (barStep % 4 === 0) {
      this.kick(time, barStep === 0 ? 0.13 : 0.095);
    }

    if (this.intensity >= 2 && (barStep === 4 || barStep === 12)) {
      this.snare(time);
    }

    if (barStep === 0) {
      const padRoots = ["A3", "F3", "D3", "G3"];
      const bar = Math.floor(step / this.stepsPerBar) % padRoots.length;
      this.pad(padRoots[bar], time);
    }

    const bassNote = this.bass[step];
    if (bassNote) {
      this.pluck(bassNote, time, 0.34, "sawtooth", 0.22, 420);
    }

    if (this.intensity >= 2) {
      const arpNote = this.arp[step];
      if (arpNote) {
        this.pluck(arpNote, time, 0.16, "square", 0.09, 1800);
      }
    }

    if (this.intensity >= 3) {
      const leadNote = this.lead[step];
      if (leadNote) {
        this.pluck(leadNote, time, 0.42, "triangle", 0.13, 2600);
      }
    }

    if (this.intensity >= 4 && this.hi[step]) {
      this.hihat(time);
    }
  }

  kick(time, peak = 0.1) {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(145, time);
    osc.frequency.exponentialRampToValueAtTime(46, time + 0.11);
    gain.gain.setValueAtTime(peak, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.14);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(time);
    osc.stop(time + 0.15);
  }

  snare(time) {
    if (!this.ctx) return;
    const length = Math.floor(this.ctx.sampleRate * 0.09);
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < length; index++) {
      data[index] = (Math.random() * 2 - 1) * (1 - index / length);
    }
    const noise = this.ctx.createBufferSource();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    noise.buffer = buffer;
    filter.type = "bandpass";
    filter.frequency.value = 1650;
    filter.Q.value = 0.7;
    gain.gain.setValueAtTime(0.055, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.09);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    noise.start(time);
    noise.stop(time + 0.1);
  }

  pad(root, time) {
    if (!this.ctx) return;
    const chordMap = {
      A3: ["A3", "C4", "E4"],
      F3: ["F3", "A3", "C4"],
      D3: ["D3", "F3", "A3"],
      G3: ["G3", "B3", "D4"],
    };
    const duration = this.stepSeconds * this.stepsPerBar * 0.92;
    for (const note of chordMap[root] || [root]) {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(noteFreq(note), time);
      filter.type = "lowpass";
      filter.frequency.value = 720 + this.intensity * 130;
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(0.022, time + 0.16);
      gain.gain.linearRampToValueAtTime(0.0001, time + duration);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      osc.start(time);
      osc.stop(time + duration + 0.03);
    }
  }

  pluck(note, time, duration, type, gainPeak, filterFreq) {
    const freq = noteFreq(note);
    if (!freq || !this.ctx) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(filterFreq, time);
    filter.Q.value = 0.8;

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(gainPeak, time + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);

    osc.start(time);
    osc.stop(time + duration + 0.02);
  }

  hihat(time) {
    if (!this.ctx) return;
    const bufferSize = this.ctx.sampleRate * 0.05;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = 6500;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.05, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.05);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);

    noise.start(time);
    noise.stop(time + 0.06);
  }
}

MusicEngine.KEY = "whr-rabbit-reflex-music-enabled";

/* CONFIG & UTILS */

const CONFIG = {
  time: 60,
  lives: 3,
  maxLives: 10,
  hitsPerLevel: 10,

  rabbitPoints: 250,
  goldenPoints: 1200,
  goldenBonus: 5,
  goldenEscapePenalty: 5,
  goldenPitySpawns: 10,
  freezePoints: 500,
  freezeHitPenalty: 2,
  freezeRushDuration: 4000,
  freezeRushScale: 1.2,
  freezeTargetLifeScale: 0.7,
  freezeEscapeDuration: 3000,
  freezeEscapeScale: 0.5,
  redPenaltyPoints: 10000,
  redPenaltyTime: 10,
  redEscapeBonus: 1,
  decoyPenaltyTime: 20,
  decoyMonoDuration: 3000,

  extraLifeChance: 0.10,
  extraLifeStartLevel: 1,
  extraLifeFullPoints: 1500,

  targetLife: 1450,
  hazardLife: 1800,
  lifeRabbitLife: 5000,
  decoyLife: 3000,
  netLife: 10000,
  netPenaltyTime: 5,
  netOverlayDuration: 3000,

  goodBaseDelay: 780,
  goodMinDelay: 260,
  goodDelayStep: 28,

  hazardBaseDelay: 2400,
  hazardMinDelay: 900,
  hazardDelayStep: 55,
  hazardStartLevel: 2,

  hackerStartLevel: 4,
  hackerMinDelay: 7000,
  hackerMaxDelay: 9000,
  hackerLife: 1800,
  hackerPenaltyPoints: 2000,
  hackerVirusDuration: 2000,
  hackerCloneDelay: 1500,
  hackerMaxOnBoard: 2,

  heroStartLevel: 4,
  heroMinDelay: 12000,
  heroMaxDelay: 16000,
  heroLife: 7000,
  heroEscapePoints: 20000,
  heroEscapeTime: 5,
  antiCheatDuration: 780,

  blackHoleStartLevel: 5,
  blackHoleMinDelay: 10000,
  blackHoleMaxDelay: 15000,
  blackHoleLife: 5000,
  blackHoleChainDelay: 4800,
  blackHoleMoveStartLevel: 10,
  blackHoleBaseSpeed: 18,
  blackHoleMaxSpeed: 40,
  blackHoleGravityRate: 70,
  blackHoleBaseGravityRadius: 230,
  blackHoleGravityRadiusStep: 15,

  bestKey: "whr-rabbit-reflex-combo-mix-best-score",
  soundKey: "whr-rabbit-reflex-sound-enabled",
};

const TUTORIAL_STEPS = [
  { type: "rabbit", group: "good", action: "click", title: "OBICAN ZEC", text: "KLIKNI METU! Pogodi ga pre nego sto nestane s ekrana." },
  { type: "golden", group: "good", action: "click", title: "ZLATNI ZEC", text: "KLIKNI METU! Donosi velika pojacanja i dodatne sekunde." },
  { type: "freeze", group: "good", action: "click", title: "PLAVI ZEC", text: "KLIKNI METU! Ubrzava sistem na kratko uz bonus poene." },
  { type: "life", group: "good", action: "click", title: "EXTRA LIFE", text: "KLIKNI METU! Dodaje +1 zivot u vasem sistemu (max 10)." },
  { type: "hero", group: "hero", action: "click", title: "BELI HAKER", text: "KLIKNI METU! Aktivira Anti-Cheat talas koji cisti sve pretnje!" },
  { type: "redrabbit", group: "hazard", action: "avoid", title: "CRVENI ZEC", text: "NE DIRAJ! Izbegavaj klik i sacekaj 3 sekunde da sam nestane." },
  { type: "decoy", group: "hazard", action: "avoid", title: "BEZBOJNI ZEC", text: "NE DIRAJ! Virus zamka — pusti ga 3s bez klika." },
  { type: "net", group: "hazard", action: "avoid", title: "CYBER MREŽA", text: "NE DIRAJ! Prepreka mreže — sačekaj da sama istekne." },
  { type: "hacker", group: "hacker", action: "avoid", title: "CRNI HAKER", text: "NE DIRAJ! Opasna pretnja — izdrži 3 sekunde bez klika!" },
  { type: "blackhole", group: "blackhole", action: "observe", title: "CRNA RUPA", text: "POSMATRAJ! Ultra Boss — ne klikće se; gravitacija guta mete bez nagrade ili kazne." },
];

const $ = (id) => {
  const element = document.getElementById(id);
  if (!element) {
    throw new Error(`Missing #${id}`);
  }
  return element;
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const pad = (value) => String(Math.max(0, Math.floor(value))).padStart(8, "0");

/* AUDIO ENGINE */

class AudioFX {
  constructor() {
    this.ctx = null;
    this.enabled = localStorage.getItem(CONFIG.soundKey) !== "false";
    this.lobbyMusic = null;

    this.prepareLobbyMusic();
  }

  prepareLobbyMusic() {
    if (typeof Audio === "undefined") return;

    this.lobbyMusic = new Audio("data:audio/wav;base64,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");
    this.lobbyMusic.preload = "auto";
    this.lobbyMusic.loop = true;
    this.lobbyMusic.volume = 0.14;
    this.lobbyMusic.setAttribute("playsinline", "");
  }

  playLobby(volume = 0.14) {
    if (!this.enabled || !this.lobbyMusic) return false;

    this.lobbyMusic.volume = clamp(volume, 0, 1);
    let result;
    try {
      result = this.lobbyMusic.play();
    } catch {
      return false;
    }
    result?.catch?.(() => {});
    return true;
  }

  stopLobby() {
    if (!this.lobbyMusic) return;
    this.lobbyMusic.pause();
    try {
      this.lobbyMusic.currentTime = 0;
    } catch {}
  }

  init() {
    if (this.ctx) return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) this.ctx = new AudioContextClass();
  }

  tone(frequency = 440, duration = 0.08, type = "sine", end = frequency) {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});

    const oscillator = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const now = this.ctx.currentTime;

    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, end), now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.16, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    oscillator.connect(gain);
    gain.connect(this.ctx.destination);

    oscillator.start(now);
    oscillator.stop(now + duration + 0.02);
  }

  /* PROCEDURALNI SINTETIZATOR */
  hit() { this.tone(580, 0.08, "sine", 880); }
  gold() { [880, 1100, 1320].forEach((f, i) => setTimeout(() => this.tone(f, 0.1, "triangle", f * 1.15), i * 35)); }
  freeze() { [1000, 800, 600].forEach((f, i) => setTimeout(() => this.tone(f, 0.12, "sine", f * 0.75), i * 40)); }
  red() { [240, 160, 80].forEach((f, i) => setTimeout(() => this.tone(f, 0.15, "sawtooth", f * 0.5), i * 50)); }
  life() { [580, 720, 960, 1200].forEach((f, i) => setTimeout(() => this.tone(f, 0.12, "triangle", f * 1.1), i * 40)); }
  bad() { this.tone(210, 0.22, "sawtooth", 50); }
  level() { [440, 554, 659, 880].forEach((f, i) => setTimeout(() => this.tone(f, 0.16, "sine", f * 1.05), i * 65)); }
  click() { this.tone(500, 0.07, "sine", 720); }
  over() { [420, 320, 230, 150].forEach((f, i) => setTimeout(() => this.tone(f, 0.2, "sawtooth", f * 0.7), i * 90)); }
  
  /* POSEBAN BREACH AKORD ZA CRNOG HAKERA */
  blackHacker() {
    [130, 110, 85].forEach((f, i) => {
      setTimeout(() => this.tone(f, 0.35, "sawtooth", f * 0.4), i * 40);
    });
  }
  
  blackHole() { this.tone(85, 0.5, "sine", 25); }
  whiteHacker() { [523, 659, 783].forEach((f, i) => setTimeout(() => this.tone(f, 0.18, "triangle", f * 1.2), i * 45)); }
  start() { this.tone(360, 0.28, "triangle", 900); }

  toggle() {
    this.enabled = !this.enabled;
    localStorage.setItem(CONFIG.soundKey, String(this.enabled));
    if (this.enabled) this.click();
    else { this.stopLobby(); }
    return this.enabled;
  }
}

/* PARTICLES */

class Particles {
  constructor(canvas) {
    this.canvas = canvas;
    this.context = canvas.getContext("2d");
    this.items = [];
    this.last = 0;

    this.resize = () => {
      const rect = canvas.getBoundingClientRect();
      const density = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = rect.width * density;
      canvas.height = rect.height * density;
      this.context.setTransform(1, 0, 0, 1, 0, 0);
      this.context.scale(density, density);
    };

    window.addEventListener("resize", this.resize);
    this.resize();
    requestAnimationFrame((time) => this.loop(time));
  }

  burst(x, y, color, count = 18) {
    for (let index = 0; index < count; index++) {
      const angle = (Math.PI * 2 * index) / count + Math.random() * 0.4;
      const speed = 2 + Math.random() * 4;
      const life = 350 + Math.random() * 350;

      this.items.push({
        x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        life, maxLife: life, color, size: 1 + Math.random() * 3,
      });
    }
  }

  loop(time) {
    const delta = Math.min(32, time - (this.last || time));
    this.last = time;
    const rect = this.canvas.getBoundingClientRect();

    this.context.clearRect(0, 0, rect.width, rect.height);

    this.items = this.items.filter((particle) => {
      particle.life -= delta;
      if (particle.life <= 0) return false;

      particle.x += (particle.vx * delta) / 16.7;
      particle.y += (particle.vy * delta) / 16.7;
      particle.vy += (0.06 * delta) / 16.7;

      this.context.save();
      this.context.globalAlpha = particle.life / particle.maxLife;
      this.context.fillStyle = particle.color;
      this.context.shadowColor = particle.color;
      this.context.shadowBlur = 8;
      this.context.beginPath();
      this.context.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      this.context.fill();
      this.context.restore();

      return true;
    });

    requestAnimationFrame((nextTime) => this.loop(nextTime));
  }
}

/* GAME ENGINE */

class Game {
  constructor() {
    this.e = {
      stage: $("gameStage"),
      shell: $("appShell"),
      layer: $("targetLayer"),
      virus: $("virusLayer"),
      canvas: $("particleCanvas"),
      cross: $("crosshair"),
      stars: $("spaceStars"),

      startO: $("startOverlay"),
      countO: $("countdownOverlay"),
      pauseO: $("pauseOverlay"),
      overO: $("gameOverOverlay"),

      start: $("startButton"),
      restart: $("restartButton"),
      pause: $("pauseButton"),
      resume: $("resumeButton"),
      pauseLobby: $("pauseLobbyButton"),
      overLobby: $("overLobbyButton"),
      sound: $("soundButton"),
      soundIcon: $("soundIcon"),

      tutorialBtn: $("tutorialButton"),
      tutorialHud: $("tutorialHud"),
      tutorialExitBtn: $("tutorialExitButton"),
      tutorialStep: $("tutorialStep"),
      tutorialTitle: $("tutorialTitle"),
      tutorialText: $("tutorialText"),

      count: $("countdownValue"),
      score: $("scoreValue"),
      best: $("bestScoreValue"),
      level: $("levelValue"),
      time: $("timeValue"),
      timeCard: $("timeCard"),
      status: $("statusText"),
      lives: $("livesValue"),
      progressText: $("progressText"),
      progressFill: $("progressFill"),

      float: $("floatingMessage"),
      floatMain: document.querySelector(".floating-message__main"),
      floatSub: document.querySelector(".floating-message__sub"),

      finalScore: $("finalScoreValue"),
      finalBest: $("finalBestValue"),
      finalLevel: $("finalLevelValue"),
      finalAcc: $("finalAccuracyValue"),
      rank: $("resultRank"),
      record: $("newRecordMessage"),
    };

    this.audio = new AudioFX();
    this.music = new MusicEngine(this.audio);
    this.particles = new Particles(this.e.canvas);

    try { this.best = Number(localStorage.getItem(CONFIG.bestKey)) || 0; } catch { this.best = 0; }
    this.targets = new Map();

    this.state = "ready";
    this.starting = false;
    this.isTutorial = false;
    this.tutorialCurrentIndex = 0;

    this.isFrozen = false;
    this.freezeScale = 1;
    this.freezeClass = "";
    this.isVirusActive = false;
    this.isMonochrome = false;
    this.isNetOverlayActive = false;

    this.goodSpawnTimer = null;
    this.hazardSpawnTimer = null;
    this.hackerSpawnTimer = null;
    this.heroSpawnTimer = null;
    this.blackHoleSpawnTimer = null;

    this.freezeTimer = null;
    this.virusTimer = null;
    this.monoTimer = null;
    this.netOverlayTimer = null;
    this.lobbyTimer = null;
    this.hudCorruptInterval = null;

    this.goodDueAt = 0;
    this.hazardDueAt = 0;
    this.hackerDueAt = 0;
    this.heroDueAt = 0;
    this.blackHoleDueAt = 0;

    this.goodRemaining = 0;
    this.hazardRemaining = 0;
    this.hackerRemaining = 0;
    this.heroRemaining = 0;
    this.blackHoleRemaining = 0;
    this.goodSinceGolden = 0;
    this.lastBlackHoleSpawnIndex = -1;

    this.bind();
    this.reset();
    this.show(this.e.startO, true);
    this.updateSound();
    this.audio.playLobby(0.14);
  }

  bind() {
    this.e.start.onclick = () => this.start();
    this.e.restart.onclick = () => this.start();

    this.e.pause.onclick = () => this.togglePause();
    this.e.resume.onclick = () => this.resume();

    if (this.e.pauseLobby) this.e.pauseLobby.onclick = () => this.backToLobby();
    if (this.e.overLobby) this.e.overLobby.onclick = () => this.backToLobby();

    this.e.tutorialBtn.onclick = () => this.startTutorial();
    this.e.tutorialExitBtn.onclick = () => this.endTutorial();

    this.e.sound.onclick = () => {
      this.audio.toggle();
      if (this.music) {
        this.music.setEnabled(this.audio.enabled);
        if (this.audio.enabled && this.state === "playing") {
          this.music.start();
        }
      }
      if (this.audio.enabled && ["ready", "gameover"].includes(this.state)) {
        this.audio.playLobby(this.state === "gameover" ? 0.1 : 0.14);
      }
      this.updateSound();
    };

    document.addEventListener("pointerdown", () => {
      if (["ready", "gameover"].includes(this.state)) {
        this.audio.playLobby(this.state === "gameover" ? 0.1 : 0.14);
      }
    }, { once: true });

    this.e.stage.addEventListener("pointermove", (event) => {
      const rect = this.e.stage.getBoundingClientRect();
      this.e.cross.style.left = `${event.clientX - rect.left}px`;
      this.e.cross.style.top = `${event.clientY - rect.top}px`;
      this.e.cross.style.opacity = "1";
    });

    this.e.stage.addEventListener("pointerleave", () => {
      this.e.cross.style.opacity = "0";
    });

    this.e.stage.addEventListener("pointerdown", (event) => {
      if (this.state === "playing" && !event.target.closest(".target")) {
        this.emptyTap();
      }
    });

    document.addEventListener("keydown", (event) => {
      if (event.code === "Space") {
        event.preventDefault();
        if (this.state === "ready" || this.state === "gameover") {
          this.start();
        } else if (this.state === "playing") {
          this.pause();
        } else if (this.state === "paused") {
          this.resume();
        }
      }
      if (event.code === "Escape" && this.state === "playing") {
        this.pause();
      }
    });

    document.addEventListener("visibilitychange", () => {
      if (document.hidden && this.state === "playing") {
        this.pause();
      }
    });
  }

  backToLobby() {
    this.reset();
    this.show(this.e.pauseO, false);
    this.show(this.e.overO, false);
    this.show(this.e.startO, true);
    this.state = "ready";
    this.e.pause.disabled = true;
    this.setStatus("SYSTEM READY", "normal");
    this.audio.playLobby(0.14);
  }

  /* TUTORIJAL MOD */

  startTutorial() {
    this.reset();
    this.isTutorial = true;
    this.tutorialCurrentIndex = 0;
    this.show(this.e.startO, false);
    this.e.tutorialHud.classList.add("is-visible");
    this.e.tutorialHud.setAttribute("aria-hidden", "false");
    this.state = "tutorial";
    this.audio.click();
    this.spawnTutorialStep();
  }

  spawnTutorialStep() {
    this.removeAllTargets();
    if (this.tutorialCurrentIndex >= TUTORIAL_STEPS.length) {
      this.endTutorial();
      return;
    }

    const step = TUTORIAL_STEPS[this.tutorialCurrentIndex];
    this.e.tutorialStep.textContent = `TRAINING ${String(this.tutorialCurrentIndex + 1).padStart(2, "0")}/${TUTORIAL_STEPS.length}`;
    this.e.tutorialTitle.textContent = step.title;
    this.e.tutorialText.textContent = step.text;

    this.e.tutorialHud.classList.remove("is-error", "is-success");

    this.spawn(step.type, step.group, {
      spawnAt: {
        x: this.e.stage.getBoundingClientRect().width / 2,
        y: this.e.stage.getBoundingClientRect().height / 2,
      }
    });
  }

  nextTutorialStep() {
    this.tutorialCurrentIndex++;
    if (this.tutorialCurrentIndex >= TUTORIAL_STEPS.length) {
      this.flash("TRAINING COMPLETE", "ALL SYSTEMS VERIFIED!", "#55ffb8");
      this.endTutorial();
    } else {
      this.spawnTutorialStep();
    }
  }

  endTutorial() {
    this.isTutorial = false;
    this.e.tutorialHud.classList.remove("is-visible", "is-error", "is-success");
    this.e.tutorialHud.setAttribute("aria-hidden", "true");
    this.removeAllTargets();
    this.reset();
    this.show(this.e.startO, true);
    this.state = "ready";
    this.setStatus("SYSTEM READY", "normal");
  }

  reset() {
    if (this.raf) cancelAnimationFrame(this.raf);

    clearTimeout(this.goodSpawnTimer);
    clearTimeout(this.hazardSpawnTimer);
    clearTimeout(this.hackerSpawnTimer);
    clearTimeout(this.heroSpawnTimer);
    clearTimeout(this.blackHoleSpawnTimer);

    clearTimeout(this.freezeTimer);
    clearTimeout(this.virusTimer);
    clearTimeout(this.monoTimer);
    clearTimeout(this.netOverlayTimer);
    clearTimeout(this.lobbyTimer);
    clearInterval(this.hudCorruptInterval);
    this.lobbyTimer = null;
    this.hudCorruptInterval = null;
    this.audio.stopLobby();

    if (this.music) {
      this.music.stopIntro();
      this.music.stop();
      this.music.currentStep = 0;
      this.music.setIntensity(1);
    }

    this.removeAllTargets();

    this.isFrozen = false;
    this.freezeScale = 1;
    this.freezeClass = "";
    this.isVirusActive = false;
    this.isMonochrome = false;
    this.isNetOverlayActive = false;
    this.lastBlackHoleSpawnIndex = -1;

    this.e.stage.classList.remove("is-frozen", "is-time-rush", "is-time-slow", "is-virus", "is-anti-cheat", "is-cyber-netted", "is-void-collapsing", "is-panic-impact");
    this.e.shell.classList.remove("is-monochrome");
    this.e.stars.classList.remove("is-reverse");

    this.score = 0;
    this.level = 1;
    this.levelHits = 0;

    this.lives = CONFIG.lives;
    this.timeLeft = CONFIG.time;

    this.hits = 0;
    this.attempts = 0;
    this.taps = 0;

    this.last = 0;
    this.update();
  }

  show(element, visible) {
    element.classList.toggle("stage-overlay--visible", visible);
  }

  async start() {
    if (this.starting) return;

    this.starting = true;
    this.reset();

    this.state = "countdown";

    this.show(this.e.startO, false);
    this.show(this.e.overO, false);
    this.show(this.e.pauseO, false);
    this.show(this.e.countO, true);

    this.audio.stopLobby();
    this.audio.start();

    if (this.music) {
      this.music.playIntro();
    }

    for (const value of ["3", "2", "1", "GO"]) {
      if (this.state !== "countdown") {
        this.starting = false;
        return;
      }

      this.e.count.textContent = value;
      this.audio.tone(value === "GO" ? 760 : 300 + Number(value) * 60, 0.12, "square", value === "GO" ? 1100 : 500);
      await sleep(value === "GO" ? 500 : 700);
    }

    this.show(this.e.countO, false);

    this.state = "playing";
    this.e.pause.disabled = false;

    if (this.music) {
      this.music.start({ restart: true });
    }

    this.setStatus("TARGET ACQUISITION", "normal");

    this.last = performance.now();
    this.raf = requestAnimationFrame((time) => this.loop(time));

    this.scheduleGood(250);
    this.scheduleHazard(1500);
    this.scheduleHacker(CONFIG.hackerMaxDelay);
    this.scheduleHero(CONFIG.heroMaxDelay);
    this.scheduleBlackHole(CONFIG.blackHoleMaxDelay);

    this.starting = false;
  }

  loop(time) {
    if (this.state !== "playing") return;

    const movementDelta = Math.min(0.1, (time - (this.last || time)) / 1000);
    let delta = movementDelta;
    this.last = time;

    if (this.isFrozen) delta *= this.freezeScale;

    this.timeLeft = Math.max(0, this.timeLeft - delta);
    if (!this.hudCorruptInterval) {
      this.e.time.textContent = this.timeLeft.toFixed(1);
    }

    this.e.timeCard.classList.toggle("is-critical", this.timeLeft <= 8);

    const now = performance.now();

    this.updateBlackHoleMovement(movementDelta);

    for (const target of this.targets.values()) {
      const progress = clamp(this.targetRemaining(target, now) / target.maxLife, 0, 1);
      target.element.style.setProperty("--life-progress", progress);
    }

    if (this.timeLeft <= 0) {
      this.finish();
      return;
    }

    this.raf = requestAnimationFrame((nextTime) => this.loop(nextTime));
  }

  goodDelay() {
    return Math.max(CONFIG.goodMinDelay, CONFIG.goodBaseDelay - (this.level - 1) * CONFIG.goodDelayStep);
  }

  hazardDelay() {
    return Math.max(CONFIG.hazardMinDelay, CONFIG.hazardBaseDelay - (this.level - CONFIG.hazardStartLevel) * CONFIG.hazardDelayStep) * (0.8 + Math.random() * 0.45);
  }

  hackerDelay() { return CONFIG.hackerMinDelay + Math.random() * (CONFIG.hackerMaxDelay - CONFIG.hackerMinDelay); }
  heroDelay() { return CONFIG.heroMinDelay + Math.random() * (CONFIG.heroMaxDelay - CONFIG.heroMinDelay); }
  blackHoleDelay() { return CONFIG.blackHoleMinDelay + Math.random() * (CONFIG.blackHoleMaxDelay - CONFIG.blackHoleMinDelay); }

  targetRemaining(target, now = performance.now()) { return Math.max(0, target.life - (now - target.spawnAt)); }
  maxGoodTargets() { return this.level >= 12 ? 3 : (this.level >= 5 ? 2 : 1); }
  maxHazards() { return this.level >= 10 ? 2 : 1; }

  countGroup(group) { return [...this.targets.values()].filter((t) => t.group === group).length; }
  countType(type) { return [...this.targets.values()].filter((t) => t.type === type).length; }

  scheduleGood(delay = this.goodDelay()) {
    clearTimeout(this.goodSpawnTimer);
    this.goodDueAt = performance.now() + delay;
    this.goodSpawnTimer = setTimeout(() => {
      this.goodDueAt = 0;
      if (this.state === "playing" && this.countGroup("good") < this.maxGoodTargets()) {
        this.spawn(this.pickGoodType(), "good");
      }
      if (this.state === "playing") this.scheduleGood();
    }, delay);
  }

  scheduleHazard(delay = this.hazardDelay()) {
    clearTimeout(this.hazardSpawnTimer);
    this.hazardDueAt = performance.now() + delay;
    this.hazardSpawnTimer = setTimeout(() => {
      this.hazardDueAt = 0;
      if (this.state === "playing" && this.level >= CONFIG.hazardStartLevel && this.countGroup("hazard") < this.maxHazards()) {
        const type = this.pickHazardType();
        if (!["decoy", "net"].includes(type) || this.countType(type) === 0) {
          this.spawn(type, "hazard");
        }
      }
      if (this.state === "playing") this.scheduleHazard();
    }, delay);
  }

  scheduleHacker(delay = this.hackerDelay()) {
    clearTimeout(this.hackerSpawnTimer);
    this.hackerDueAt = performance.now() + delay;
    this.hackerSpawnTimer = setTimeout(() => {
      this.hackerDueAt = 0;
      if (this.state === "playing" && this.level >= CONFIG.hackerStartLevel && !this.isVirusActive && this.countGroup("hacker") === 0) {
        this.spawn("hacker", "hacker");
      }
      if (this.state === "playing") this.scheduleHacker();
    }, delay);
  }

  scheduleHero(delay = this.heroDelay()) {
    clearTimeout(this.heroSpawnTimer);
    this.heroDueAt = performance.now() + delay;
    this.heroSpawnTimer = setTimeout(() => {
      this.heroDueAt = 0;
      if (this.state === "playing" && this.level >= CONFIG.heroStartLevel && this.countGroup("hero") === 0) {
        this.spawn("hero", "hero");
      }
      if (this.state === "playing") this.scheduleHero();
    }, delay);
  }

  scheduleBlackHole(delay = this.blackHoleDelay()) {
    clearTimeout(this.blackHoleSpawnTimer);
    this.blackHoleDueAt = performance.now() + delay;
    this.blackHoleSpawnTimer = setTimeout(() => {
      this.blackHoleDueAt = 0;
      if (this.state === "playing" && this.level >= CONFIG.blackHoleStartLevel && this.countGroup("blackhole") < 2) {
        this.spawn("blackhole", "blackhole");
      }
      if (this.state === "playing") {
        const nextDelay = this.level >= CONFIG.blackHoleStartLevel
          ? CONFIG.blackHoleChainDelay
          : this.blackHoleDelay();
        this.scheduleBlackHole(nextDelay);
      }
    }, delay);
  }

  pickGoodType() {
    this.goodSinceGolden++;
    if (this.goodSinceGolden >= CONFIG.goldenPitySpawns) {
      this.goodSinceGolden = 0;
      return "golden";
    }
    const roll = Math.random();
    const lifeChance = this.level >= CONFIG.extraLifeStartLevel ? CONFIG.extraLifeChance : 0;
    const goldenChance = Math.min(0.09 + (this.level - 1) * 0.003, 0.14);
    const freezeChance = Math.min(0.035 + (this.level - 1) * 0.003, 0.075);

    if (roll < lifeChance) return "life";
    if (roll < lifeChance + goldenChance) {
      this.goodSinceGolden = 0;
      return "golden";
    }
    if (roll < lifeChance + goldenChance + freezeChance) return "freeze";

    return "rabbit";
  }

  pickHazardType() {
    const roll = Math.random();
    const netChance = this.level >= 3 ? Math.min(0.22 + this.level * 0.01, 0.36) : 0;
    const decoyChance = Math.min(0.28 + this.level * 0.006, 0.38);

    if (roll < netChance) return "net";
    if (roll < netChance + decoyChance) return "decoy";

    return "redrabbit";
  }

  targetLife(type) {
    if (this.isTutorial) {
      const step = TUTORIAL_STEPS[this.tutorialCurrentIndex];
      if (!step) return 3000;
      if (step.action === "click") return 999999;
      if (step.action === "avoid") return 3000;
      if (step.action === "observe") return CONFIG.blackHoleLife;
    }

    if (type === "hacker") return CONFIG.hackerLife;
    if (type === "hero") return CONFIG.heroLife;
    if (type === "blackhole") return CONFIG.blackHoleLife;

    let life = CONFIG.targetLife;
    if (type === "net") life = CONFIG.netLife;
    else if (type === "decoy") life = CONFIG.decoyLife;
    else if (type === "life") life = CONFIG.lifeRabbitLife;
    else if (type === "redrabbit") life = CONFIG.hazardLife;

    return this.isFrozen && this.freezeScale > 1 ? life * CONFIG.freezeTargetLifeScale : life;
  }

  findSpawnPosition(size, rect) {
    const margin = size / 2 + 18;
    let fallback = { x: rect.width / 2, y: rect.height / 2 };

    for (let attempt = 0; attempt < 50; attempt++) {
      const point = {
        x: margin + Math.random() * Math.max(1, rect.width - margin * 2),
        y: margin + Math.random() * Math.max(1, rect.height - margin * 2),
      };
      fallback = point;

      const overlaps = [...this.targets.values()].some((target) => {
        const otherSize = parseFloat(target.element.style.getPropertyValue("--target-size")) || size;
        const distance = Math.hypot(
          point.x - parseFloat(target.element.style.left),
          point.y - parseFloat(target.element.style.top)
        );
        return distance < (size + otherSize) / 2 + 14;
      });

      if (!overlaps) return point;
    }
    return fallback;
  }

  findBlackHoleSpawnPosition(size, rect) {
    const margin = size / 2 + 18;
    const left = margin;
    const right = Math.max(margin, rect.width - margin);
    const top = margin;
    const bottom = Math.max(margin, rect.height - margin);

    const spawnPoints = [
      { x: left, y: top, cornerIndex: 0 },
      { x: right, y: top, cornerIndex: 1 },
      { x: right, y: bottom, cornerIndex: 2 },
      { x: left, y: bottom, cornerIndex: 3 },
    ];

    const availableIndexes = spawnPoints
      .map((_, index) => index)
      .filter((index) => index !== this.lastBlackHoleSpawnIndex);

    const nextIndex = availableIndexes[
      Math.floor(Math.random() * availableIndexes.length)
    ];

    this.lastBlackHoleSpawnIndex = nextIndex;
    return spawnPoints[nextIndex];
  }

  blackHoleSpeed() {
    if (this.level < CONFIG.blackHoleMoveStartLevel) return 0;
    return Math.min(
      CONFIG.blackHoleMaxSpeed,
      CONFIG.blackHoleBaseSpeed + (this.level - CONFIG.blackHoleMoveStartLevel) * 0.55
    );
  }

  updateBlackHoleMovement(delta) {
    const speed = this.blackHoleSpeed();
    if (!speed || delta <= 0) return;

    const rect = this.e.stage.getBoundingClientRect();
    for (const target of this.targets.values()) {
      if (target.type !== "blackhole") continue;

      const margin = target.size / 2 + 18;
      const width = Math.max(1, rect.width - margin * 2);
      const height = Math.max(1, rect.height - margin * 2);
      const perimeter = 2 * (width + height);
      target.edgePosition = (target.edgePosition + target.edgeDirection * speed * delta + perimeter) % perimeter;

      let position = target.edgePosition;
      if (position <= width) {
        target.x = margin + position;
        target.y = margin;
      } else if ((position -= width) <= height) {
        target.x = rect.width - margin;
        target.y = margin + position;
      } else if ((position -= height) <= width) {
        target.x = rect.width - margin - position;
        target.y = rect.height - margin;
      } else {
        position -= width;
        target.x = margin;
        target.y = rect.height - margin - position;
      }

      target.element.style.left = `${target.x}px`;
      target.element.style.top = `${target.y}px`;
    }
  }

  playSpawnSound(type) {
    if (type === "blackhole") {
      this.audio.blackHole();
    }
  }

  spawn(type, group, options = {}) {
    if (this.state !== "playing" && this.state !== "tutorial") return;

    let size = Math.max(58, (window.innerWidth < 700 ? 82 : 94) - (this.level - 1) * 1.4);

    if (type === "hacker") size = Math.max(76, size * 1.18);
    if (type === "hero") size = Math.max(74, size * 1.14);
    
    if (type === "blackhole") {
      const scaleFactor = 1 + (this.level - 1) * 0.04;
      size = Math.min(135, Math.max(82, size * 1.26 * scaleFactor));
    }

    const rect = this.e.stage.getBoundingClientRect();
    let { x, y } = this.findSpawnPosition(size, rect);
    let cornerIndex = 0;

    if (type === "blackhole" && !options.spawnAt) {
      ({ x, y, cornerIndex } = this.findBlackHoleSpawnPosition(size, rect));
    }

    if (options.spawnAt) {
      const margin = size / 2 + 12;
      x = clamp(options.spawnAt.x, margin, rect.width - margin);
      y = clamp(options.spawnAt.y, margin, rect.height - margin);
    }

    const button = document.createElement("button");
    button.className = `target target--${type}`;
    if (type === "hacker" && options.isClone) {
      button.classList.add("is-hacker-clone");
    }

    button.type = "button";
    button.setAttribute("aria-label", type);
    button.style.setProperty("--target-size", `${size}px`);
    button.style.left = `${x}px`;
    button.style.top = `${y}px`;

    if (type === "blackhole") {
      button.disabled = true;
      button.innerHTML = `
        <span class="target__timer"></span>
        <span class="target__blackhole-lens"></span>
        <span class="target__blackhole-disc"></span>
        <span class="target__blackhole-shadow"></span>
        <span class="target__blackhole-eyes"></span>
      `;
    } else if (type === "net") {
      button.innerHTML = `
        <span class="target__timer"></span>
        <div class="target__net-grid"></div>
        <span class="target__net-warning">CYBER NET</span>
      `;
    } else {
      button.innerHTML = `
        <span class="target__timer"></span>
        <span class="target__ring"></span>
        <span class="target__core"></span>
        <span class="target__rabbit">
          <span class="target__rabbit-ear target__rabbit-ear--left"></span>
          <span class="target__rabbit-ear target__rabbit-ear--right"></span>
          <span class="target__rabbit-head"></span>
          <span class="target__rabbit-eye"></span>
        </span>
      `;

      if (type === "life") button.insertAdjacentHTML("beforeend", `<span class="target__life-aura"></span><span class="target__life-plus">+1</span>`);
      else if (type === "decoy") button.insertAdjacentHTML("beforeend", `<span class="target__decoy-facets"></span><span class="target__decoy-ghost"><span class="target__decoy-ghost-ear target__decoy-ghost-ear--left"></span><span class="target__decoy-ghost-ear target__decoy-ghost-ear--right"></span><span class="target__decoy-ghost-head"></span></span><span class="target__decoy-split target__decoy-split--one"></span><span class="target__decoy-split target__decoy-split--two"></span>`);
      else if (type === "hacker") button.insertAdjacentHTML("beforeend", `<span class="target__hacker-code">#ERR_0x01</span><span class="target__hacker-mask"></span><span class="target__hacker-glitch target__hacker-glitch--one"></span><span class="target__hacker-glitch target__hacker-glitch--two"></span>`);
      else if (type === "hero") button.insertAdjacentHTML("beforeend", `<span class="target__whitehat-hat"></span><span class="target__whitehat-visor"></span><span class="target__whitehat-circuit"></span><span class="target__whitehat-shield"></span>`);
    }

    const id = Symbol();
    const life = this.targetLife(type);
    const spawnAt = performance.now();

    const timerId = setTimeout(() => this.miss(id), life);

    button.addEventListener("pointerdown", (event) => {
      event.stopPropagation();
      this.hit(id, type, button, x, y);
    });

    this.e.layer.appendChild(button);
    this.playSpawnSound(type);

    requestAnimationFrame(() => button.classList.add("is-spawned"));

    const target = {
      element: button, type, group, life, maxLife: life, spawnAt, timerId, x, y, size,
      isClone: Boolean(options.isClone), cloneTimerId: null, cloneDueAt: 0, cloneRemaining: 0, cloneSpent: Boolean(options.isClone),
      portalTimerId: null, portalDueAt: 0, portalRemaining: 0, portalSpent: false, gravityTimerId: null,
      edgePosition: cornerIndex === 0 ? 0 : cornerIndex === 1 ? Math.max(1, rect.width - size - 36) : cornerIndex === 2 ? Math.max(1, rect.width - size - 36) + Math.max(1, rect.height - size - 36) : 2 * Math.max(1, rect.width - size - 36) + Math.max(1, rect.height - size - 36),
      edgeDirection: Math.random() < 0.5 ? -1 : 1,
    };

    this.targets.set(id, target);

    if (!this.isTutorial) {
      if (type === "hacker" && !target.isClone) this.startHackerCloneTimer(id, target, CONFIG.hackerCloneDelay);
      if (type === "blackhole") this.startBlackHoleSystems(id, target);
    }
  }

  startHackerCloneTimer(id, target, delay) {
    clearTimeout(target.cloneTimerId);
    target.cloneDueAt = performance.now() + delay;
    target.cloneTimerId = setTimeout(() => {
      target.cloneTimerId = null;
      target.cloneDueAt = 0;
      target.cloneSpent = true;
      if (this.state === "playing" && this.targets.has(id) && this.countGroup("hacker") < CONFIG.hackerMaxOnBoard) {
        this.spawn("hacker", "hacker", { isClone: true });
      }
    }, delay);
  }

  startBlackHoleSystems(id, target) {
    clearInterval(target.gravityTimerId);
    target.gravityTimerId = setInterval(() => this.applyBlackHoleGravity(id, target), CONFIG.blackHoleGravityRate);
  }

  applyBlackHoleGravity(blackHoleId, blackHole) {
    if (this.state !== "playing" || !this.targets.has(blackHoleId)) return;

    const dynamicRadius = Math.min(
      300,
      CONFIG.blackHoleBaseGravityRadius + (this.level - 1) * CONFIG.blackHoleGravityRadiusStep
    );

    for (const [id, target] of this.targets.entries()) {
      if (id === blackHoleId || target.type === "blackhole") continue;

      const dx = blackHole.x - target.x;
      const dy = blackHole.y - target.y;
      const distance = Math.hypot(dx, dy);

      if (distance <= 1 || distance > dynamicRadius) {
        target.element.classList.remove("is-gravity-pulled");
        continue;
      }

      if (distance < 30) {
        clearTimeout(target.timerId);
        clearTimeout(target.cloneTimerId);
        clearTimeout(target.portalTimerId);
        clearInterval(target.gravityTimerId);

        this.targets.delete(id);
        target.element.classList.add("is-expiring");
        this.particles.burst(blackHole.x, blackHole.y, "#a855f7", 12);
        setTimeout(() => target.element.remove(), 180);
        continue;
      }

      const strength = CONFIG.blackHoleGravityStep * (1 - distance / dynamicRadius + 0.25);
      target.x += (dx / distance) * strength;
      target.y += (dy / distance) * strength;

      target.element.style.left = `${target.x}px`;
      target.element.style.top = `${target.y}px`;
      target.element.classList.add("is-gravity-pulled");
    }
  }

  clearGravityMarks() {
    for (const target of this.targets.values()) {
      target.element.classList.remove("is-gravity-pulled");
    }
  }

  /* BLACK HACKER — SYSTEM BREACH MOĆ IMPLEMENTACIJA */
  applySystemBreach() {
    this.audio.blackHacker();
    this.isVirusActive = true;
    this.e.stage.classList.add("is-virus");
    this.e.stars.classList.add("is-reverse");
    
    // Potres samo arene: HUD i kontrole ostaju mirni na mobilnom 9:16.
    this.e.stage.classList.remove("is-panic-impact");
    requestAnimationFrame(() => this.e.stage.classList.add("is-panic-impact"));
    setTimeout(() => this.e.stage.classList.remove("is-panic-impact"), 580);

    // Koruptovani HUD brojevi na 2 sekunde
    const symbols = ["#", "&", "$", "%", "@", "!", "*", "?", "X", "0"];
    clearInterval(this.hudCorruptInterval);
    this.hudCorruptInterval = setInterval(() => {
      this.e.score.textContent = Array.from({length: 8}, () => symbols[Math.floor(Math.random()*symbols.length)]).join("");
      this.e.time.textContent = Array.from({length: 4}, () => symbols[Math.floor(Math.random()*symbols.length)]).join("");
      this.e.lives.textContent = `${symbols[Math.floor(Math.random()*symbols.length)]}${symbols[Math.floor(Math.random()*symbols.length)]}/10`;
    }, 80);

    // Stvaranje dodatne Bezbojne zamke na terenu
    this.spawn("decoy", "hazard");

    clearTimeout(this.virusTimer);
    this.virusTimer = setTimeout(() => {
      clearInterval(this.hudCorruptInterval);
      this.hudCorruptInterval = null;
      this.isVirusActive = false;
      this.e.stage.classList.remove("is-virus");
      this.e.stars.classList.remove("is-reverse");
      this.update();
      if (this.state === "playing") this.setStatus("SYSTEM RECOVERED", "normal");
    }, CONFIG.hackerVirusDuration);
  }

  hit(id, type, button, x, y) {
    if (this.isTutorial) {
      const target = this.targets.get(id);
      clearTimeout(target?.timerId);
      clearTimeout(target?.cloneTimerId);
      clearTimeout(target?.portalTimerId);
      clearInterval(target?.gravityTimerId);

      const step = TUTORIAL_STEPS[this.tutorialCurrentIndex];
      if (step && step.action === "click") {
        button.remove();
        this.targets.delete(id);
        this.e.tutorialHud.classList.add("is-success");
        this.audio.hit();
        setTimeout(() => this.nextTutorialStep(), 300);
      } else {
        button.remove();
        this.targets.delete(id);
        this.e.tutorialHud.classList.add("is-error");
        this.audio.bad();

        if (type === "redrabbit") {
          this.effect("is-damaged");
          this.flash("GREŠKA!", "CRVENI IMPACT!", "#ff325f");
          this.particles.burst(x, y, "#ff0033", 30);
        } else if (type === "decoy") {
          this.applyMonochrome(1500);
          this.flash("GRESKA!", "BEZBOJNI VIRUS // COLOR LOST!", "#ffffff");
          this.particles.burst(x, y, "#ffffff", 25);
        } else if (type === "net") {
          this.applyCyberNetOverlay(1500);
          this.flash("GRESKA!", "CYBER NET // NETWORK BLOCKED!", "#a855f7");
          this.particles.burst(x, y, "#a855f7", 25);
        } else if (type === "hacker") {
          this.applySystemBreach();
          this.flash("GRESKA!", "SYSTEM BREACH // CONTROL LOST!", "#ff38c7");
          this.particles.burst(x, y, "#ff38c7", 30);
        } else {
          this.flash("GRESKA!", "NE SMES KLIKNUTI OVU METU!", "#ff325f");
        }

        setTimeout(() => this.spawnTutorialStep(), 1650);
      }
      return;
    }

    if (this.state !== "playing" || !this.targets.has(id)) return;

    const target = this.targets.get(id);

    clearTimeout(target.timerId);
    clearTimeout(target.cloneTimerId);
    clearTimeout(target.portalTimerId);
    clearInterval(target.gravityTimerId);
    this.targets.delete(id);

    this.taps++;
    this.attempts++;
    button.classList.add("is-hit");

    if (type === "life") {
      this.hits++;
      this.audio.life();
      if (this.lives < CONFIG.maxLives) {
        this.lives++;
        this.flash("EXTRA LIFE!", "LIFE +1", "#55ff88");
      } else {
        this.score += CONFIG.extraLifeFullPoints;
        this.flash("LIFE BANK FULL", `+${CONFIG.extraLifeFullPoints} PTS`, "#55ff88");
      }
      this.effect("is-hit");
      this.setStatus("LIFE RESTORED", "normal");
      this.particles.burst(x, y, "#55ff88", 36);
    } else if (type === "decoy") {
      this.audio.bad();
      this.lives--;
      this.timeLeft = Math.max(0, this.timeLeft - CONFIG.decoyPenaltyTime);
      this.applyMonochrome(CONFIG.decoyMonoDuration);
      this.flash("BEZBOJNI VIRUS", `LIFE -1 / -${CONFIG.decoyPenaltyTime}s`, "#ffffff");
      this.effect("is-damaged");
      this.setStatus("COLOR SIGNAL LOST", "danger");
      this.particles.burst(x, y, "#ffffff", 24);
      this.particles.burst(x, y, "#565b66", 18);

      if (this.lives <= 0 || this.timeLeft <= 0) {
        setTimeout(() => this.finish(), 180);
        return;
      }
    } else if (type === "redrabbit") {
      this.audio.red();
      this.score = Math.max(0, this.score - CONFIG.redPenaltyPoints);
      this.timeLeft = Math.max(0, this.timeLeft - CONFIG.redPenaltyTime);
      this.flash("RED RABBIT HIT!", `-${CONFIG.redPenaltyPoints} PTS / -${CONFIG.redPenaltyTime}s`, "#ff0033");
      this.effect("is-damaged");
      this.setStatus("CRITICAL ERROR!", "danger");
      this.particles.burst(x, y, "#ff0033", 35);
    } else if (type === "net") {
      this.audio.bad();
      this.timeLeft = Math.max(0, this.timeLeft - CONFIG.netPenaltyTime);
      this.applyCyberNetOverlay(CONFIG.netOverlayDuration);
      this.flash("CYBER NET!", `-${CONFIG.netPenaltyTime}s`, "#a855f7");
      this.effect("is-damaged");
      this.setStatus("NETWORK BLOCKED!", "warning");
      this.particles.burst(x, y, "#a855f7", 20);
    } else if (type === "hacker") {
      this.score = Math.max(0, this.score - CONFIG.hackerPenaltyPoints);
      this.applySystemBreach();
      this.flash("SYSTEM BREACH!", `-${CONFIG.hackerPenaltyPoints} PTS // CONTROL LOST`, "#ff38c7");
      this.setStatus("SYSTEM INFECTED", "danger");
      this.particles.burst(x, y, "#00f5ff", 22);
      this.particles.burst(x, y, "#ff38c7", 22);
    } else if (type === "hero") {
      this.audio.whiteHacker();
      this.hits++;
      this.advanceLevelProgress();
      this.applyAntiCheat(button, x, y);
      this.particles.burst(x, y, "#fff4dc", 24);
      this.particles.burst(x, y, "#ff7a00", 28);
    } else {
      this.hits++;
      this.advanceLevelProgress();

      let points = CONFIG.rabbitPoints;
      if (type === "golden") {
        this.audio.gold();
        points = CONFIG.goldenPoints;
      } else if (type === "freeze") {
        this.audio.freeze();
        points = CONFIG.freezePoints;
      } else {
        this.audio.hit();
      }

      this.score += points;
      if (type === "golden") {
        this.timeLeft += CONFIG.goldenBonus;
        this.flash("GOLDEN RABBIT", `+${points} / +${CONFIG.goldenBonus.toFixed(1)}s`, "#ffd34d");
        this.particles.burst(x, y, "#ffd34d", 30);
      } else if (type === "freeze") {
        this.timeLeft = Math.max(0, this.timeLeft - CONFIG.freezeHitPenalty);
        this.applyTimeDistortion(CONFIG.freezeRushScale, CONFIG.freezeRushDuration, "is-time-rush");
        this.flash("PLAVI ANOMALY", `+${points} / -${CONFIG.freezeHitPenalty}s / TIME x1.2`, "#168bff");
        this.particles.burst(x, y, "#00f5ff", 30);
      } else {
        this.flash("DIRECT HIT", `+${points}`, "#00f5ff");
        this.particles.burst(x, y, "#00f5ff", 20);
      }

      this.effect("is-hit");
      this.setStatus("TARGET CONFIRMED", "normal");
    }

    setTimeout(() => button.remove(), 230);
    this.update();
  }

  advanceLevelProgress() {
    this.levelHits++;
    if (this.levelHits >= CONFIG.hitsPerLevel) this.levelUp();
  }

  applyTimeDistortion(scale, duration, className) {
    this.isFrozen = true;
    this.freezeScale = scale;
    this.freezeClass = className;
    this.e.stage.classList.remove("is-time-rush", "is-time-slow");
    this.e.stage.classList.add("is-frozen", className);
    clearTimeout(this.freezeTimer);

    this.freezeTimer = setTimeout(() => {
      this.isFrozen = false;
      this.freezeScale = 1;
      this.e.stage.classList.remove("is-frozen", "is-time-rush", "is-time-slow");
      this.freezeClass = "";
    }, duration);
  }

  applyMonochrome(duration) {
    this.isMonochrome = true;
    this.e.shell.classList.add("is-monochrome");
    clearTimeout(this.monoTimer);
    this.monoTimer = setTimeout(() => {
      this.isMonochrome = false;
      this.e.shell.classList.remove("is-monochrome");
    }, duration);
  }

  applyCyberNetOverlay(duration) {
    this.isNetOverlayActive = true;
    this.e.stage.classList.add("is-cyber-netted");
    clearTimeout(this.netOverlayTimer);
    this.netOverlayTimer = setTimeout(() => {
      this.isNetOverlayActive = false;
      this.e.stage.classList.remove("is-cyber-netted");
    }, duration);
  }

  purgeTargets(types, origin = null) {
    const allowed = new Set(types);
    for (const [id, target] of [...this.targets.entries()]) {
      if (!allowed.has(target.type)) continue;
      clearTimeout(target.timerId);
      clearTimeout(target.cloneTimerId);
      clearTimeout(target.portalTimerId);
      clearInterval(target.gravityTimerId);
      this.targets.delete(id);
      target.element.classList.add("is-anti-cheat-deleted");
      const rect = target.element.getBoundingClientRect();
      const stageRect = this.e.stage.getBoundingClientRect();
      const px = origin?.x ?? rect.left - stageRect.left + rect.width / 2;
      const py = origin?.y ?? rect.top - stageRect.top + rect.height / 2;
      const colors = { redrabbit: "#ff174f", decoy: "#ffffff", net: "#a855f7", hacker: "#ff38c7" };
      this.particles.burst(px, py, colors[target.type] || "#ffffff", 24);
      setTimeout(() => target.element.remove(), 580);
    }
  }

  applyAntiCheat(heroButton, fallbackX, fallbackY) {
    const stageRect = this.e.stage.getBoundingClientRect();
    const heroRect = heroButton.getBoundingClientRect();

    const originX = heroRect.width ? heroRect.left - stageRect.left + heroRect.width / 2 : fallbackX;
    const originY = heroRect.height ? heroRect.top - stageRect.top + heroRect.height / 2 : fallbackY;

    const wave = document.createElement("span");
    wave.className = "anti-cheat-wave";
    wave.style.left = `${originX}px`;
    wave.style.top = `${originY}px`;

    this.e.stage.appendChild(wave);
    this.e.stage.classList.remove("is-anti-cheat");

    requestAnimationFrame(() => this.e.stage.classList.add("is-anti-cheat"));

    clearTimeout(this.virusTimer);
    clearInterval(this.hudCorruptInterval);
    this.hudCorruptInterval = null;
    this.isVirusActive = false;

    this.e.stage.classList.remove("is-virus");
    this.e.stage.classList.remove("is-panic-impact");
    this.e.stars.classList.remove("is-reverse");

    this.purgeTargets(["decoy", "redrabbit", "net", "hacker"]);

    setTimeout(() => {
      wave.remove();
      this.e.stage.classList.remove("is-anti-cheat");
      this.update();
    }, CONFIG.antiCheatDuration);
  }

  miss(id) {
    if (!this.targets.has(id)) return;

    if (this.isTutorial) {
      const target = this.targets.get(id);
      this.targets.delete(id);
      target.element.remove();

      const step = TUTORIAL_STEPS[this.tutorialCurrentIndex];
      if (step && (step.action === "avoid" || step.action === "observe")) {
        this.e.tutorialHud.classList.add("is-success");
        this.audio.gold();
        this.nextTutorialStep();
      } else {
        this.spawnTutorialStep();
      }
      return;
    }

    if (this.state !== "playing") return;

    const target = this.targets.get(id);
    this.targets.delete(id);
    clearTimeout(target.cloneTimerId);
    clearTimeout(target.portalTimerId);
    clearInterval(target.gravityTimerId);

    if (target.type === "blackhole" && this.countGroup("blackhole") === 0) {
      this.clearGravityMarks();
    }

    target.element.classList.add("is-expiring");
    setTimeout(() => target.element.remove(), 180);

    if (target.type === "rabbit") {
      this.attempts++;
      this.lives--;
      this.audio.bad();
      this.flash("TARGET ESCAPED", "LIFE -1", "#ff325f");
      this.effect("is-damaged");
      this.setStatus("TARGET ESCAPED", "warning");

      if (this.lives <= 0) {
        this.finish();
        return;
      }
    } else if (target.type === "golden") {
      this.timeLeft = Math.max(0, this.timeLeft - CONFIG.goldenEscapePenalty);
      this.flash("GOLDEN SIGNAL LOST", `-${CONFIG.goldenEscapePenalty}s`, "#ffd34d");
    } else if (target.type === "freeze") {
      this.applyTimeDistortion(CONFIG.freezeEscapeScale, CONFIG.freezeEscapeDuration, "is-time-slow");
      this.flash("PLAVI SIGNAL ESCAPED", "TIME x0.5 / 3s", "#168bff");
    } else if (target.type === "life") {
      this.lives--;
      this.flash("LIFE SIGNAL LOST", "LIFE -1", "#55ff88");
      if (this.lives <= 0) {
        this.finish();
        return;
      }
    } else if (target.type === "redrabbit") {
      this.timeLeft += CONFIG.redEscapeBonus;
      this.flash("THREAT AVOIDED", `+${CONFIG.redEscapeBonus}s`, "#ff325f");
    } else if (target.type === "hero") {
      this.lives = Math.min(CONFIG.maxLives, this.lives + 1);
      this.timeLeft += CONFIG.heroEscapeTime;
      this.score += CONFIG.heroEscapePoints;
      this.flash("WHITE HACKER GIFT", `+1 LIFE / +${CONFIG.heroEscapeTime}s / +${CONFIG.heroEscapePoints}`, "#55ffbb");
    } else if (target.type === "net") {
      this.purgeTargets(["redrabbit", "hacker"]);
      this.flash("CYBER NET CLOSED", "THREATS CAPTURED", "#b166ff");
    }

    this.update();
  }

  emptyTap() {
    this.taps++;
    this.audio.bad();
    this.flash("MISS", "TARGET NOT FOUND", "#8fa3b8");
    this.update();
  }

  levelUp() {
    this.levelHits = 0;
    this.level++;

    if (this.music) this.music.setIntensity(this.level);

    this.audio.level();
    this.effect("is-level-up");
    this.flash(`LEVEL ${String(this.level).padStart(2, "0")}`, "RABBIT FLOW INCREASED!", "#ffd34d");
    this.setStatus("LEVEL ADVANCED", "normal");
  }

  removeAllTargets() {
    for (const target of this.targets.values()) {
      clearTimeout(target.timerId);
      clearTimeout(target.cloneTimerId);
      clearTimeout(target.portalTimerId);
      clearInterval(target.gravityTimerId);
      target.element.remove();
    }
    this.targets.clear();
  }

  pause() {
    if (this.state !== "playing") return;

    const now = performance.now();
    this.state = "paused";

    if (this.raf) cancelAnimationFrame(this.raf);

    if (this.music) {
      this.music.stopIntro();
      this.music.stop();
    }

    this.goodRemaining = this.goodDueAt ? Math.max(1, this.goodDueAt - now) : this.goodDelay();
    this.hazardRemaining = this.hazardDueAt ? Math.max(1, this.hazardDueAt - now) : this.hazardDelay();
    this.hackerRemaining = this.hackerDueAt ? Math.max(1, this.hackerDueAt - now) : this.hackerDelay();
    this.heroRemaining = this.heroDueAt ? Math.max(1, this.heroDueAt - now) : this.heroDelay();
    this.blackHoleRemaining = this.blackHoleDueAt ? Math.max(1, this.blackHoleDueAt - now) : this.blackHoleDelay();

    clearTimeout(this.goodSpawnTimer);
    clearTimeout(this.hazardSpawnTimer);
    clearTimeout(this.hackerSpawnTimer);
    clearTimeout(this.heroSpawnTimer);
    clearTimeout(this.blackHoleSpawnTimer);

    for (const target of this.targets.values()) {
      clearTimeout(target.timerId);
      clearTimeout(target.cloneTimerId);
      clearTimeout(target.portalTimerId);
      clearInterval(target.gravityTimerId);
      target.remaining = Math.max(1, this.targetRemaining(target, now));
    }

    this.e.layer.getAnimations({ subtree: true }).forEach((anim) => anim.pause());
    this.show(this.e.pauseO, true);
    this.e.pause.disabled = true;
    this.setStatus("SYSTEM SUSPENDED", "warning");
  }

  resume() {
    if (this.state !== "paused") return;

    const now = performance.now();
    this.show(this.e.pauseO, false);
    this.state = "playing";
    this.e.pause.disabled = false;
    this.last = now;

    if (this.music) this.music.start();

    for (const [id, target] of this.targets.entries()) {
      const remaining = Math.max(1, target.remaining ?? target.life);
      target.life = remaining;
      target.spawnAt = now;
      target.timerId = setTimeout(() => this.miss(id), remaining);
      if (target.type === "blackhole") this.startBlackHoleSystems(id, target);
    }

    this.e.layer.getAnimations({ subtree: true }).forEach((anim) => anim.play());
    this.raf = requestAnimationFrame((time) => this.loop(time));

    this.scheduleGood(Math.max(1, this.goodRemaining || this.goodDelay()));
    this.scheduleHazard(Math.max(1, this.hazardRemaining || this.hazardDelay()));
    this.scheduleHacker(Math.max(1, this.hackerRemaining || this.hackerDelay()));
    this.scheduleHero(Math.max(1, this.heroRemaining || this.heroDelay()));
    this.scheduleBlackHole(Math.max(1, this.blackHoleRemaining || this.blackHoleDelay()));

    this.setStatus("TARGET ACQUISITION", "normal");
    this.audio.click();
  }

  togglePause() {
    if (this.state === "playing") this.pause();
    else if (this.state === "paused") this.resume();
  }

  finish() {
    if (this.state === "gameover") return;

    this.state = "gameover";
    if (this.raf) cancelAnimationFrame(this.raf);

    if (this.music) {
      this.music.stopIntro();
      this.music.stop();
    }

    clearTimeout(this.goodSpawnTimer);
    clearTimeout(this.hazardSpawnTimer);
    clearTimeout(this.hackerSpawnTimer);
    clearTimeout(this.heroSpawnTimer);
    clearTimeout(this.blackHoleSpawnTimer);

    for (const target of this.targets.values()) {
      target.element.classList.add("is-void-pulled");
    }
    this.e.stage.classList.add("is-void-collapsing");

    setTimeout(() => {
      this.removeAllTargets();
      this.e.pause.disabled = true;

      const record = this.score > this.best;
      if (record) {
        this.best = this.score;
        try { localStorage.setItem(CONFIG.bestKey, String(this.best)); } catch { /* Session score remains usable. */ }
      }

      const accuracy = this.attempts ? Math.round((this.hits / this.attempts) * 100) : 0;

      this.e.finalScore.textContent = pad(this.score);
      this.e.finalBest.textContent = pad(this.best);
      this.e.finalLevel.textContent = String(this.level).padStart(2, "0");
      this.e.finalAcc.textContent = `${accuracy}%`;
      this.e.rank.textContent = this.rank();

      this.e.record.classList.toggle("is-visible", record);
      this.update();
      this.e.stage.classList.remove("is-void-collapsing");
      this.show(this.e.overO, true);

      this.setStatus("SESSION COMPLETE", "danger");
      this.audio.over();
    }, 1100);
  }

  rank() {
    if (this.score >= 500000) return "WHITE HAT GODLIKE";
    if (this.score >= 150000) return "CYBER HUNTER";
    if (this.score >= 50000) return "REFLEX OPERATIVE";
    if (this.score >= 10000) return "RABBIT TRACKER";
    return "REFLEX ROOKIE";
  }

  setStatus(text, type) {
    this.e.status.textContent = text;
    const chip = document.querySelector(".status-chip");
    chip?.classList.toggle("is-danger", type === "danger");
    chip?.classList.toggle("is-warning", type === "warning");
  }

  flash(main, sub, color) {
    this.e.floatMain.textContent = main;
    this.e.floatSub.textContent = sub;
    this.e.float.style.color = color;
    this.e.float.classList.remove("is-visible");
    requestAnimationFrame(() => this.e.float.classList.add("is-visible"));
  }

  effect(className) {
    this.e.stage.classList.remove(className);
    requestAnimationFrame(() => this.e.stage.classList.add(className));
    setTimeout(() => this.e.stage.classList.remove(className), 700);
  }

  updateSound() {
    this.e.sound.setAttribute("aria-pressed", String(this.audio.enabled));
    this.e.soundIcon.textContent = this.audio.enabled ? "ON" : "OFF";
  }

  update() {
    if (this.hudCorruptInterval) return; // Ne pregazi koruptovane simbole dok traje System Breach
    this.e.score.textContent = pad(this.score);
    this.e.best.textContent = pad(this.best);
    this.e.level.textContent = String(this.level).padStart(2, "0");
    this.e.time.textContent = this.timeLeft.toFixed(1);
    this.e.lives.textContent = `${String(this.lives).padStart(2, "0")}/${String(CONFIG.maxLives).padStart(2, "0")}`;

    this.e.timeCard.classList.toggle("is-critical", this.timeLeft <= 8);
    this.e.lives.closest(".hud-card--lives")?.classList.toggle("is-critical", this.lives <= 1);

    this.e.progressText.textContent = `${this.levelHits} / ${CONFIG.hitsPerLevel}`;
    this.e.progressFill.style.width = `${(this.levelHits / CONFIG.hitsPerLevel) * 100}%`;
  }
}

/* WHR COMBO MIX — shared feedback director and target workshop. */
class ComboDirector {
  constructor(game) {
    this.g = game; this.workshop = false; this.timers = new Set();
    this.good = new Set(['rabbit','golden','freeze','life','hero']);
    this.colors = {rabbit:'#00f5ff',golden:'#ffd34d',freeze:'#2478ff',life:'#55ffb8',hero:'#fff4dc'};
    this.labels = {rabbit:'OBIČAN ZEC',golden:'ZLATNI ZEC',freeze:'PLAVI ANOMALY',life:'EXTRA LIFE',hero:'BELI HAKER',redrabbit:'CRVENI ZEC',decoy:'BEZBOJNI VIRUS',net:'CYBER NET',hacker:'CRNI HAKER',blackhole:'CRNA RUPA'};
    this.fx = 'arcade'; this.palette = 'aurora'; this.voiceEnabled = true; this.currentUtterance = null;
    this.bind(); this.wrap(); this.clear();
  }
  later(fn, ms) { const id=setTimeout(()=>{this.timers.delete(id);fn();},ms);this.timers.add(id);return id; }
  bind() {
    document.getElementById('comboFx').onchange=e=>{this.fx=e.target.value;document.body.dataset.comboFx=this.fx;};
    document.getElementById('comboPalette').onchange=e=>{this.palette=e.target.value;document.body.dataset.comboPalette=this.palette;};
    document.getElementById('comboPreview').onclick=()=>this.celebrate('MASTER COMBO','PROBA EFEKTA · rezultat se ne menja',34);
    const focus=document.createElement('button');focus.id='mixFocus';focus.type='button';focus.textContent='FOKUS ARENE';focus.setAttribute('aria-pressed','false');
    document.querySelector('.combo-console').append(focus);
    focus.onclick=()=>{const on=document.body.classList.toggle('mix-focus');focus.textContent=on?'CEO INTERFEJS':'FOKUS ARENE';focus.setAttribute('aria-pressed',String(on));this.g.e.stage.scrollIntoView({block:'nearest'});};
    const full=document.createElement('button');full.id='mixFullscreen';full.type='button';full.textContent='CEO EKRAN';full.setAttribute('aria-pressed','false');document.querySelector('.combo-console').append(full);
    let focusBeforeFullscreen=false;
    const focusForPhone=()=>{if(matchMedia('(pointer: coarse)').matches||innerWidth<=700){document.body.classList.add('mix-focus');focus.textContent='CEO INTERFEJS';focus.setAttribute('aria-pressed','true');}};
    const request=document.documentElement.requestFullscreen||document.documentElement.webkitRequestFullscreen;
    full.onclick=async()=>{try{if(document.fullscreenElement||document.webkitFullscreenElement){const exit=document.exitFullscreen||document.webkitExitFullscreen;if(exit)await exit.call(document);}
      else if(request){focusBeforeFullscreen=document.body.classList.contains('mix-focus');await request.call(document.documentElement);focusForPhone();}
      else{focusForPhone();this.toast('Ovaj pregledač nema pravi fullscreen. Uključen je FOKUS ARENE.');this.g.e.stage.scrollIntoView({block:'center'});}}
      catch{focusForPhone();this.toast('Fullscreen nije dozvoljen. FOKUS ARENE ostaje dostupan.');}};
    const syncFull=()=>{const on=!!(document.fullscreenElement||document.webkitFullscreenElement);full.textContent=on?'IZAĐI IZ CELOG EKRANA':'CEO EKRAN';full.setAttribute('aria-pressed',String(on));if(!on&&!focusBeforeFullscreen){document.body.classList.remove('mix-focus');focus.textContent='FOKUS ARENE';focus.setAttribute('aria-pressed','false');}};
    document.addEventListener('fullscreenchange',syncFull);document.addEventListener('webkitfullscreenchange',syncFull);
    const voice=document.createElement('button');voice.id='mixVoice';voice.type='button';voice.textContent='GLAS ON';voice.setAttribute('aria-pressed','true');document.querySelector('.combo-console').append(voice);
    const availableVoice='speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
    if(availableVoice){const refreshVoiceStatus=()=>{const voices=window.speechSynthesis.getVoices();voice.title=voices.length?'Govorne najave koriste glasove dostupne na uređaju.':'Pregledač još nije prijavio glasove; govorne najave možda nisu dostupne.';};refreshVoiceStatus();window.speechSynthesis.addEventListener?.('voiceschanged',refreshVoiceStatus);}
    if(!availableVoice){this.voiceEnabled=false;voice.textContent='GLAS NEDOSTUPAN';voice.disabled=true;voice.setAttribute('aria-pressed','false');}
    voice.onclick=()=>{this.voiceEnabled=!this.voiceEnabled;voice.textContent=this.voiceEnabled?'GLAS ON':'GLAS OFF';voice.setAttribute('aria-pressed',String(this.voiceEnabled));if(!this.voiceEnabled)window.speechSynthesis?.cancel();else this.announce('Combo voice ready',3);};
    this.g.e.sound.addEventListener('click',()=>{if(!this.g.audio.enabled)window.speechSynthesis?.cancel();});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)window.speechSynthesis?.cancel();});
    let resizePending=false;
    new ResizeObserver(()=>{if(resizePending)return;resizePending=true;requestAnimationFrame(()=>{resizePending=false;
      if(document.body.classList.contains('mix-focus')){let chrome=24;const main=document.querySelector('.game-main');const gap=parseFloat(getComputedStyle(main).rowGap)||0;for(const selector of ['.hud','.combo-console','.combo-hud','.status-row']){const el=document.querySelector(selector);const cs=getComputedStyle(el);chrome+=el.getBoundingClientRect().height+(parseFloat(cs.marginTop)||0)+(parseFloat(cs.marginBottom)||0)+gap;}document.documentElement.style.setProperty('--mix-ui-height',Math.ceil(chrome)+'px');}
      const r=this.g.e.stage.getBoundingClientRect();for(const target of this.g.targets.values()){const m=target.size/2+12;target.x=clamp(target.x,m,Math.max(m,r.width-m));target.y=clamp(target.y,m,Math.max(m,r.height-m));target.element.style.left=target.x+'px';target.element.style.top=target.y+'px';}});}).observe(this.g.e.stage);
    const panel=document.createElement('section');panel.id='mixWorkshop';panel.className='mix-workshop';
    panel.innerHTML=`<div class="workshop-heading"><div><small>WHR / RADIONICA</small><h2>Svaka meta. Svaka zamka.</h2><p>Stvarni efekti igre u prostoru za vežbu. Bez upisa rekorda.</p></div><button id="mixEnter" type="button">OTVORI RADIONICU</button></div><div id="mixTools" hidden><div class="workshop-toolbar"><span id="mixLabState">RADIONICA · vreme i životi se obnavljaju</span><button id="mixClean" type="button">OČISTI I RESETUJ</button><button id="mixExit" type="button">NAZAD U IGRU</button></div><h3>POZOVI METU</h3><div class="workshop-targets">${Object.entries(this.labels).map(([k,v])=>`<button type="button" data-spawn="${k}" style="--sample:${this.colors[k]||'#ff5879'}"><i></i>${v}</button>`).join('')}</div><h3>ZAMKE I SMETNJE</h3><div class="workshop-effects"><button data-effect="breach">SYSTEM BREACH</button><button data-effect="mono">GUBITAK BOJE</button><button data-effect="net">MREŽA</button><button data-effect="rush">VREME 1.2×</button><button data-effect="slow">VREME 0.5×</button><button data-effect="rescue">BELI HAKER · ČIŠĆENJE</button></div><h3>COMBO / VIZUELNA PROBA</h3><div class="workshop-effects">${[3,5,10,34,2000].map(n=>`<button data-combo="${n}">${n===2000?'ABRAKADABRA':n+' POGODAKA'}</button>`).join('')}</div><div class="workshop-effects"><button data-scenario="colors">COLOR TRINITY</button><button data-scenario="danger">POLJE PRETNJI</button><button data-scenario="void">ZEČEVI + CRNA RUPA</button></div><p id="mixLabNote" role="status">Pozovi metu i klikni je u areni. Crna rupa se posmatra.</p></div>`;
    document.getElementById('comboBanner').parentElement.insertAdjacentElement('afterend',panel);
    document.getElementById('mixEnter').onclick=()=>this.enterWorkshop();
    document.getElementById('mixClean').onclick=()=>{this.enterWorkshop();this.note('Radionica je očišćena. Izaberi novu probu.');};
    document.getElementById('mixExit').onclick=()=>{this.workshop=false;this.g.backToLobby();this.labUI();};
    panel.querySelectorAll('[data-spawn]').forEach(b=>b.onclick=()=>this.spawn(b.dataset.spawn));
    panel.querySelectorAll('[data-effect]').forEach(b=>b.onclick=()=>this.effect(b.dataset.effect));
    panel.querySelectorAll('[data-combo]').forEach(b=>b.onclick=()=>{const n=Number(b.dataset.combo);this.celebrate(this.title(n),'VIZUELNA PROBA · bez poena i promene niza',n);});
    panel.querySelectorAll('[data-scenario]').forEach(b=>b.onclick=()=>{this.enterWorkshop();const names=b.dataset.scenario==='colors'?['rabbit','golden','freeze']:b.dataset.scenario==='danger'?['redrabbit','decoy','net','hacker']:['rabbit','rabbit','blackhole'];names.forEach(t=>this.spawn(t));});
    document.addEventListener('pointerdown',e=>{const b=e.target.closest('button');if(!b||b.disabled||e.target.closest('.target'))return;b.classList.remove('mix-ui-click');void b.offsetWidth;b.classList.add('mix-ui-click');this.later(()=>b.classList.remove('mix-ui-click'),400);});
  }
  wrap() {
    const g=this.g, d=this;
    const wrap=(name,fn)=>{const original=g[name].bind(g);g[name]=(...args)=>fn(original,...args);};
    wrap('hit',(original,id,type,button,x,y)=>{
      if(g.isTutorial||g.state!=='playing'||!g.targets.has(id))return original(id,type,button,x,y);
      const good=d.good.has(type);d.tick(performance.now());
      if(d.workshop){g.lives=CONFIG.maxLives;g.timeLeft=9999;}
      if(good) {d.chain++;d.best=Math.max(d.best,d.chain);if(d.chain===10||d.chain%34===0)d.activate();}
      else d.breakChain();
      const before=g.score, bonus=d.active;
      d.milestone=good&&(d.chain===3||d.chain===5||d.chain===10||d.chain%34===0||d.chain===2000);
      const oldLevelSound=g.audio.level; if(d.milestone)g.audio.level=()=>{};
      try{original(id,type,button,x,y);}finally{g.audio.level=oldLevelSound;}
      if(good){if(bonus)g.score+=Math.max(0,g.score-before);d.history.push(type);d.history=d.history.slice(-3);d.pulse(x,y,d.colors[type]);
        if(d.milestone)d.celebrate(d.title(d.chain),`NIZ ${d.chain} · ${d.active?'2× POENI':'REFLEX FLOW'}`,d.chain);
        if(d.history.length===3&&new Set(d.history).size===3){const award=250*(d.active?2:1);g.score+=award;d.magic++;d.history=[];d.toast(`ENIGMA COMBO · 3 BOJE · +${award}`);if(g.audio.enabled){g.audio.tone(880,.10,'sine',1320);d.later(()=>{if(g.audio.enabled)g.audio.tone(1320,.16,'sine',1760);},85);}d.pulse(x,y,'#e99bff',true);}
      }
      if(d.active)g.music?.setIntensity(10);g.update();d.render();
      if(d.workshop)d.note(`${d.labels[type]||type} · ${good?'pogodak':'aktivirana pretnja'} · niz ${d.chain}`);
    });
    wrap('miss',(original,id)=>{if(g.state==='playing'&&!g.isTutorial&&g.targets.get(id)?.type==='rabbit')d.breakChain();if(d.workshop){g.lives=CONFIG.maxLives;g.timeLeft=9999;}original(id);d.render();});
    wrap('emptyTap',original=>{if(g.state!=='playing'||g.isTutorial)return;d.breakChain();original();});
    wrap('loop',(original,time)=>{if(g.state==='playing'){if(d.workshop){g.timeLeft=9999;g.lives=CONFIG.maxLives;}d.tick(time);}original(time);if(d.workshop)g.e.time.textContent='LAB';});
    wrap('pause',original=>{if(g.state==='playing')d.pauseAt=performance.now();window.speechSynthesis?.cancel();original();});
    wrap('resume',original=>{if(g.state==='paused'&&d.pauseAt&&d.active)d.until+=performance.now()-d.pauseAt;d.pauseAt=0;original();if(d.workshop){['goodSpawnTimer','hazardSpawnTimer','hackerSpawnTimer','heroSpawnTimer','blackHoleSpawnTimer'].forEach(k=>clearTimeout(g[k]));}});
    wrap('levelUp',original=>{original();if(d.active)g.music?.setIntensity(10);});
    wrap('reset',original=>{original();d.clear();});
    wrap('finish',original=>{if(d.workshop){g.lives=CONFIG.maxLives;g.timeLeft=9999;return;}d.stop();original();d.toast(`PARTIJA ZAVRŠENA · NAJBOLJI NIZ ${d.best} · COLOR COMBO ${d.magic}`);});
    wrap('backToLobby',original=>{d.workshop=false;original();d.labUI();});
  }
  title(n) { return n>=2000?'ABRAKADABRA MASTER COMBO':n>=34?'MASTER COMBO':n>=10?'WHITE HAT OVERDRIVE':n>=5?'MEGA COMBO':'SUPER COMBO'; }
  clear() {
    window.speechSynthesis?.cancel();
    for(const id of this.timers)clearTimeout(id);this.timers.clear();this.chain=0;this.best=0;this.magic=0;this.history=[];this.active=false;this.until=0;this.pauseAt=0;
    this.g.e.stage.classList.remove('mix-overdrive','mix-impact');this.g.e.stage.dataset.comboTier='0';
    document.getElementById('comboBanner').classList.remove('is-active');document.getElementById('comboToast').classList.remove('is-active');document.getElementById('comboSparks').replaceChildren();this.render();
  }
  stop(){window.speechSynthesis?.cancel();this.active=false;this.until=0;this.g.e.stage.classList.remove('mix-overdrive');this.g.music?.setIntensity(this.g.level);this.render();}
  activate(){this.active=true;this.until=performance.now()+5000;this.g.e.stage.classList.add('mix-overdrive');this.g.music?.setIntensity(10);}
  breakChain(){this.chain=0;this.history=[];this.render();}
  tick(now){if(this.active&&now>=this.until)this.stop();this.render(now);}
  render(now=performance.now()) {
    document.getElementById('mixChain').textContent=String(this.chain);
    const tier=this.chain>=34?34:this.chain>=10?10:this.chain>=5?5:this.chain>=3?3:0;
    this.g.e.stage.dataset.comboTier=String(tier);
    document.getElementById('mixTier').textContent=tier?this.title(this.chain):'PRVI POGODAK ČEKA TEBE';
    document.getElementById('mixBonus').textContent=this.active?'2× POENI':'1× POENI';
    const remain=this.active?Math.max(0,(this.until-(this.pauseAt||now))/1000):0;
    const next=this.chain<10?10:34*(Math.floor(this.chain/34)+1);
    document.getElementById('mixNext').textContent=this.active?'WHITE HAT OVERDRIVE':`${next-this.chain} DO ${next===10?'OVERDRIVE-A':'MASTER COMBO-A'}`;
    document.getElementById('mixClock').textContent=this.active?`${remain.toFixed(1)} s ${this.pauseAt?'· PAUZA':'· ENERGIJA AKTIVNA'}`:`NAJBOLJI NIZ ${this.best} · COLOR COMBO ${this.magic}`;
    document.getElementById('mixFill').style.width=(this.active?remain/5*100:this.chain<10?this.chain/10*100:(this.chain%34)/34*100)+'%';
    document.querySelector('.combo-hud').classList.toggle('is-overdrive',this.active);
    document.querySelectorAll('#mixColors i').forEach((e,i)=>{e.style.setProperty('--dot',this.colors[this.history[i]]||'#29344f');e.classList.toggle('filled',!!this.history[i]);});
  }
  celebrate(title,sub,n){
    const b=document.getElementById('comboBanner');b.classList.remove('is-active');void b.offsetWidth;
    document.getElementById('mixEyebrow').textContent=n>=2000?'WHR · BEYOND THE LIMIT':n>=34?'WHR · MASTER CLASS':'WHR · COMBO SYSTEM';
    document.getElementById('mixTitle').textContent=title;document.getElementById('mixSubtitle').textContent=sub;b.dataset.rank=String(n);b.classList.add('is-active');
    this.g.music?.duck(320,.45);this.announce(title,n);
    const notes=n>=34?[523,659,784,1047]:n>=10?[440,660,880]:[440,660];
    notes.forEach((freq,i)=>this.later(()=>{if(this.g.audio.enabled)this.g.audio.tone(freq,.12,'triangle',freq*1.02);},i*60));
    if(this.fx!=='calm'&&!matchMedia('(prefers-reduced-motion: reduce)').matches){this.fireworks(n>=34?28:12);}
    this.later(()=>b.classList.remove('is-active'),2400);
  }
  announce(title,rank){
    if(!this.voiceEnabled||!this.g.audio.enabled||!('speechSynthesis' in window)||!('SpeechSynthesisUtterance' in window))return;
    const engine=window.speechSynthesis;engine.cancel();
    const utterance=new SpeechSynthesisUtterance(title.replace('ABRAKADABRA','Abracadabra'));
    const voices=engine.getVoices();const voice=voices.find(v=>v.lang.toLowerCase().startsWith('en')&&v.localService)||voices.find(v=>v.lang.toLowerCase().startsWith('en'));
    if(voice)utterance.voice=voice;utterance.lang='en-US';utterance.rate=rank>=34?.88:.98;utterance.pitch=rank>=34?.78:1.04;utterance.volume=.85;
    utterance.onstart=()=>this.g.music?.duck(2300,.25);
    utterance.onend=()=>this.g.music?.updateMasterVolume();
    utterance.onerror=event=>{if(!['canceled','interrupted'].includes(event.error))document.getElementById('mixVoice').title='Govorni izlaz nije dostupan. Zvučni efekti ostaju aktivni.';this.g.music?.updateMasterVolume();};
    this.currentUtterance=utterance;engine.speak(utterance);
  }
  pulse(x,y,color,magic=false){
    const layer=document.getElementById('comboImpact'),r=document.createElement('i');r.className='mix-hit-ring';r.style.left=x+'px';r.style.top=y+'px';r.style.setProperty('--pulse',color);layer.append(r);this.later(()=>r.remove(),650);
    if(this.fx!=='calm')this.g.particles.burst(x,y,color,magic?24:this.active?14:5);
    if(this.active&&this.fx==='spectacle'&&!matchMedia('(prefers-reduced-motion: reduce)').matches){this.g.e.stage.classList.remove('mix-impact');void this.g.e.stage.offsetWidth;this.g.e.stage.classList.add('mix-impact');}
  }
  fireworks(count){const layer=document.getElementById('comboSparks');while(layer.children.length>45)layer.firstChild.remove();for(let i=0;i<count;i++){const p=document.createElement('i');p.className='mix-spark';p.style.cssText=`left:${i%2?92:8}%;top:${12+Math.random()*60}%;--dx:${(Math.random()-.5)*260}px;--dy:${(Math.random()-.7)*230}px;--delay:${Math.random()*.35}s;--spark:${['#ffd34d','#00f5ff','#e492ff'][i%3]}`;layer.append(p);this.later(()=>p.remove(),1700);}}
  toast(text){const e=document.getElementById('comboToast');e.textContent=text;e.classList.add('is-active');this.later(()=>e.classList.remove('is-active'),2300);}
  labUI(){document.getElementById('mixTools').hidden=!this.workshop;document.getElementById('mixEnter').hidden=this.workshop;document.body.classList.toggle('is-workshop',this.workshop);}
  note(t){document.getElementById('mixLabNote').textContent=t;}
  enterWorkshop(){const g=this.g;g.reset();this.workshop=true;g.isTutorial=false;g.state='playing';g.starting=false;g.lives=CONFIG.maxLives;g.timeLeft=9999;[g.e.startO,g.e.countO,g.e.pauseO,g.e.overO].forEach(e=>g.show(e,false));g.e.tutorialHud.classList.remove('is-visible');g.e.pause.disabled=false;g.last=performance.now();g.update();g.raf=requestAnimationFrame(t=>g.loop(t));g.setStatus('RADIONICA META','normal');this.labUI();this.note('Pozovi metu ili scenario. Ovde se rekordi ne upisuju.');}
  spawn(type){if(!this.workshop)this.enterWorkshop();if(this.g.state==='paused')this.g.resume();if(this.g.targets.size>=12){this.note('Na tabli je 12 meta. Očisti tablu za novu probu.');return;}this.g.spawn(type,this.good.has(type)?'good':type==='blackhole'?'blackhole':type==='hacker'?'hacker':'hazard');this.note(`${this.labels[type]} · ${type==='blackhole'?'posmatraj gravitaciju i kretanje':'klikni metu ili posmatraj njen istek'}`);}
  effect(type){if(!this.workshop)this.enterWorkshop();if(this.g.state==='paused')this.g.resume();const g=this.g;({breach:()=>g.applySystemBreach(),mono:()=>g.applyMonochrome(3500),net:()=>g.applyCyberNetOverlay(3500),rush:()=>g.applyTimeDistortion(1.2,4000,'is-time-rush'),slow:()=>g.applyTimeDistortion(.5,4000,'is-time-slow'),rescue:()=>{g.applyAntiCheat(g.e.stage,g.e.stage.clientWidth/2,g.e.stage.clientHeight/2);}})[type]?.();this.note(`PROBA SMETNJE · ${type.toUpperCase()} · OČISTI I RESETUJ uklanja efekte`);}
}

window.addEventListener("DOMContentLoaded", () => {
  try {
    const game = new Game();
    const combo = new ComboDirector(game);
    game.comboDirector = combo;
  } catch (error) {
    console.error(error);
    alert("Igra nije mogla da se pokrene. Proveri da li su index.html, style.css i script.js u istom folderu.");
  }
});
