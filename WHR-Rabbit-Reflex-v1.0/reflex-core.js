"use strict";
const CONFIG = {
  time: 60,
  lives: 3,
  maxLives: 10,
  hitsPerLevel: 10,
  maxLevel: 99,

  rabbitPoints: 250,
  goldenPoints: 1200,
  goldenBonus: 5,
  goldenPitySpawns: 10,
  freezePoints: 500,
  redPenaltyPoints: 500,
  redPenaltyTime: 3,
  decoyPenalty: 300,

  extraLifeChance: 0.10,
  extraLifeStartLevel: 5,
  extraLifeFullPoints: 1500,

  targetLife: 1450,
  hazardLife: 1800,
  decoyLife: 5000,
  netLife: 5000,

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
  hackerVirusDuration: 3000,
  hackerCloneDelay: 700,
  hackerMaxOnBoard: 2,

  heroStartLevel: 4,
  heroMinDelay: 12000,
  heroMaxDelay: 16000,
  heroLife: 7000,
  antiCheatDuration: 780,

  blackHoleStartLevel: 8,
  blackHoleMinDelay: 14000,
  blackHoleMaxDelay: 19000,
  blackHoleLife: 5000,
  blackHolePenaltyTime: 3,
  blackHoleHackerDelay: 1200,
  blackHoleGravityRate: 180,
  blackHoleGravityRadius: 180,
  blackHoleGravityStep: 5.5,

  maxCombo: 25,

  bestKey: "whr-rabbit-reflex-remaster-best-score",
  soundKey: "whr-rabbit-reflex-sound-enabled",
};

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


const browserStorage = {
  get(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  },
  set(key, value) {
    try { localStorage.setItem(key, value); } catch { /* Storage is optional. */ }
  },
};

const ReflexRules = Object.freeze({
  startsWithPrimary: true,
  targetSize(level, width, height, type) {
    const base = clamp((width < 700 ? 82 : 94) - (level - 1) * 1.4, 58, 94);
    const desired = type === "blackhole" ? base * 1.26 :
      type === "hacker" ? base * 1.18 : type === "hero" ? base * 1.14 : base;
    return Math.max(0, Math.min(Math.round(desired), Math.floor(Math.min(width, height) - 16)));
  },
  targetLife(level) {
    return Math.max(720, CONFIG.targetLife - Math.max(0, level - 1) * 40);
  },
  position(size, width, height, occupied, random = Math.random) {
    const margin = size / 2 + 8;
    if (size < 44 || width < margin * 2 || height < margin * 2) return null;
    const point = (u, v) => ({ x: margin + u * (width - 2 * margin), y: margin + v * (height - 2 * margin) });
    const valid = ({ x, y }) => occupied.every(o => Math.hypot(x - o.x, y - o.y) >= (size + o.size) / 2 + 8);
    for (let i = 0; i < 28; i++) {
      const p = point(random(), random());
      if (valid(p)) return p;
    }
    for (const v of [0.5, 0, 1, 0.25, 0.75]) {
      for (const u of [0.5, 0, 1, 0.25, 0.75]) {
        const p = point(u, v);
        if (valid(p)) return p;
      }
    }
    return null;
  },
  accuracy(hits, attempts) {
    return attempts > 0 ? clamp(Math.round(100 * hits / attempts), 0, 100) : 0;
  },
});
