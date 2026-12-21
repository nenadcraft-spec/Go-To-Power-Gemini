"use strict";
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
    // SOUND dugme je jedini autoritet za SFX i muziku.
    this.enabled = audioFX
      ? audioFX.enabled
      : browserStorage.get(MusicEngine.KEY) !== "false";
    this.playing = false;

    this.tempo = 132;
    this.stepSeconds = 60 / this.tempo / 4; // 16th note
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
      this.master.gain.value = this.intensityVolume();
      this.master.connect(this.ctx.destination);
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

    const noiseStart = sweepStart;
    const noiseDur = 0.7;
    const bufferSize = Math.floor(ctx.sampleRate * noiseDur);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = "bandpass";
    noiseFilter.frequency.setValueAtTime(1800, noiseStart);
    noiseFilter.Q.value = 0.6;
    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.05, noiseStart);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, noiseStart + noiseDur);
    noise.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(introGain);
    this.introSources.add(noise);
    noise.start(noiseStart);
    noise.stop(noiseStart + noiseDur);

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
        // Izvor je vec zavrsen.
      }
    }

    this.introSources.clear();
  }

  stop() {
    this.playing = false;
    clearTimeout(this.timerId);
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    browserStorage.set(MusicEngine.KEY, String(this.enabled));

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
      1: 0.07,
      2: 0.06,
      3: 0.052,
      4: 0.045,
    }[this.intensity] || 0.06;
  }

  updateMasterVolume(immediate = false) {
    if (!this.master || !this.ctx) return;

    const now = this.ctx.currentTime;
    const volume = this.intensityVolume();

    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setValueAtTime(
      this.master.gain.value,
      now
    );

    if (immediate) {
      this.master.gain.setValueAtTime(volume, now);
    } else {
      this.master.gain.linearRampToValueAtTime(
        volume,
        now + 0.25
      );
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

class AudioFX {
  constructor() {
    this.ctx = null;
    this.enabled = browserStorage.get(CONFIG.soundKey) !== "false";

    this.sampleConfig = {
      normalHit: { src: "./sound/normal-hit.wav", volume: 0.62, cooldown: 70, voices: 3 },
      redRabbit: { src: "./sound/red-rabbit.wav", volume: 0.65, cooldown: 160, voices: 2 },
      trap: { src: "./sound/trap.wav", volume: 0.7, cooldown: 180, voices: 2 },
      extraLife: { src: "./sound/extra-life.wav", volume: 0.82, cooldown: 250, voices: 1 },
      goldenRabbit: { src: "./sound/golden-rabbit.wav", volume: 0.38, cooldown: 200, voices: 2 },
      blackHacker: { src: "./sound/black-hacker.wav", volume: 0.22, cooldown: 300, voices: 1 },
      blackHole: { src: "./sound/black-hole.wav", volume: 0.58, cooldown: 400, voices: 1 },
      whiteHacker: { src: "./sound/white-hacker.wav", volume: 0.72, cooldown: 350, voices: 1 },
      gameStart: { src: "./sound/game-start.wav", volume: 0.4, cooldown: 1000, voices: 1, maxDuration: 3000 },
      levelUp: { src: "./sound/level-up.wav", volume: 0.8, cooldown: 500, voices: 1 },
      gameOver: { src: "./sound/game-over.wav", volume: 1, cooldown: 1000, voices: 1 },
    };

    this.samplePools = new Map();
    this.sampleCursor = new Map();
    this.lastSampleAt = new Map();
    this.lobbyMusic = null;

    this.prepareSamples();
    this.prepareLobbyMusic();
  }

  prepareLobbyMusic() {
    if (typeof Audio === "undefined") return;

    this.lobbyMusic = new Audio("./sound/lobby-music.wav");

    this.lobbyMusic.preload = "auto";
    this.lobbyMusic.loop = true;
    this.lobbyMusic.volume = 0.14;
    this.lobbyMusic.setAttribute("playsinline", "");
  }

  playLobby(volume = 0.14) {
    if (!this.enabled || !this.lobbyMusic) {
      return false;
    }

    this.lobbyMusic.volume = clamp(volume, 0, 1);

    let result;
    try {
      result = this.lobbyMusic.play();
    } catch {
      return false;
    }
    result?.catch?.(() => {
      // Browser ceka prvi korisnicki dodir.
    });

    return true;
  }

  stopLobby() {
    if (!this.lobbyMusic) return;

    this.lobbyMusic.pause();
    try {
      this.lobbyMusic.currentTime = 0;
    } catch {
      // Fajl jos nije ucitan; nema stanja koje treba resetovati.
    }
  }

  prepareSamples() {
    if (typeof Audio === "undefined") return;

    Object.entries(this.sampleConfig).forEach(([name, config]) => {
      const pool = [];
      for (let index = 0; index < config.voices; index++) {
        const sample = new Audio(config.src);
        sample.preload = "auto";
        sample.volume = config.volume;
        sample.setAttribute("playsinline", "");
        pool.push(sample);
      }
      this.samplePools.set(name, pool);
      this.sampleCursor.set(name, 0);
    });
  }

  playSample(name, fallback) {
    if (!this.enabled) return false;

    const config = this.sampleConfig[name];
    const pool = this.samplePools.get(name);

    if (!config || !pool?.length) {
      fallback?.();
      return false;
    }

    const now = performance.now();
    const last = this.lastSampleAt.get(name) || 0;

    if (now - last < config.cooldown) {
      return true;
    }

    this.lastSampleAt.set(name, now);

    const cursor = this.sampleCursor.get(name) || 0;
    const sample = pool[cursor];

    this.sampleCursor.set(name, (cursor + 1) % pool.length);

    sample.pause();
    sample.currentTime = 0;
    sample.volume = config.volume;

    sample._whrPlayId = (sample._whrPlayId || 0) + 1;
    const playId = sample._whrPlayId;
    let result;

    try {
      result = sample.play();
    } catch {
      fallback?.();
      return false;
    }

    if (result?.catch) {
      result.catch(() => {
        if (this.enabled && sample._whrPlayId === playId) {
          fallback?.();
        }
      });
    }

    if (config.maxDuration) {
      setTimeout(() => {
        if (sample._whrPlayId !== playId) return;
        sample.pause();
        sample.currentTime = 0;
      }, config.maxDuration);
    }

    return true;
  }

  stopSamples() {
    for (const pool of this.samplePools.values()) {
      for (const sample of pool) {
        sample._whrPlayId = (sample._whrPlayId || 0) + 1;
        sample.pause();
        sample.currentTime = 0;
      }
    }
  }

  init() {
    if (this.ctx) return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      this.ctx = new AudioContextClass();
    }
  }

  tone(frequency = 440, duration = 0.08, type = "sine", end = frequency) {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }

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

  hit(combo) {
    this.playSample("normalHit", () => {
      this.tone(480 + combo * 24, 0.09, "sine", 820 + combo * 24);
    });
  }

  gold() {
    this.playSample("goldenRabbit", () => {
      [660, 880, 1100].forEach((frequency, index) => {
        setTimeout(() => {
          this.tone(frequency, 0.13, "triangle", frequency * 1.1);
        }, index * 45);
      });
    });
  }

  freeze() {
    [900, 700, 500].forEach((frequency, index) => {
      setTimeout(() => {
        this.tone(frequency, 0.15, "sine", frequency * 0.8);
      }, index * 50);
    });
  }

  red() {
    this.playSample("redRabbit", () => {
      [200, 150, 100].forEach((frequency, index) => {
        setTimeout(() => {
          this.tone(frequency, 0.18, "sawtooth", frequency * 0.6);
        }, index * 60);
      });
    });
  }

  life() {
    this.playSample("extraLife", () => {
      [520, 660, 880, 1040].forEach((frequency, index) => {
        setTimeout(() => {
          this.tone(frequency, 0.14, "triangle", frequency * 1.12);
        }, index * 45);
      });
    });
  }

  bad() {
    this.playSample("trap", () => {
      this.tone(190, 0.24, "sawtooth", 55);
    });
  }

  level() {
    this.playSample("levelUp", () => {
      [440, 554, 659, 880].forEach((frequency, index) => {
        setTimeout(() => {
          this.tone(frequency, 0.16, "sine", frequency * 1.05);
        }, index * 65);
      });
    });
  }

  click() {
    this.tone(500, 0.07, "sine", 720);
  }

  over() {
    this.playSample("gameOver", () => {
      [420, 320, 230, 150].forEach((frequency, index) => {
        setTimeout(() => {
          this.tone(frequency, 0.2, "sawtooth", frequency * 0.7);
        }, index * 90);
      });
    });
  }

  blackHacker() {
    this.playSample("blackHacker", () => {
      this.tone(150, 0.3, "sawtooth", 45);
    });
  }

  blackHole() {
    this.playSample("blackHole", () => {
      this.tone(90, 0.45, "sine", 28);
    });
  }

  whiteHacker() {
    this.playSample("whiteHacker", () => {
      this.tone(620, 0.3, "triangle", 1250);
    });
  }

  start() {
    this.playSample("gameStart", () => {
      this.tone(360, 0.28, "triangle", 900);
    });
  }

  toggle() {
    this.enabled = !this.enabled;
    browserStorage.set(CONFIG.soundKey, String(this.enabled));
    if (this.enabled) {
      this.click();
    } else {
      this.stopLobby();
      this.stopSamples();
    }
    return this.enabled;
  }
}

/* =========================================
   PARTICLES
   ========================================= */
