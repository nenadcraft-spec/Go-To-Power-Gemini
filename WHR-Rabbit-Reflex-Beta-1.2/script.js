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

/* Kenney Voiceover Fighter and Digital Audio, CC0 1.0.
 https://kenney.nl/assets/voiceover-pack https://kenney.nl/assets/digital-audio
 Source mirrors: https://github.com/Boyquotes/kenney-voiceover-for-godot
 https://github.com/Boyquotes/kenney-digital-audio-for-godot
 MP3 derivatives: leading silence trimmed, loudness normalized. */
const WHR_SAMPLE_DATA = {"voiceCombo":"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Zb0c+xHOjHodpVasjOQkd5D+quv39sy3fvbY3pvr9q9ZfybR+t5SQKxmapB1BaKRkEUIJApqj2G57V3CfyyCJ0q9qfD6ipCM8BUwUAxAQAMKDRgFMJDoxaPzHg7MpF2GHDa1MRKglVitnhh3X7o2bxicu//ccPsZ5exo+Cecy+bU9k31ctkl8zmjsIEhOeVlJJGY5nnu8xiO6lMkCZn9Sa/VfVw6NykU/t1y7byrt9hxeSk+STUezyZrZuaDuNVTazc+wsJRcgYH7YUmifkGZf+wI0Eh1x6Y2Eg4TJg8ws+ACGCoYxIWFoAydKM8PTJCkxIOMVHC16YbB5e8a72n//tyxP+DFqXxAg4NmYImPeGJsJswyckAQHREnEAdDApksSxLOCQI5/AYCQYcdk8KFo5g3EdGVAQERWkJAkONksnn+mZPP8WGCzmDhZVs7f+i9f+LFlG16xzV69/GBQ9iBQzLFxenLPeBQUSCBSpPF33LfIFE3QinF3uCHuEStz03PeERLQUTd3uXd0SqmErc980t9ETLJQcLjXmkHD4QYxp4fiY0tatRg5KQJBHs4RA78TvmmJmAQw/ADaAGR9VMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVAwAYVQDnQqIwwyZASiKjcrkcj9QCQHlZJEE+9aYhOHEiU0SJU5pFFzSM+iX/+3DE8oNSjfEIDgV5g1M8YYm2IjlJgpKCsArAU2DPBTQo0KOimxRWQ3IbiK6C8CujfBfCfCngvxXQn5P6biKyG8G4iuAvAroN4L4V4U+K6K6Edkdib03xs3//ncO/FUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//tyxKgDzrBZFKwwyMgAADSAAAAEVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVU=","voiceBreak":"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DsgqEo1ESsiIO41NnLIH0N5gwzDL5MKBtR9QM4ldMFASYFBxi4pmHgkGDlKEyqABUEJHgUBJgJGSB1EDAUABUFixDMNiEw+LA4Ir8ZlD0itQzfpJd3vGRDlCSFMT6pvtrX3aZrnatlTVtTTUstTFa7Tuq+pX0WhWVTuwqtfO9Nvtm2pR6NxrNf5r9xSq3NjsNVqtFL3MHRGZlfCJhWXqvNUC0hTNBiksKzhBEYh88aBJYiGeFIzGlVBu4g6D3afcHFJapfIKDmSkw4o86ZddzGvNnVvshwkYcMDxkIQAWCUa//twxPEDUiXjCi2I18IivGFBsJr4B4Sbagt7w7W7+/tWpyBSqiKZ3meu7r+1HXvIcvJt7OVZSpsyLR/a6tQpmLzkY7nVJVXm+hU2a8vfsH1W//L91L1c5wjS//y9tlSOSWlK12JlXJInoHERIZGUBdUvNJrq5aBZ/xogDmrcxc2ASKHGYYKBQbFRoRDKkG2GQgOB0PHPLtL8L9g4ACggPHSWAWIQUiq/AQSns/TuzcOReOUPZyNxuOR2VS2TxSX0ESh2LSCNxCSxqKyALAAsURWMCxYgSSUmQPOJIpkDyjVhiBMQWSRDkCYk6UjCZhdLQJoFnEVqgs6VqTgTKSKcFnYtZiZj2pNAq+itCyplKD4estOC2RWhbVNoWUW3i4LadhbnSuE0C4rLVbPsQmgSTCdInChZ4rdo+v/7csT2AxOp3wYOFXfCPzvhibEm+IQS1RDLyHAcpjIOjcvP267h8JAyISnIwVgyCMDKgAAYwuIToBE11uMWYKu4kJnnQj00qlCcxumEfCHqh2JbUMGDo5MrBQaDq1Qy5Y5MoYE4lESrVJTBNURYJKDktP6KyoicqqKqVFVr+XWKxFn/bVO2KZVQasSxf/5pLQOWK0zBNKInTKiJQ1Xf9/SlYiy1NCz////lakxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq//twxPIDG4nVBC2Zm4ngjh9Jh4zhqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqg==","hit":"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dvessLWDXPcjM9UdpqUXzVW3Yq2zjvV5zcaBRH4hjQ6dZEJ80zUZPxLnnn7quNiSbDe6q4Xasynsm1LSmGH2rQNhN0STM3+dN1m360iXT59N5enD/Lg7W6Cf/9Yl5ALwHIA2QB4JyNUANAAHsJoXS2RZAupmCyweTXc4edJlrp2hWQeLmwlei4so4VsZZTjKokf+NHCgWDgRwi62uY12qK1ZVpqnSuqxlwvUcjuT6aCNuDs3Nn1qNDyics/8+l87oJUltRQ2OKfl/5UW//1l0oj6ClAAmECF6Bs6UIg2GYZpatLSxq1nzuHbFrmX81vL8qtnXcqW//twxMCDTzmHFKyttcHhsOKFhbZ4mq1qbbbD26mx3TzsXDv1SwxH0UgNFBLhYrLUVc16lThtHXQ627Wy1bc7c63craM53R0ac2WlJz4VKQPDuNqJzb+R2nf3oReYG7CTZasbG36tfvQs4/tJJvf/zam/8UpSIPsqUkASq0Zg9ZfK0ExBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqoAIARgAAfSON5HYlVr2L8SvXtfCjVr/aN8ZtbdaWrqtUOWvWKlaKuDuYZrFYUoYNIE4NRg/m6aYc2GVGuGmphpFUb/i11pilpmZv/7csTZAk4RhRapIbPCKbFiBYW++LJFWmlNbkGpYCpsC1xat/xYqbKmlOOFiSiDzYZnFViRU2BYPsWUyqg1rqCraQWFle02dwmQ7UGiC9CSmYW8OU3kKexIwUFfCO+LTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//twxLeD0n2S+yeh98gAADSAAAAEVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVQ==","gold":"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","freeze":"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rV636TUf7adD/m/Rg7PVUAADEb6ABGpMy4t62xgYJmoWCcsAYsD1KyULJVMhIRG/LDpuUPrCTCYVkUbqUL+r5V/rGI2H+fFOHmmg6QpKwocg5d//TwdR2Q/+tBbsQzq1CA3azTNVVdmMxUPRUJRNXi5yKhrK8quYtKnmKnWyvIgKlf+T/4qQYCFkgACjJVAN0iskZ+n4ShSYWQuYyBqoo4iKV2Ql//twxEsAT02BN44gVkn2sOa115YZpGrrFpO6gMwCAyLKx+8fvSxf5t1wUtvA3lVnD/8LJ/b7kdkVM9NWSsahUOomVB5RdWHKZB5SsRhwnQyLce1UaaOQiFKxCmM45mM+zoiu7GK1JmNaiqzUbxLbvXFYwTAFB+csAAUVJ0AAAS+rAaV7KBgOOcszrylJN8QCBpyy8FAUMORe05cATZqMO7oGA28sj8ZuZlDHb9QsTv9vscSfaguvO1JHElLZI0XPMy0UDi0bms8pa0TNBaVq+dc7RPo5mtlOyCClIP1sgs4zVfqQR9Ktq2X1Vtqer5sPYmGzgAAAAA3RpRoEgEAAAAF7DEJ3SqMFJlX5h48H228VAweMOBgcWnImKQiMwME3HCwImgCAU+HsTZJQS4GORJyeVe65B4cRB//7csRhAA+FgzW1toALvjKltzmAAF0h1fNakNJ7yQ9jm1yMNMhuw+fJfO0LWoS6tl5Y3I4vDFegv08olllt5Nexl9hnERh+H5i3UjcxL7sJeCez3ahuJQxCWBxJ5p5pvI/Wj8D5UtNbubnrcpi8gpq8kqyv4m+sqxpMpRMwZzlJSWd143YlVPOWok/sjwqRWV36GHMJDIJ63nJ7szhZ7O2rfKG9W/6krzgDvNY1XfeNdd3/ik5T6uxu3e3VsU2aAAAIBAQAAEAYNQyrka/zudkMbnRuNX/NSlQKEOUuz/gp8d6bGW5f44qNlFM2yhUqm//wSJMGUISIcAh2ahp2v//MgPSMQuMCOYfKpdqU3v//8WIggGjSgKQKQ2hrXa1aNf///iAG6KdI6EjxZZN2NY8rVZbz////3GSp//twxD2AGTVxIJnNAAAAADSDgAAEL2JEoFKZpfMjVDvCGt/v/rf/////ggCtBOpW5jyVrCVqI9QEitW7jul1Vs5Y8///////1kv0g6shhqXzdUekjUVHVsf/yqrhTfjW+tDU7UxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVQ==","bad":"SUQzBAAAAAAAIlRTU0UAAAAOAAADTGF2ZjYxLjcuMTAzAAAAAAAAAAAAAAD/+3DAAAAAAAAAAAAAAAAAAAAAAABJbmZvAAAADwAAABoAACEPABISEhwcHBwlJSUlLy8vLzg4ODhCQkJCS0tLVVVVVV5eXl5oaGhocXFxcXt7e3uEhISOjo6Ol5eXl6GhoaGqqqqqtLS0tL29vb3Hx8fQ0NDQ2tra2uPj4+Pt7e3t9vb29v///wAAAABMYXZjNjEuMTkAAAAAAAAAAAAAAAAkA3EAAAAAAAAhDxSsT6kAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//twxAAADvBdNBT0gApzKud3OUACATyTkgAHAAAADAGAXA6DrZ3973fsajAwCAIBgUCgUCgkFZOjRo0aNGjQIECBAgQIGGw8PDw8AAAAAAw8PDw8AAAAAAw8PDw8AAAAAAw8PDw8AAAAAAw8PDw8AAAAAAw8PDx4AAAAAjDw8PHgAAAO2Hh7/YABH5jwAQChHHJIJI240gGAgDapEWqP40IBJ8tYgZvBglMcDgeOoEA4OQoWARMMS0piIBmDQQlvFAMOOAemD/C2CdwWGjsNg1SHxIIEYXmFFFmDJCxl4yNkfIKHokVJoWUYMWUjY2MVJuWymRU8kTS1+v5udHNLiBFjNSP6v0Va9X//+YpSkiiUUkv///SWiYpJGSKJdLBeEJ3//XYuwrPFVQAOwxexmdMdjWzjHkwu4//7csQHg9GBhwpd+YAB1TBhAf5JKAbIe+MKPBfjBGw/QyEQCnMF8AmTA2AjQFApRgWoB6YUoBUBQAZMCrBAjAYAAswFADnBwCIiKAOgBpoBGwtBDohA45IfC5PGQ55VR/+QIylswRKRULBmWVk8Ths9isT4s0ZpBv/+T5It///+3/+v///b//1f///XoqAgExNWMeeC1T6pByQx2wD/MSLI9DFfgUwwk8NKMcpGuTCDQKwwK0GCDBAIxYUj43BMFiQzFJQFbBGNTQQNDg8WoEgm8yMEvdFs0Mu73dLz/6zUyLpFWdSRHNairMjYjjQdxN//9ZMmv////////////////7csAPokFTLR8owx+//hMRdI2DDAy9Ezf4GSMDLHDzHGVTQwVsJRMB1ENTEPQKYxbDY6jrwxvDwz//twxBkDz1mE/A/2iQF9sKEB/1AgFME0kBkwyE8xtLwFEEQBEYRgZAyKDFrCGvH39W//6hazT/RD0Q2QXGG/P1f/////7//6v//9L//////y+b1h1AFm4aQ+j+z/pMZbHhT7aSPI3lxNTFBnxMqASUxGCrDrKg/MXAN4wITGzFbABMFgBYwFREwNmBGWA7AUgAGBCibCAG5Il5JIvP/////9AfAviiSf////////////9v//////Q1JgoaM1KjMKrGs/nLTaMmsKdTCW1IkxF8RdMK5Bhzelwlgw9UA6MEGE5TBuwFYwSqTWeWMmjgUFIGAMbMNC2G43Ged//Xt///8oCtyBDmigEev////////6///9f//3///8j+XwNQHE17/1mISJDh93yfSYukC6GD7CxZjtYGwYRf/7csQ9g8ylgv4P8ojBT7BhAf5I2MEnmdvDvBgWwGuFNeYsHhk0VG1DCYwAKknVhqGp8zPf//////j6H2gPP////////////9///////MOeAHo2MWHkRD5tX+MyX0cOMiaR9DESw8gwkg0cM+IEyTCNADk1bLMJewpJHu7BqYWpZA8gl9hSav/6v///6lC5RdjuGB6v//////////////9v///M+4GypL/+oyaFG3PxLIQAVwOdKbTZiGjZmFXcMapALBgvhKmEKD4n4FwDyEF4tVM2i6rf//////6h1HCsN7////////////+3//////ocwA3ipTLC/Ts9e1HSMG6AQzSgCOQwFcJvMrLOmTFPAWswKACuONCzAEoygTMhQBbDm9Wpu//+3//r/0hN4phAhm1df/////+3//twxHODyvGDBA/uZsEssGFB/0Qo/+v///b//VV///8z6QGATkt/9H/QYHJ6umffg1BiJQyQaP8HJmJwjJZmY4o4d/Dpi9IExDMYgUD0QAaYGxpMJJOkv//2////rHUMcTg2v////////////7f/+r///6CrDrA3qNf+hUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVAzJfpJA0G0W/Aw78O9AzIQMaAxeoUqAxG0GwAwI4CSAFAEgMAmABQEAA4X1FeD0S0hTrf//t////WOWViWNv//WjSEFAvRtf///7csS0A8sdhQQP7oaBRrAhAf5MiEG/7cl54D5T+YRNEjmWrixJqq4hCYQ2BJGDUAIhgOAEYTAHZKAGGAGAAwoADOzZ73vP//t///+ggFwDSOEvO///p///Jf////+hTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVPlThOjNgSRo9t6b+NeyFuTudHSEwtcXbMIEAXy6pgd4E0mMYR2BooI5FyUWIrp6SH7f6////GoOan3C8Jciiu3////o/9P/X///R/7f//SfzHQ1m//twxLcDyTWFCguBvQEkkKCCvtAAmVjoR3Y7fEY54ItHpqS0BpAg9KYJ0B7s1MKkBJk7jBEQOKD3v5Ltwd3//q/r//+ozK18uA2EORBOyh/////6P6v/9f+r//7v+tVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVThlFK0xf0IzPjxj3zMnxlY6ftiIMYGAbjCSQSlMkwQIC7UAMJCBalzcwn8b3f//6v///LwTtHk8gm/JoOw2////9P/o/6v////2f/+g/DCg0P/7csS8AAnslwoZ9oABN5MhQz7QAMx2G6zorGDExb8HuP01piTHlxvgwY8CkTLMLNBw2mmDjAOpAABY/CuWP//6/6v//y6MpDjMO9fD4Fwf/////0/1//6v9f//3/9STEFNRTMuMTAwqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqjqqWJIxhATjP+UmuDBSRi05s5PPMX/GhjC5Af5MswhkBCTlMKHCCVtWLsLwl3rb3//X/9X/WO4bjTkmDbR5FGwp/////////9v//+//+mn1/6Yk43//WoEkFs76P/b//6T5LYV0xJwUaOX/R7DE+Br89thxoMmJFLTC//twxLsACZiXDBn2gAE3kqFDPtAAOAEPIwggHcbmYTWAZSyi/fyLD//q/r///KInBLmg7jTj8J3R///////////2//6v8tA0YMh/84iIOC6x/X/UWwKzGRfV//93/XVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTf8Da0xh8hSP/DfYzJvBCg5Q9R0MGYJTzBvwe94gMLQwGYJsD+PTh8m/H///6v///H0VT/KY+Fca5Bz3/////////f///t/+s2BBIbWhq/nWEKBRjT/1ngQcH2d9P/s//t0HwYIfBlW4S2bWAUSmDDEQR6EKaGZqP/7csTPAAwZkwoZ9oABirKhgz8wAECHGE/gGcYMCfBv2QGE0APDd6P8Pncdv/1/1f//l038oDs8vkV//////////////r/qPBHBkE//UiILBlE//UfBDIn1LX////1KTEFNRTMuMTAwqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqo02MyoMRFJIT5PDdgzOcGYNbqMGzFiCNIGg2EZMJxAkX0MDYBmX+7/fvd//////+ooijvyGEo/SHMPf//////////////6z4QWLGr/1uI5C47f+tgb0DSm/////Ue7eZemZYBFppIJY0YteRBny4B4BmOIRIYUEBEJtmCRgwwKACDCFwG0wCoAiz+G//twxM6ADEWTDBn5AAF9MqHDPyAALxgDgAYHAAmeTD5SL9NBjc4affLiS0v+tBtxnxl246Uz/IAJQMGdP//UrMG///////////8tA04mv/qRC3QdhP/1HwKiHZf//101bAeTMXqIYj53wlcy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/0GQ+tReFCA8AGIFaDDZM3SQ47I8tELBFQwyvu3ajFeWyGxe//uZS7L8ud1nnnrWFexh89b/+3LE7IJSBYcAzqZrwlOw38HUy5gzw3vKvZnL+FPfudqW7X///nMrkYlCHmohe+LPOPdE7C0ZORMwejrumdQQk2vBZAubs19yiIvar7mXy6XS4QQnBnS+QU2MD+xsRf/LL52YZgY6jpKHjhdfsRJf4/CoLfziRWD/Bg0BWwQELgSGZJcDBAHII8F7ljVXedl/4pbgvcJu3tYYXO83Kqfkvv4cyw6u91xLWpG6zThxCKJNHLUJn/PoARh7DUBo6Y3qWiasppT9HptKqaeXl0uebGWqdQYraBfaqalkxOoZXL5KoYIw/mQFCGJo499veVf/3OlTOlQkU3Iw+/49ebp/yODfzR84RQurNhTguWAWgZGDTUgwkhQgjixEAJfFYdv2vsV7VjHWr1vD9c/Ovjq33KkryrOtS09evP/7cMTsglHxiwAumkvCTjFgFdNLkL5fcpNXKGrqxN16etL90l2MXrH3LD6NHj8ipZt9ZRJyNZhT9hApuxXhNtfspbIzqr3LP2aS66MynIrld3X21ejXiTCoQoN/YWqSHP//bFs/9jcWWxi+pntn/0JP+oh4+GbOiN2XL4doBlwkIqo5Jao18oEmwYGL/o8J9roYu0BzW2dV3nJfZ9YKg2SxCVxCNxSLyaRxaWy6lhq7NUMxMEzE0Dww4JI1JxpxsCT4PQTUlNaRmST0aVFxcLzUZ6PNYuH1ry83Eq9c62eMdrwtSSMyidrGwWWNdGppiXIs7O1xj5ublT6fu2s95ubNb/6uroQiWMoyKhmk4OmFRSKVJgayywTRVVEWVVVJV00yqrLJStFVUyyqqKoAVqBg0CCp2SN++Tz/+3LE7QJSZYsArq5VwkmxYIXEy6DO64TpQHGAtA8w9BVSz0aKEgZicOjkbLLKwUECdD/Mll/stQ/8may9lBRy/zVZfllqH/kzWfZZHI/JlCyzllpH/q0s+yyGX+y2X+y5fkyhgQkeoWFaQEExWKiqOKN/UL/1ilVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/7cMTsgxUBiQgNGTfJuK1cyYMNYFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVU=","life":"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cbUIaEYNoFRjloHmCwAShFGZAXeIAKDI4D5C4ASqgKAfXbKsdb///HV2gg1R4YCMwQKMwrC4wRH4+CPg2NGgaBQaBJXrfSGfr63/9/KzSyqVhYRjRsDwCAFDPcpVGAAH///+FPem4YYejwCQAzAMAIMBsDcwXgmjFzAIOf/7csQPgdMZESCvA9qKOqEjgeB7UBoXExAAKjBJBfMe4qkwdgbzAeAELpqaMTf+WZ/qbeAVAJMJwEYy9j5BoNpMxy2eEAA5gDhLGIWEgYDYADMRCAUNAFQLax7z///1u5NrQMCINAwBgAQSAAaq5ixg8AJoS3IjdJbww7//rPmVaPrwAQAQgA8VRfSV0mA7////DeGcshtdiQ5gAABGAuA6YHASBh3rcmiGlWYVoQRgTASGBqF4LAAMScmHqXt63Yl8OMHDgBDDPCJM59M8wZwFAMAKsM7MSBwBBgPAJF5YU1mxf5///5ZXaCSvgnaKgUBUL8EAPmFMD8cHxWIsS4YFIAgQAams02Bpy5jl////3k8kaW9igOBf////84r///uSycv0DtqkLrgAAgwDQHTAoBIMHcMcxxh0//twxA4D0sWLGg9m1gJCMaNBj1moT1zCKMYEDoWC5BwPwCAeQeXS61FcoZRG3IVOCAADAPAzMOgQYwploDxvEISmLtRkwWk32XFwcT////////1ImpsVSSFhDBQGBABYGI0IgGMsLgGKlUAHitmIGKMGwGDAD4GAkAwWEh8QuUyNTZH//////////NH//IH///3JymzqP+wxCWYCHGpgWAeGDKG6YwzTBp8oiGASEuYB4FQMADU2QAtahmtdmIbawpmWoMAcBMwKAZDDZDtNIA/EwxAMgwBNtJfO6dqfMzR////////9lmBNjoFJg3kABA+BhUDGA0EwDFCakDs+dADIaCECwOAveJwGmRAnzND////////9BD+Um/0GyAm9///5u5R8u02bsNzS0EYBJgGAPGEWuUcKBf/7csQMg1BRjRwPAtqCZ7DixY9ZqOxibAtmCiBIYDgBoCASQAq6cWe3bjENtIUrBgBBgIgTmCYHya44JhMM0GAeoVL1daKz3Nb/////9nPFskROYGBAIIGHQDoGChM4GesGgDQZwyMLNIETJkt2/////////ctf0Wmn5YPZkfFTUWVinksuhd6DYYR7RUMqzl4wLwUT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KkAXOpEwnOx/npCaxbrPTI5fNmsQLJoh08YVmK1ExqVI8MdFG8GS34oQoHnjMBssaUIG+tsfRChwvFa4tcnFZY/lBERmPhRoTZUd8wCElWAbAaSAqypgwjSJczOwLCIAQGg0TGiySz0jQDCpaC18iIvMo8hc88Ij9H5NsUjd/yFlnqkMe0t3annp+NOyopa7qE3bsxnzN8kP/KmiZD//wq//8wKWEm3M6sKkZCJTpDhY/0KR/38XyqGhaTJsi+UKpGv//RM6ZY6Jfx2h71YovVHGUKH/++qHf/20VKADAgEDOAOjjOk0VahsSN4T20J8rnKSZXRrPWKNvPxdhUNW//tyxOsCUbmNEyy9IEJgMaGBlKr4GBe8c+1KRC2ysuz/V/9ZFLVUMkWoc/pNcUsxWRIkT0Ur9kLrxZqcHx88zcl/6RIWf63LIXsgMBomRTyUY/1aREJv6RJ5KtjzgmAUDJLFgUkv//oiZKgiSracDRFr7qrZjdFxUJPiFKrf/rVuQr/5P0uMykxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqoR4xzpcT+Y3ByIlhgo0q2NOKTmCQkgOBSxpLZbZ9EKATEKBqOXFJ7NJwRUitmtz+SsGlaurvMaVg1qEqgJlclbJEkfQlm2USH/+3DE6oARsY0ELD0iQlOxnuD0vvhJJNRtncRFV3bFZOBohXZrUKTUY3i1wmShYuvBtkiXMoptKwlsZKllGv/dbloREjDKgmEKBlpVgmVyKTJEu6WSQkQLCMWNRqpKjkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq//tyxLYD0kGMzAeZJ8gAADSAAAAEqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqo=","level":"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VVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUBFrCoqKgMEDBkf////+qIv1RL3GkIWBUHg8RoJwurSqdf+rqtzclFZNOG/7FZVNT/+3LE7gLTPYjmp7adGk8xG0D0z4ibD2URCWOLoJ5uequpsNISIZOqJpLqLqLzyXytissnCcNzf/uSjJCWLLsPzY////+tnzKrlChxbRXgtIS4KEIuQQy0Yq3j9sgXVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/7cMSqg885kKJBJftIAAA0gAAABFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/+3LEbQPAAAGkAAAAIAAANIAAAARVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVQ==","click":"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","over":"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DRb/lsOyjMVpiZX5kXNTnvWj6hrEv//phnJEhehdcDVQnIi7gYFQQB6AGDAHoOyaAUA0c0kBkhaFk2Vj6k0W//tyxOmDUqWHCC6aS8JNsOEB40eQdbJmC2Oqc4eUkmtzZ2RdtTO1FbzTesvutzQc0XxYGGxEpS9svHyTryZLKyfDak00kvHhh25U18dtcAqTI/lUaGvTCYWIxG7u872YNPB1ZPOpk8xpplZb/0C4Thwkm//Yh4swhwx4pcAQFziLk+UCKEUIOT5fTgBmGXAAEgQACTC4UOrBcyQMQC0BdgtogHAQy46w672JrvXe19ymUYWMrz88JAgCAYGAkCIIglmYliOJZLO15+WDxxRRk7h4qUo4sYcohFuE/X3fvDdylJmZvJxnd1IGFi+NfCvXx+vctSudM59OpRhYwxe8ad9+94YFsDuzt9nKdTHFmr/fhfbve9GGMn5mZmZylKc+3eb3vnLNyKbXesZiwdwsjiXPR3rXW16+8zP/+3DE54NR5YcKTq5VwkKyoYFjQ5i3scHjgA8oYAzExTPl0AACUuoDx880JQhCECQEhKEoyOTExMTExMT0iSJEiQVVVU/0clVHESJGZmZmqJEqKBX/8IJBQUFBQoKCjv/gUFApMFBQbgUd//8I6KCgoKFBQUN83//8QU2MFBQUFCv/+Ygv/zQUd/grA38QWkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqhSWLoDZlEhWWTSXhOE6rGkJEIRobEBRHDc3//HskxCIg+HhoPlCNA27c//+xWVVWTSTUXUXTUnko1cC//tyxOmAVm2vFy5hg0HUjuPlhhixP9rFCggaOMyyVDVgoIHUMms/MmUMFBAwoIGEdHlsqGRqzBQVllks/7JZZZYztef7k07XlGnHGnFlFlHmFHkA4SDCQIWeYW0QMH1MQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/+3DEsAPQlaaiBIzeyAAANIAAAARVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV","breach":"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QNYp5i3H6K7MI1JiJdv2TQFQpBIK29AbcTIRSsgEeehskPllleNhhFvRNZYZerv4XErSETMov+csRI8//TQGoCoMnEbPZTMkzKJVxzoVtSRu6y5Cx2kQaa/SPq6MwLD9tBAjAbC8oFPwbWizKgwFNIy2IwtknEERoOVE3/QV8LIa4QAEETpDXCKs1YFK5jZM//twxOmA0PmNFw2ZLcJfMaKhvCQgwpzj7MtHCT8i+ITskkzSl1M7fJB6Aia+NFTBbGr2qg1Nuyj4bmiTVKKOZkqBYsVRa9TGf/1q6eLXhpgatRXz5Tm6tc/EL5RxR0VKjvYeo1jha+JqRayR0f8MpNepQKqPeHRETEFNRTMuMTAwqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqoQDB0+PLeoqsFsbdJYZnMOwzLZqGn+f5/ozUpqamppVTSrHGaf4KJEtc5KjiSXk0BBW/uChJGnmZIkZNp5NIzLy5EiROSfDsruRROJEiMwSS7VX//7csTrghRdjRKtpVXBzC0hmPMhONUSLROJYxyRJI0JZtav/M1W65pFRKK/eTQkpCKWEUpek0WoYxz/3ZCS0iRIpRgFjSFnAqSvPZ7EWVO4lDVYK5UNYldLBXEQNYNVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//twxLwD041k8CwZNcAAADSAAAAEVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVQ==","void":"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","hero":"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p4RZreDidfyfmdxnneetf567fsiZ1v+B/5yt+4KXhu977kmIfuEOcqxzR2HjfFR0dU3aeIwIDhGFkELs9aIhRLASHP9Y5cmAhtL6J5MxlYs8qewOxE6Cio3kzuQrurDVlOn4krWv4XO9tfq1yLvkS6kmfaf38OfvWdn5atp+YnszzseWP/+z/CSO8rfzTvzFuiWluTn7/eBofjaz8piWxclP2KSVwArggQhxfRbThUxclF4z5JyJqkjZokSXISrkTcMBh5Bygo0iREEqmq3liSjubIzyxqSvjTxYXHCrPQy71SoHk/t1fbSaVcNMbcmqpsHarMyV//twxKCDTwmLEqykwIHcMWJFhhhIay0C1QUT+Mvxhdf/EqPH7t63WPOGi1CWxN/Qt+j0MOcTeGL+xPiEI3h9RAFkYiJl0JKrWrGqzpLKAieHDkFo5mlf/Jq/hmFhayrkOQWjvWBofXAs0mjBaLWVXYo2mn5FRiNqq612sOvwvtO1wqowsLPVsxQNr/rw6D6f/gWFg+bJN8p1yVWQeAWPN/EIGo77WinEoQ+HR3ICIfU640AURUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVAI4gjxFD0rhbi23WUDX4SPKmEqvN/yjXUSNhKY37/Jxcb28ts05pVqqWdv/7csS6gk9tiwgnmQvB1rFfFJGgsKeNltIijFo0+f//Xa8o21V5bZOanynzfTqJFxXl8p/6NKKtnbcrvTxU92Z2eNmi7VUs/k449SU0acJA0EnUkRFAZZRZiY0kaVCyTEFNRTMuMTAwqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq//twxKgDzpWOyqeEyMgAADSAAAAEqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqg==","start":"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bas9809iUnGqPGvSk5v6iD1otX8yNnY0IwSoCyEWJx8JB7uFsG/jGMkf+ssVfgiJAfSgrZ91IE5L6lirT2536oWYVjYymiLB0vidVvI/zpsLYcRiaIIn1vddu8wrWm9mZTP9aCalpJ6ndlumtF3ppJooqc6Yv01nq03paFS1pspTJK3a32PnDf+sp/1OO0JUCmD+KL0AAsWAANgNJLMLLEOZnElQoJKMwhRpOZPT9Q1tOmI+jPt5i7ewa4xuV6+he/fWt8Rr1rmE+fU8m/6sTc2wXrqJRDKl32S9SlahSsF21ZW+iiQEpTfCiQrFFMUUThTpUv0d//twxKoAT8GHIy4ZrYHSsOShkbZY70eus4xm3yopJf6xfX+qLMnhOROTVQQ5Lwq70+fJ6aMxP0NiNbje0KNl7TeCqmimKOa5KYW+pqLjk2O2Yo6mKPIAVNN9inN+G/hoO2sk35Nj4v1qag78pxVAbHLX/B6WsJ0Si39K3nZG07/xfqHoNr4NrROya1/w5J8RPVseIwB1N/3S08SR2gikVkxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUEBumYh6oc3TlFhSXpvVqvm1tgR5o1bVkxfVq4zjOabrauMySXmtW2cS5puv/7csTCgk7lhx0HibzB07BhwPQuedqwm1uaodLpZZHI//+WOTX1ax5ahq1lkcjL//81YGDR/+Wz//yNZZZHJlllqGrUvrWWkKxUsMh9A26XisndRkqkmkmnB8QmmhZtTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//twxKiDzrmU5CeNPQgAADSAAAAEVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVQ==","super":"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","mega":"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a4UYpVEEjAqQaC1Ci7VQ1DmpS7c2zZuT1VYLSbphDIpGPH/JQ4+R/F3ZxUF+WYTR1jaKgzKKuKeYe/S0r3kWHY4kUqg6xY0Vb8WdrGWVAtULsWNWmvy12S8QREFBI7J+MZcbRUHViWBP8D+NR9D/xVQdFLGnCuLVPH0FHdXU4JGQqiAiK0EyADMTEqgcR1THHFlOlBcG2Vva41sNKLV23sep2LU9HVqtmvptVVbJsQuY0i3mq9f17TUkq0LZ6q5RlLZWRONAiRyy+XgM9V/jzBwVnEr5pW+X5JK1dsAha+bhqBHPvS/Yd/ylit/4N6CvhIKBJUwG//twxLUDTkWPEiykwAHksWIFhKAZIQNNT12nu2qburOeNFqtS5U3QajKZAnjM9zIa1ZFIc0ZcNw/ToOqTGyiNV/xKRn3g7MpalqM+TXKjZ7ocikUw50m7USTWieccuCSPp2JbwaO4NnpWi522IfZxE1O1qGZOSY6aUN3fFzUJEL+5wgT3tNbRNaNrMAbtTQQzTExIjF5Z2bfl9bf80yqNhlCUACUeQu9TZpqDX/WlG0KRN0zP8ZWqwi2kLdSResYntZdNW/kkZuSJYmZOXv9AS4jrHcfJIcQc6mw+hzT5qtJh7JycfnD5UMFMBzHW8qHKrOD2Kz38xIgwSXYvHyRH415JGzt9Y1DcaJrcaAQop2dSmTUtxYAGovomKAMFAAWDI0NE81esufWYTSInJjSRcUcaZaNaROKuP/7csTRA89JiQwMJMJB8TGfQYGuONz//xqbmlUl55WsrLulW5K4ahWSnkr+xqtyV1rKyyajbLStT3/brf7rWUSrBpCQnC6A+hWuGfYyVSTSSuG59VWSnDY1sZVubGUVlU1HsyvN/utyV1vvGlUpuluSjVw3IrJoD5KKgqDwwTmUURLZtUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//twxOgCUb2S6g0lrYIuspllgyTxVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVQ==","overdrive":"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","master":"SUQzBAAAAAAAIlRTU0UAAAAOAAADTGF2ZjYxLjcuMTAzAAAAAAAAAAAAAAD/+3DAAAAAAAAAAAAAAAAAAAAAAABJbmZvAAAADwAAABcAAB1jABUVFRUfHx8fKioqKio1NTU1Pz8/P0pKSkpKVVVVVV9fX19qampqanV1dXV/f39/ioqKioqVlZWVoKCgoKqqqqqqtbW1tb+/v7/KysrKytXV1dXf39/f6urq6ur19fX1/////wAAAABMYXZjNjEuMTkAAAAAAAAAAAAAAAAkA48AAAAAAAAdY3J44fkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//twxAAACiCpUVQygAMKK2fXOVAAgAAANAAzZPd3fCAYuIVAxaAGAYBh86BwUUOBwmf+pz+c5/8hGyEznO6HEw+d5GEwAAgcOA+OB8P9QIBiCH+/lAxwfB8H+UDEEKwf+H+UBA5uCAAAAALmrCRqt/AKBAqFH2BoC0KAE027zH5KNQQhqZtlYkQIAxMAQMUiQXKHtnRjwMelkDDAfLgGEDmBlsAitgDC+AFRxkhkifHNGsU0s9xlRqC3iAw76S1t8MaivgHAEB4SBtiEwAtaBeKAePyVC1AGRymBrtDhfQLfhNwWjCMwolANEoALDCbU6IQnYDiAGAUFo9cPiHWJ1HJE6jcICTRZW3UtH/xlibNSZJ04iZGyRv/f//LrF04XUEzI2MXLpoXV//1Wdks6r1pooAKYBQGJhP/7csQIA9HUuSAd6wACLpdigf35kBBsmI8PiAsETOtE6MHMEIBAhmBAA6BgJAMHFgGADDgRjQQA1AwgAxBQHoGClAgGWeFwGScUwGIEHATACFhINiSOIsQYuot////+tkjIsjKh8IcIDAaCQDC6MIDCmEoDDWKEDFrgwDkITkDJUH0DCaFgAwBQGBMARBx0iySBH0f//deNXBEABJiAQAVEIDAYCCBamA/BVxi96TIYZQDgHJ05mSUZKVmJhpiQAYKIhhoAQkygPEKSa1WGNOA8djyPpipAhDQQRMBCmcxV7pNP56/////////////////////9b5bij9sESvMBQBcwXQRjKxDIMS+5I1PiFxgGAwWArTA+AAT1YVAMxYtXlf//45KJxgAOYWHGRlBmyebHSGBsBH5kYqGi//twxA0D0qC7Eg3/ygJFF2HB6XqYYpwDAmGKEYYJAFoKAWR5BQAwYAKtZQwZAFCgDBgFgkmBwXOd7KA5i3hMGDEBiYE4CBgHABlrkwXGnblLl////////////////////vWNmekDnrgHgCjAkAJMJUIkykw3DBWwcOCczMwmQjDAaAlMAsAgBAApjM5psZdZv0m9YsIGQCx0BIQAFmA4AGHBPmFMA8YzYhp+KSam82KeYtwHBhLgVmCUBYYCwERgEgMgQA4AgEmAIAAYCYB5gZAWGEmG2Y7yTRnBRWGHMHeYFoLxgRASge0AIIXDCgSaRJ41///////P94SuGGVlzDADAnMGITkBKhGRt+YeWI+xg+gMmBoAYXTU0a+/kP09jNVAEJi3O6wp4FauvUYABGAFjALBLMFYTP/7csQLg1GVaxovVvbCSy1igZ9ZMIzvasDEkEuMB4CcwDgGDADAHLxoDFrooJDggAQwDQHzA4BaMP8Es2lCOyIQkeAuThZtAs9Zz2r/////XcuEXGYEFwsMAweDQMnAYDcJ7AwLIhSAwj0FiAoAegUABg7ooYfyUMzc8////////rfp//XX0P//WaGTSnzW227ssKHAQUMTVAgAcCBkGGkAEaL+o5pNBUmFABYAggRYB9AWks7rCp9zFvGAQAeYUamJrlmWmICDUYHgDJgJgBFvU6mWv1RVDqv////7omJQHWK4HRgLACAwBghAwYDMAyNgkA5I6KA2xBqAw5gBBECgNOFFGkSxXM1f///////Hx5df+a5i51sz//8oEioCgAAAWAMu+9MxCNvUpimaBgOYcFBpsSHegOZb//twxA4BEpWPHm5UVwJEtmTestACNIGLIAAoCAQqEgACyIPLtSWL+koKMAkM1VJT1s+Ik+DgqgCUBYc5L/S2dSQW/oIaf//+mmXB1i1CdRKQatDLQSCgGU0cBqbKgc0L4NQAIJjIEkSJE0TU+y///5zv/9XIv2OZW5nkbnfSradf/sZqv/nPqgsua9Rwo6FQAAQzzDD9Ukx3XIAW2kIcNxtgPrJnhE+GMViMlg8i0lwrAAFQfRgkTZF1pMxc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OYX06MKycboIsrdm9//7cMSVAg3ZixdJJE/B5TFhxZSYCXfMfRzZB3u+lK3K7XorKznesGUlqC0R6vm9ker6FLqEgwZi80K2D1YaDIAxuU4EIDEBAPKogkqUR5ADmL048nuX1urZTr6+vsnxKgcyDm2KTydnHIqfYKxGjyvc17xF1VreSsNVpSH9OejTrWk/6iidlLlxsO9sVWoJNZb+8TSkv9179C99qOwvePLgLP9dfTb/pTKLPNUXtTKP4tXzTC0KTmogpTUJhZD9CMF47JI8zCyQw5vO/djytlOsQnNeUsVG4bRhNHtq8oidpV9+2w1bEa4oTMKLr4VRanrTBLN0jVfHzTs20qjZ2nAyy3LOEnep9FLco7f3O76j3nObnU6/Rfozf0eNHZ3juNDfhuB6LBVf8FV/xchnHABGKAWsvIzpTpf/+3LEswINeY0XSBhRweIxocWEmBDKIjrLlZVkTgmc0b9NnSpR0oy8NNR8dNaMzCpq1w1801tBUbR1dqg+4baYsVGwLKal1P+sFDxUkVa2tcqr1gaNpWkVGNIqO/55RryTe1JNVu6HQ18CxQdFjuRW5NXEMdJMh2DU34Zfgq1kD5onxrheiYi2mqLco1maM9bmtwV0sRSmi8Zuz9+UAiQCtRKySRsb9dmr/0+G2icttw53zcJJos9kWWidZSa66YnfNc2ESRJJrn9/VzaXiEIfpshg1Nbd9cyZ3GxBU//eOJZyZmdgEJG7atisO25tP77bm1mfrXEMmsXp/VtsB2AKFLq4VAObp/fW2Xpd1cPIekqLXSsqtIkxUnIq3CVPG6YRhHecijWHYkUtJlmTLY6GTKCjkZf/9TxpCf/7cMTTAU7diwwMsMCB1rGgIPMg4BFTqk4bn93V1dXV3UZRWQlip0o27fFZVNSbD2USpZJeG+KIhGixdA27Yyu//kkJEVKqLwnm5/7rckqskvCbmmVk04PyV1v/3JMoipY4uxvZIhCDweEaA25qMrv/YtKlioyURu33JNOAeqF2frFG/hIXI0xBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/+3LE7oPSpZLqB5mRilc0VYDxpahVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVQ==","magic":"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"};
class RecordedFX {
 constructor(owner){this.owner=owner;this.buffers=new Map();this.sources=new Set();this.voice=null;this.version=0;this.stats={played:0,failed:0};this.ready=this.load();}
 async load(){this.owner.init();const ctx=this.owner.ctx;if(!ctx)return false;await Promise.all(Object.entries(WHR_SAMPLE_DATA).map(async([key,data])=>{try{const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0));this.buffers.set(key,await ctx.decodeAudioData(bytes.buffer));}catch{this.stats.failed++;}}));return true;}
 async play(key,{voice=false,rate=1,gain=.65}={}){if(!this.owner.enabled)return;const revision=this.version;if(voice)this.stopVoice();await this.ready;if(revision!==this.version||!this.owner.enabled)return;const ctx=this.owner.ctx,buffer=this.buffers.get(key);if(!ctx||!buffer)return;try{await ctx.resume();if(revision!==this.version||!this.owner.enabled)return;const source=ctx.createBufferSource(),volume=ctx.createGain();source.buffer=buffer;source.playbackRate.value=rate;volume.gain.value=voice?gain*.9:gain*.6;source.connect(volume);volume.connect(ctx.destination);if(voice){this.stopVoice();this.voice=source;}else if(this.sources.size>=6){const oldest=this.sources.values().next().value;oldest.stop();this.sources.delete(oldest);}this.sources.add(source);source.onended=()=>{this.sources.delete(source);source.disconnect();volume.disconnect();if(this.voice===source)this.voice=null;};source.start();this.stats.played++;}catch{this.stats.failed++;}}
 stopVoice(){if(this.voice){try{this.voice.stop();}catch{}this.voice=null;}}
 stopAll(){this.version++;for(const s of this.sources){try{s.stop();}catch{}}this.sources.clear();this.voice=null;}
}

class AudioFX {
  constructor() {
    this.ctx = null;
    this.enabled = localStorage.getItem(CONFIG.soundKey) !== "false";
    this.lobbyMusic = null;

    this.prepareLobbyMusic();
    this.recordings = new RecordedFX(this);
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

  hit(){this.recordings.play('hit');}
  gold(){this.recordings.play('gold');}
  freeze(){this.recordings.play('freeze');}
  red(){this.recordings.play('bad');}
  life(){this.recordings.play('life');}
  bad(){this.recordings.play('bad');}
  level(){this.recordings.play('level');}
  click(){this.recordings.play('click');}
  over(){this.recordings.play('over');}
  blackHacker(){this.recordings.play('breach');}
  blackHole(){this.recordings.play('void');}
  whiteHacker(){this.recordings.play('hero');}
  start(){this.recordings.play('start');}

  toggle() {
    this.enabled = !this.enabled;
    localStorage.setItem(CONFIG.soundKey, String(this.enabled));
    if (this.enabled) this.click();
    else { this.stopLobby(); this.recordings.stopAll(); }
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

  defer(fn, ms) {
    this.pendingActions ??= new Set();
    const id=window.setTimeout(()=>{this.pendingActions.delete(id);fn();},ms);
    this.pendingActions.add(id);return id;
  }

  setEffectTimer(key, fn, ms) {
    this.effectTimers ??= new Map();
    clearTimeout(this[key]);
    const entry={fn,remaining:ms,due:performance.now()+ms};
    this.effectTimers.set(key,entry);
    this[key]=this.defer(()=>{this.effectTimers.delete(key);fn();},ms);
    return this[key];
  }

  reset() {
    this.runRevision=(this.runRevision||0)+1;
    this.starting=false;
    for(const id of this.pendingActions||[])clearTimeout(id);
    this.pendingActions?.clear();this.effectTimers?.clear();
    this.isTutorial=false;
    this.e.tutorialHud.classList.remove('is-visible','is-success','is-error');
    this.e.tutorialHud.setAttribute('aria-hidden','true');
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

    this.reset();
    this.starting = true;
    const revision=this.runRevision;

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
      if (this.state !== "countdown" || revision!==this.runRevision) return;

      this.e.count.textContent = value;
      this.audio.tone(value === "GO" ? 760 : 300 + Number(value) * 60, 0.12, "square", value === "GO" ? 1100 : 500);
      await sleep(value === "GO" ? 500 : 700);
    }

    if(this.state!=="countdown" || revision!==this.runRevision)return;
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
    this.goodSpawnTimer = this.defer(() => {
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
    this.hazardSpawnTimer = this.defer(() => {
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
    this.hackerSpawnTimer = this.defer(() => {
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
    this.heroSpawnTimer = this.defer(() => {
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
    this.blackHoleSpawnTimer = this.defer(() => {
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

    const timerId = this.defer(() => this.miss(id), life);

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
    target.cloneTimerId = this.defer(() => {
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
        this.defer(() => target.element.remove(), 180);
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
    this.defer(() => this.e.stage.classList.remove("is-panic-impact"), 580);

    // Koruptovani HUD brojevi na 2 sekunde
    const symbols = ["#", "&", "$", "%", "@", "!", "*", "?", "X", "0"];
    clearInterval(this.hudCorruptInterval);
    this.hudCorruptInterval = setInterval(() => {
      if(this.state!=="playing")return;
      this.e.score.textContent = Array.from({length: 8}, () => symbols[Math.floor(Math.random()*symbols.length)]).join("");
      this.e.time.textContent = Array.from({length: 4}, () => symbols[Math.floor(Math.random()*symbols.length)]).join("");
      this.e.lives.textContent = `${symbols[Math.floor(Math.random()*symbols.length)]}${symbols[Math.floor(Math.random()*symbols.length)]}/10`;
    }, 80);

    // Stvaranje dodatne Bezbojne zamke na terenu
    this.spawn("decoy", "hazard");

    clearTimeout(this.virusTimer);
    this.virusTimer = this.setEffectTimer("virusTimer", () => {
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
        this.defer(() => this.nextTutorialStep(), 300);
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

        this.defer(() => this.spawnTutorialStep(), 1650);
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
        this.defer(() => this.finish(), 180);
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

    this.defer(() => button.remove(), 230);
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

    this.freezeTimer = this.setEffectTimer("freezeTimer", () => {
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
    this.monoTimer = this.setEffectTimer("monoTimer", () => {
      this.isMonochrome = false;
      this.e.shell.classList.remove("is-monochrome");
    }, duration);
  }

  applyCyberNetOverlay(duration) {
    this.isNetOverlayActive = true;
    this.e.stage.classList.add("is-cyber-netted");
    clearTimeout(this.netOverlayTimer);
    this.netOverlayTimer = this.setEffectTimer("netOverlayTimer", () => {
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
      this.defer(() => target.element.remove(), 580);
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

    this.defer(() => {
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
    this.defer(() => target.element.remove(), 180);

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
    for(const [key,entry] of this.effectTimers||[]){entry.remaining=Math.max(1,entry.due-now);clearTimeout(this[key]);}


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
      if(target.cloneDueAt&&!target.cloneSpent)target.cloneRemaining=Math.max(1,target.cloneDueAt-now);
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
    for(const [key,entry] of [...(this.effectTimers||[])])this.setEffectTimer(key,entry.fn,entry.remaining);
    this.e.pause.disabled = false;
    this.last = now;

    if (this.music) this.music.start();

    for (const [id, target] of this.targets.entries()) {
      const remaining = Math.max(1, target.remaining ?? target.life);
      target.life = remaining;
      target.spawnAt = now;
      target.timerId = this.defer(() => this.miss(id), remaining);
      if (target.type === "blackhole") this.startBlackHoleSystems(id, target);
      if(target.type==="hacker"&&!target.isClone&&!target.cloneSpent)this.startHackerCloneTimer(id,target,target.cloneRemaining||CONFIG.hackerCloneDelay);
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

    this.defer(() => {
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
    this.defer(() => this.e.stage.classList.remove(className), 700);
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
    this.bind(); this.wrap(); this.clear();requestAnimationFrame(()=>this.fitArena());
  }
  later(fn, ms) { const id=setTimeout(()=>{this.timers.delete(id);fn();},ms);this.timers.add(id);return id; }
  bind() {
    document.getElementById('comboFx').onchange=e=>{this.fx=e.target.value;document.body.dataset.comboFx=this.fx;};
    document.getElementById('comboPalette').onchange=e=>{this.palette=e.target.value;document.body.dataset.comboPalette=this.palette;};
    document.getElementById('comboPreview').onclick=()=>this.celebrate('MASTER COMBO','PROBA EFEKTA · rezultat se ne menja',34);
    const settings=document.createElement('button');settings.id='mixSettings';settings.type='button';settings.textContent='PODEŠAVANJA';settings.setAttribute('aria-expanded','false');document.querySelector('.combo-console').append(settings);settings.onclick=()=>{const open=document.body.classList.toggle('mix-settings-open');settings.setAttribute('aria-expanded',String(open));this.fitArena();};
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
    voice.title='Snimljena Kenney najava Combo · CC0';
    voice.onclick=()=>{this.voiceEnabled=!this.voiceEnabled;voice.textContent=this.voiceEnabled?'GLAS ON':'GLAS OFF';voice.setAttribute('aria-pressed',String(this.voiceEnabled));if(!this.voiceEnabled)this.g.audio.recordings.stopVoice();else this.announce('Combo',3);};
    this.g.e.sound.addEventListener('click',()=>{if(!this.g.audio.enabled)this.g.audio.recordings.stopAll();});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.g.audio.recordings.stopAll();});
    let resizePending=false;
    new ResizeObserver(()=>{if(resizePending)return;resizePending=true;requestAnimationFrame(()=>{resizePending=false;
      if(document.body.classList.contains('mix-focus')){let chrome=24;const main=document.querySelector('.game-main');const gap=parseFloat(getComputedStyle(main).rowGap)||0;for(const selector of ['.hud','.combo-console','.combo-hud','.status-row']){const el=document.querySelector(selector);const cs=getComputedStyle(el);chrome+=el.getBoundingClientRect().height+(parseFloat(cs.marginTop)||0)+(parseFloat(cs.marginBottom)||0)+gap;}document.documentElement.style.setProperty('--mix-ui-height',Math.ceil(chrome)+'px');}
      this.fitArena();
      const r=this.g.e.stage.getBoundingClientRect();for(const target of this.g.targets.values()){const m=target.size/2+12;target.x=clamp(target.x,m,Math.max(m,r.width-m));target.y=clamp(target.y,m,Math.max(m,r.height-m));target.element.style.left=target.x+'px';target.element.style.top=target.y+'px';}});}).observe(this.g.e.stage);
    const dockControls=()=>{const bar=document.querySelector('.combo-console');const desktop=matchMedia('(min-width:900px) and (pointer:fine)').matches;if(desktop)document.querySelector('.game-header').insertBefore(bar,document.querySelector('.header-actions'));else document.querySelector('.combo-hud').before(bar);requestAnimationFrame(()=>this.fitArena());};dockControls();window.addEventListener('resize',dockControls);
    window.addEventListener('resize',()=>this.fitArena());window.visualViewport?.addEventListener('resize',()=>this.fitArena());document.fonts.ready.then(()=>this.fitArena());
    const panel=document.createElement('section');panel.id='mixWorkshop';panel.className='mix-workshop';
    panel.innerHTML=`<div class="workshop-heading"><div><small>WHR / RADIONICA</small><h2>Svaka meta. Svaka zamka.</h2><p>Stvarni efekti igre u prostoru za vežbu. Bez upisa rekorda.</p></div><button id="mixEnter" type="button">OTVORI RADIONICU</button></div><div id="mixTools" hidden><div class="workshop-toolbar"><span id="mixLabState">RADIONICA · vreme i životi se obnavljaju</span><button id="mixClean" type="button">OČISTI I RESETUJ</button><button id="mixExit" type="button">NAZAD U IGRU</button></div><h3>POZOVI METU</h3><div class="workshop-targets">${Object.entries(this.labels).map(([k,v])=>`<button type="button" data-spawn="${k}" style="--sample:${this.colors[k]||'#ff5879'}"><i></i>${v}</button>`).join('')}</div><h3>ZAMKE I SMETNJE</h3><div class="workshop-effects"><button data-effect="breach">SYSTEM BREACH</button><button data-effect="mono">GUBITAK BOJE</button><button data-effect="net">MREŽA</button><button data-effect="rush">VREME 1.2×</button><button data-effect="slow">VREME 0.5×</button><button data-effect="rescue">BELI HAKER · ČIŠĆENJE</button></div><h3>COMBO / VIZUELNA PROBA</h3><div class="workshop-effects">${[3,5,10,34,2000].map(n=>`<button data-combo="${n}">${n===2000?'ABRAKADABRA':n+' POGODAKA'}</button>`).join('')}</div><div class="workshop-effects"><button data-scenario="colors">COLOR TRINITY</button><button data-scenario="danger">POLJE PRETNJI</button><button data-scenario="void">ZEČEVI + CRNA RUPA</button></div><p id="mixLabNote" role="status">Pozovi metu i klikni je u areni. Crna rupa se posmatra.</p></div>`;
    document.querySelector('.progress-module').insertAdjacentElement('afterend',panel);
    const lab=document.createElement('button');lab.id='mixLab';lab.type='button';lab.textContent='RADIONICA';document.querySelector('.combo-console').append(lab);lab.onclick=()=>{this.enterWorkshop();this.g.e.stage.scrollIntoView({block:'nearest'});};
    document.getElementById('mixEnter').onclick=()=>this.enterWorkshop();
    document.getElementById('mixClean').onclick=()=>{this.enterWorkshop();this.note('Radionica je očišćena. Izaberi novu probu.');};
    document.getElementById('mixExit').onclick=()=>{this.workshop=false;this.g.backToLobby();this.labUI();};
    panel.querySelectorAll('[data-spawn]').forEach(b=>b.onclick=()=>this.spawn(b.dataset.spawn));
    panel.querySelectorAll('[data-effect]').forEach(b=>b.onclick=()=>this.effect(b.dataset.effect));
    panel.querySelectorAll('[data-combo]').forEach(b=>b.onclick=()=>{const n=Number(b.dataset.combo);this.celebrate(this.title(n),'VIZUELNA PROBA · bez poena i promene niza',n);});
    panel.querySelectorAll('[data-scenario]').forEach(b=>b.onclick=()=>{this.enterWorkshop();const names=b.dataset.scenario==='colors'?['rabbit','golden','freeze']:b.dataset.scenario==='danger'?['redrabbit','decoy','net','hacker']:['rabbit','rabbit','blackhole'];names.forEach(t=>this.spawn(t));});
    const samples=document.createElement('div');samples.className='workshop-effects';samples.innerHTML='<h3>SNIMLJENI COMBO ZVUCI · KENNEY CC0</h3>'+[3,5,10,34].map(n=>`<button type="button" data-listen="${n}">${n} · POSLUŠAJ</button>`).join('');document.getElementById('mixTools').append(samples);samples.querySelectorAll('[data-listen]').forEach(b=>b.onclick=()=>{const n=Number(b.dataset.listen);this.g.audio.recordings.stopAll();this.announce('Combo',n);this.g.audio.recordings.play(n>=34?'master':n>=10?'overdrive':n>=5?'mega':'super');});
    document.addEventListener('pointerdown',e=>{const b=e.target.closest('button');if(!b||b.disabled||e.target.closest('.target'))return;b.classList.remove('mix-ui-click');void b.offsetWidth;b.classList.add('mix-ui-click');this.later(()=>b.classList.remove('mix-ui-click'),400);});
  }
  fitArena() {
    if(!matchMedia('(min-width: 900px) and (pointer: fine)').matches)return;
    const stage=this.g.e.stage, top=stage.getBoundingClientRect().top+scrollY;
    const progress=document.querySelector('.progress-module');
    const bottom=(progress?.getBoundingClientRect().height||24)+24;
    const height=Math.max(160,innerHeight-top-bottom);
    const width=Math.min(stage.parentElement.clientWidth,height*16/9);
    const value=Math.floor(width)+'px';if(stage.style.getPropertyValue('--pc-arena-width')!==value)stage.style.setProperty('--pc-arena-width',value);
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
        if(d.history.length===3&&new Set(d.history).size===3){const award=250*(d.active?2:1);g.score+=award;d.magic++;d.history=[];d.toast(`ENIGMA COMBO · 3 BOJE · +${award}`);g.audio.recordings.play('magic');d.pulse(x,y,'#e99bff',true);}
      }
      if(d.active)g.music?.setIntensity(10);g.update();d.render();
      if(d.workshop)d.note(`${d.labels[type]||type} · ${good?'pogodak':'aktivirana pretnja'} · niz ${d.chain}`);
    });
    wrap('miss',(original,id)=>{if(g.state==='playing'&&!g.isTutorial&&g.targets.get(id)?.type==='rabbit')d.breakChain();if(d.workshop){g.lives=CONFIG.maxLives;g.timeLeft=9999;}original(id);d.render();});
    wrap('emptyTap',original=>{if(g.state!=='playing'||g.isTutorial)return;d.breakChain();original();});
    wrap('loop',(original,time)=>{if(g.state==='playing'){if(d.workshop){g.timeLeft=9999;g.lives=CONFIG.maxLives;}d.tick(time);}original(time);if(d.workshop)g.e.time.textContent='LAB';});
    wrap('pause',original=>{if(g.state==='playing')d.pauseAt=performance.now();this.g.audio.recordings.stopAll();original();});
    wrap('resume',original=>{if(g.state==='paused'&&d.pauseAt&&d.active)d.until+=performance.now()-d.pauseAt;d.pauseAt=0;original();if(d.workshop){['goodSpawnTimer','hazardSpawnTimer','hackerSpawnTimer','heroSpawnTimer','blackHoleSpawnTimer'].forEach(k=>clearTimeout(g[k]));}});
    wrap('levelUp',original=>{original();if(d.active)g.music?.setIntensity(10);});
    wrap('reset',original=>{original();d.clear();});
    wrap('finish',original=>{if(d.workshop){g.lives=CONFIG.maxLives;g.timeLeft=9999;return;}d.stop();original();d.toast(`PARTIJA ZAVRŠENA · NAJBOLJI NIZ ${d.best} · COLOR COMBO ${d.magic}`);});
    wrap('backToLobby',original=>{d.workshop=false;original();d.labUI();});
  }
  title(n) { return n>=2000?'ABRAKADABRA MASTER COMBO':n>=34?'MASTER COMBO':n>=10?'WHITE HAT OVERDRIVE':n>=5?'MEGA COMBO':'SUPER COMBO'; }
  clear() {
    this.g.audio.recordings.stopAll();
    for(const id of this.timers)clearTimeout(id);this.timers.clear();this.chain=0;this.best=0;this.magic=0;this.history=[];this.active=false;this.until=0;this.pauseAt=0;
    this.g.e.stage.classList.remove('mix-overdrive','mix-impact');this.g.e.stage.dataset.comboTier='0';
    document.getElementById('comboBanner').classList.remove('is-active');document.getElementById('comboToast').classList.remove('is-active');document.getElementById('comboSparks').replaceChildren();this.render();
  }
  stop(){this.g.audio.recordings.stopAll();this.active=false;this.until=0;this.g.e.stage.classList.remove('mix-overdrive');this.g.music?.setIntensity(this.g.level);this.render();}
  activate(){this.active=true;this.until=performance.now()+5000;this.g.e.stage.classList.add('mix-overdrive');this.g.music?.setIntensity(10);}
  breakChain(){if(this.chain>=3&&this.voiceEnabled&&this.g.audio.enabled)this.g.audio.recordings.play('voiceBreak',{voice:true,gain:.8});this.chain=0;this.history=[];this.render();}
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
    this.g.audio.recordings.play(n>=34?'master':n>=10?'overdrive':n>=5?'mega':'super');
    if(this.fx!=='calm'&&!matchMedia('(prefers-reduced-motion: reduce)').matches){this.fireworks(n>=34?28:12);}
    this.later(()=>b.classList.remove('is-active'),2400);
  }
  announce(title,rank){
    if(!this.voiceEnabled||!this.g.audio.enabled)return;
    this.g.music?.duck(1500,.22);
    this.g.audio.recordings.play('voiceCombo',{voice:true,rate:rank>=34?.88:1,gain:.9});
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
