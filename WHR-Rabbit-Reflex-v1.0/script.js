"use strict";
class Game {
  constructor() {
    this.e = {
      stage: $("gameStage"),
      shell: $("appShell"),
      layer: $("targetLayer"),
      virus: $("virusLayer"),
      canvas: $("particleCanvas"),
      cross: $("crosshair"),

      startO: $("startOverlay"),
      countO: $("countdownOverlay"),
      pauseO: $("pauseOverlay"),
      overO: $("gameOverOverlay"),

      start: $("startButton"),
      restart: $("restartButton"),
      pause: $("pauseButton"),
      resume: $("resumeButton"),
      sound: $("soundButton"),
      soundIcon: $("soundIcon"),

      count: $("countdownValue"),
      score: $("scoreValue"),
      best: $("bestScoreValue"),
      combo: $("comboValue"),
      comboCard: $("comboCard"),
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
      finalCombo: $("finalComboValue"),
      finalAcc: $("finalAccuracyValue"),
      rank: $("resultRank"),
      record: $("newRecordMessage"),
    };

    this.audio = new AudioFX();
    this.music = new MusicEngine(this.audio); // Povezivanje Claude Music Engine-a
    this.particles = new Particles(this.e.canvas);

    this.best = Number(browserStorage.get(CONFIG.bestKey)) || 0;
    this.targets = new Map();

    this.state = "ready";
    this.starting = false;
    this.firstPrimary = ReflexRules.startsWithPrimary;
    this.runId = 0;
    this.feedbackTimers = new Map();

    this.isFrozen = false;
    this.isVirusActive = false;

    this.goodSpawnTimer = null;
    this.hazardSpawnTimer = null;
    this.hackerSpawnTimer = null;
    this.heroSpawnTimer = null;
    this.blackHoleSpawnTimer = null;

    this.freezeTimer = null;
    this.virusTimer = null;
    this.lobbyTimer = null;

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

    this.freezeExpiresAt = 0;
    this.freezeRemaining = 0;

    this.virusExpiresAt = 0;
    this.virusRemaining = 0;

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

    this.e.sound.onclick = () => {
      this.audio.toggle();

      if (this.music) {
        this.music.setEnabled(this.audio.enabled);

        if (
          this.audio.enabled &&
          this.state === "playing"
        ) {
          this.music.start();
        }
      }

      if (
        this.audio.enabled &&
        ["ready", "gameover"].includes(
          this.state
        )
      ) {
        this.audio.playLobby(
          this.state === "gameover"
            ? 0.1
            : 0.14
        );
      }

      this.updateSound();
    };

    document.addEventListener(
      "pointerdown",
      () => {
        if (
          ["ready", "gameover"].includes(
            this.state
          )
        ) {
          this.audio.playLobby(
            this.state === "gameover"
              ? 0.1
              : 0.14
          );
        }
      },
      { once: true }
    );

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
      if (event.button === 0 && this.state === "playing" && !event.target.closest(".target, button")) {
        this.emptyTap();
      }
    });

    document.addEventListener("keydown", (event) => {
      if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.code === "Space" && !event.target.closest?.("button, a, input, textarea, select")) {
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

  reset() {
    this.runId += 1;
    this.firstPrimary = ReflexRules.startsWithPrimary;
    this.clearFeedback();
    if (this.raf) {
      cancelAnimationFrame(this.raf);
    }

    clearTimeout(this.goodSpawnTimer);
    clearTimeout(this.hazardSpawnTimer);
    clearTimeout(this.hackerSpawnTimer);
    clearTimeout(this.heroSpawnTimer);
    clearTimeout(this.blackHoleSpawnTimer);

    clearTimeout(this.freezeTimer);
    clearTimeout(this.virusTimer);
    clearTimeout(this.lobbyTimer);
    this.lobbyTimer = null;
    this.audio.stopLobby();

    if (this.music) {
      this.music.stopIntro();
      this.music.stop();
      this.music.currentStep = 0;
      this.music.setIntensity(1);
    }

    this.removeAllTargets();

    this.isFrozen = false;
    this.isVirusActive = false;

    this.e.stage.classList.remove("is-frozen", "is-virus", "is-anti-cheat");
    this.e.shell.classList.remove("is-panic-impact");

    this.score = 0;
    this.level = 1;
    this.levelHits = 0;

    this.comboCount = 0;
    this.mult = 1;
    this.maxCombo = 1;

    this.lives = CONFIG.lives;
    this.timeLeft = CONFIG.time;

    this.hits = 0;
    this.attempts = 0;
    this.taps = 0;

    this.last = 0;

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

    this.freezeExpiresAt = 0;
    this.freezeRemaining = 0;

    this.virusExpiresAt = 0;
    this.virusRemaining = 0;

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

    this.audio.stopSamples();
    this.audio.stopLobby();
    this.audio.start();

    // Dial-up svira tokom countdown-a. Tema krece tek kada igra zaista pocne.
    if (this.music) {
      this.music.playIntro();
    }

    for (const value of ["3", "2", "1", "GO"]) {
      if (this.state !== "countdown") {
        this.starting = false;
        return;
      }

      this.e.count.textContent = value;

      this.audio.tone(
        value === "GO" ? 760 : 300 + Number(value) * 60,
        0.12,
        "square",
        value === "GO" ? 1100 : 500
      );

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

    let delta = Math.min(0.1, (time - (this.last || time)) / 1000);
    this.last = time;

    if (this.isFrozen) {
      delta *= 0.5;
    }

    this.timeLeft = Math.max(0, this.timeLeft - delta);
    this.e.time.textContent = this.timeLeft.toFixed(1);

    this.e.timeCard.classList.toggle("is-critical", this.timeLeft <= 8);

    const now = performance.now();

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
    const delay = Math.max(
      CONFIG.goodMinDelay,
      CONFIG.goodBaseDelay - (this.level - 1) * CONFIG.goodDelayStep
    );
    return this.isFrozen ? delay * 1.8 : delay;
  }

  hazardDelay() {
    const delay = Math.max(
      CONFIG.hazardMinDelay,
      CONFIG.hazardBaseDelay - (this.level - CONFIG.hazardStartLevel) * CONFIG.hazardDelayStep
    );
    const variation = 0.8 + Math.random() * 0.45;
    return (this.isFrozen ? delay * 1.8 : delay) * variation;
  }

  hackerDelay() {
    return CONFIG.hackerMinDelay + Math.random() * (CONFIG.hackerMaxDelay - CONFIG.hackerMinDelay);
  }

  heroDelay() {
    return CONFIG.heroMinDelay + Math.random() * (CONFIG.heroMaxDelay - CONFIG.heroMinDelay);
  }

  blackHoleDelay() {
    return CONFIG.blackHoleMinDelay + Math.random() * (CONFIG.blackHoleMaxDelay - CONFIG.blackHoleMinDelay);
  }

  targetRemaining(target, now = performance.now()) {
    return Math.max(0, target.life - (now - target.spawnAt));
  }

  maxGoodTargets() {
    if (this.level >= 12) return 3;
    if (this.level >= 5) return 2;
    return 1;
  }

  maxHazards() {
    return this.level >= 10 ? 2 : 1;
  }

  countGroup(group) {
    return [...this.targets.values()].filter((target) => target.group === group).length;
  }

  countType(type) {
    return [...this.targets.values()].filter((target) => target.type === type).length;
  }

  scheduleGood(delay = this.goodDelay()) {
    clearTimeout(this.goodSpawnTimer);
    this.goodDueAt = performance.now() + delay;

    this.goodSpawnTimer = setTimeout(() => {
      this.goodDueAt = 0;
      if (this.state === "playing" && this.countGroup("good") < this.maxGoodTargets()) {
        const previous = this.goodSinceGolden;
        const type = this.firstPrimary ? "rabbit" : this.pickGoodType();
        if (this.spawn(type, "good")) this.firstPrimary = false;
        else this.goodSinceGolden = previous;
      }
      if (this.state === "playing") {
        this.scheduleGood();
      }
    }, delay);
  }

  scheduleHazard(delay = this.hazardDelay()) {
    clearTimeout(this.hazardSpawnTimer);
    this.hazardDueAt = performance.now() + delay;

    this.hazardSpawnTimer = setTimeout(() => {
      this.hazardDueAt = 0;
      if (
        this.state === "playing" &&
        this.level >= CONFIG.hazardStartLevel &&
        this.countGroup("hazard") < this.maxHazards()
      ) {
        const type = this.pickHazardType();
        const persistentTrap = ["decoy", "net"].includes(type);
        if (!persistentTrap || this.countType(type) === 0) {
          this.spawn(type, "hazard");
        }
      }
      if (this.state === "playing") {
        this.scheduleHazard();
      }
    }, delay);
  }

  scheduleHacker(delay = this.hackerDelay()) {
    clearTimeout(this.hackerSpawnTimer);
    this.hackerDueAt = performance.now() + delay;

    this.hackerSpawnTimer = setTimeout(() => {
      this.hackerDueAt = 0;
      if (
        this.state === "playing" &&
        this.level >= CONFIG.hackerStartLevel &&
        !this.isVirusActive &&
        this.countGroup("hacker") === 0
      ) {
        this.spawn("hacker", "hacker");
      }
      if (this.state === "playing") {
        this.scheduleHacker();
      }
    }, delay);
  }

  scheduleHero(delay = this.heroDelay()) {
    clearTimeout(this.heroSpawnTimer);
    this.heroDueAt = performance.now() + delay;

    this.heroSpawnTimer = setTimeout(() => {
      this.heroDueAt = 0;
      if (
        this.state === "playing" &&
        this.level >= CONFIG.heroStartLevel &&
        this.countGroup("hero") === 0
      ) {
        this.spawn("hero", "hero");
      }
      if (this.state === "playing") {
        this.scheduleHero();
      }
    }, delay);
  }

  scheduleBlackHole(delay = this.blackHoleDelay()) {
    clearTimeout(this.blackHoleSpawnTimer);
    this.blackHoleDueAt = performance.now() + delay;

    this.blackHoleSpawnTimer = setTimeout(() => {
      this.blackHoleDueAt = 0;
      if (
        this.state === "playing" &&
        this.level >= CONFIG.blackHoleStartLevel &&
        this.countGroup("blackhole") === 0
      ) {
        this.spawn("blackhole", "blackhole");
      }
      if (this.state === "playing") {
        this.scheduleBlackHole();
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
    if (type === "hacker") return CONFIG.hackerLife;
    if (type === "hero") return CONFIG.heroLife;
    if (type === "blackhole") return CONFIG.blackHoleLife;

    let life = type === "rabbit" ? ReflexRules.targetLife(this.level) : CONFIG.targetLife;
    if (type === "net") life = CONFIG.netLife;
    else if (type === "decoy") life = CONFIG.decoyLife;
    else if (type === "redrabbit") life = CONFIG.hazardLife;

    return this.isFrozen ? life * 1.8 : life;
  }

  findSpawnPosition(size, rect) {
    const occupied = [...this.targets.values()].map(target => ({
      x: target.x, y: target.y, size: target.size,
    }));
    return ReflexRules.position(size, rect.width, rect.height, occupied);
  }

  playSpawnSound(type) {
    switch (type) {
      case "rabbit":
        this.audio.hit(1);
        break;

      case "redrabbit":
        this.audio.red();
        break;

      case "decoy":
      case "net":
        this.audio.bad();
        break;

      case "life":
        this.audio.life();
        break;

      case "golden":
        this.audio.gold();
        break;

      case "freeze":
        this.audio.freeze();
        break;

      case "hacker":
        this.audio.blackHacker();
        break;

      case "hero":
        this.audio.whiteHacker();
        break;

      case "blackhole":
        this.audio.blackHole();
        break;

      default:
        break;
    }
  }

  spawn(type, group, options = {}) {
    if (this.state !== "playing") return;

    const rect = this.e.stage.getBoundingClientRect();
    const size = ReflexRules.targetSize(this.level, rect.width, rect.height, type);
    const point = this.findSpawnPosition(size, rect);
    if (!point) return false;
    let { x, y } = point;
    if (options.spawnAt) {
      const margin = size / 2 + 8;
      const preferred = {
        x: clamp(options.spawnAt.x, margin, rect.width - margin),
        y: clamp(options.spawnAt.y, margin, rect.height - margin),
      };
      if ([...this.targets.values()].every(t => Math.hypot(preferred.x - t.x, preferred.y - t.y) >= (size + t.size) / 2 + 8)) {
        ({ x, y } = preferred);
      }
    }

    const button = document.createElement("button");
    button.className = `target target--${type}`;
    if (type === "hacker" && options.isClone) {
      button.classList.add("is-hacker-clone");
    }

    button.type = "button";
    button.style.setProperty("--target-size", `${size}px`);
    button.style.left = `${x}px`;
    button.style.top = `${y}px`;

    button.tabIndex = -1;
    button.setAttribute("aria-label", ReflexTargets[type].label);
    button.innerHTML = reflexTargetMarkup(type);

    const id = Symbol();
    const life = this.targetLife(type);
    const spawnAt = performance.now();

    const timerId = setTimeout(() => this.miss(id), life);

    button.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      event.stopPropagation();
      const current = this.targets.get(id);
      if (current) this.hit(id, type, button, current.x, current.y);
    });

    this.e.layer.appendChild(button);
    this.playSpawnSound(type);

    requestAnimationFrame(() => {
      button.classList.add("is-spawned");
    });

    const target = {
      element: button,
      type,
      group,
      life,
      maxLife: life,
      size,
      spawnAt,
      timerId,
      x,
      y,
      isClone: Boolean(options.isClone),
      cloneTimerId: null,
      cloneDueAt: 0,
      cloneRemaining: 0,
      cloneSpent: Boolean(options.isClone),
      portalTimerId: null,
      portalDueAt: 0,
      portalRemaining: 0,
      portalSpent: false,
      gravityTimerId: null,
    };

    this.targets.set(id, target);

    if (type === "hacker" && !target.isClone) {
      this.startHackerCloneTimer(id, target, CONFIG.hackerCloneDelay);
    }

    if (type === "blackhole") {
      this.startBlackHoleSystems(id, target, CONFIG.blackHoleHackerDelay);
    }
    return true;
  }

  startHackerCloneTimer(id, target, delay) {
    clearTimeout(target.cloneTimerId);
    target.cloneDueAt = performance.now() + delay;

    target.cloneTimerId = setTimeout(() => {
      target.cloneTimerId = null;
      target.cloneDueAt = 0;
      target.cloneSpent = true;

      if (
        this.state === "playing" &&
        this.targets.has(id) &&
        this.countGroup("hacker") < CONFIG.hackerMaxOnBoard
      ) {
        this.spawn("hacker", "hacker", { isClone: true });
      }
    }, delay);
  }

  startBlackHoleSystems(id, target, hackerDelay) {
    clearTimeout(target.portalTimerId);
    clearInterval(target.gravityTimerId);

    target.portalDueAt = performance.now() + hackerDelay;

    target.portalTimerId = setTimeout(() => {
      target.portalTimerId = null;
      target.portalDueAt = 0;

      if (this.state !== "playing" || !this.targets.has(id)) return;

      target.element.classList.add("is-portal-spent");
      target.portalSpent = true;

      if (this.countGroup("hacker") < CONFIG.hackerMaxOnBoard) {
        this.spawn("hacker", "hacker", {
          isClone: true,
          spawnAt: { x: target.x + 24, y: target.y - 10 },
        });
      }
    }, hackerDelay);

    target.gravityTimerId = setInterval(() => {
      this.applyBlackHoleGravity(id, target);
    }, CONFIG.blackHoleGravityRate);
  }

  applyBlackHoleGravity(blackHoleId, blackHole) {
    if (this.state !== "playing" || !this.targets.has(blackHoleId)) return;

    for (const [id, target] of this.targets.entries()) {
      if (id === blackHoleId || target.type === "blackhole") continue;

      const dx = blackHole.x - target.x;
      const dy = blackHole.y - target.y;
      const distance = Math.hypot(dx, dy);

      if (distance <= 1 || distance > CONFIG.blackHoleGravityRadius) {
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

        setTimeout(() => {
          target.element.remove();
        }, 180);

        continue;
      }

      const strength =
        CONFIG.blackHoleGravityStep *
        (1 - distance / CONFIG.blackHoleGravityRadius + 0.25);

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

  hit(id, type, button, x, y) {
    if (this.state !== "playing" || !this.targets.has(id)) return;

    const target = this.targets.get(id);

    clearTimeout(target.timerId);
    clearTimeout(target.cloneTimerId);
    clearTimeout(target.portalTimerId);
    clearInterval(target.gravityTimerId);
    this.targets.delete(id);

    if (type === "blackhole") {
      this.clearGravityMarks();
    }

    this.taps++;
    this.attempts++;
    if (ReflexTargets[type].threat) this.breakCombo();

    button.classList.add("is-hit");

    if (type === "life") {
      this.hits++;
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
      this.score = Math.max(0, this.score - CONFIG.decoyPenalty);
      this.lives--;
      this.flash("DECOY HIT", `-${CONFIG.decoyPenalty}`, "#ff325f");
      this.effect("is-damaged");
      this.setStatus("SYSTEM DAMAGE", "danger");
      this.particles.burst(x, y, "#ff325f", 24);

      if (this.lives <= 0) {
        button.remove();
        this.finish();
        return;
      }
    } else if (type === "redrabbit") {
      this.score = Math.max(0, this.score - CONFIG.redPenaltyPoints);
      this.timeLeft = Math.max(0, this.timeLeft - CONFIG.redPenaltyTime);
      this.flash("RED RABBIT HIT!", `-${CONFIG.redPenaltyPoints} PTS / -${CONFIG.redPenaltyTime}s`, "#ff0033");
      this.effect("is-damaged");
      this.setStatus("CRITICAL ERROR!", "danger");
      this.particles.burst(x, y, "#ff0033", 35);
    } else if (type === "net") {
      this.timeLeft = Math.max(0, this.timeLeft - 1.5);
      this.flash("NET TRAP!", "-1.5s", "#a855f7");
      this.effect("is-damaged");
      this.setStatus("NETWORK BLOCKED!", "warning");
      this.particles.burst(x, y, "#a855f7", 20);
    } else if (type === "blackhole") {
      this.timeLeft = Math.max(0, this.timeLeft - CONFIG.blackHolePenaltyTime);
      this.effect("is-damaged");
      this.flash("GRAVITY BREACH", `-${CONFIG.blackHolePenaltyTime}s`, "#a855f7");
      this.setStatus("GRAVITY BREACH", "danger");
      this.particles.burst(target.x, target.y, "#a855f7", 34);
      this.particles.burst(target.x, target.y, "#ffffff", 18);
    } else if (type === "hacker") {
      this.score = Math.max(0, this.score - CONFIG.hackerPenaltyPoints);
      this.applyHackerVirus();
      this.flash("HACKER RABBIT HIT!", `-${CONFIG.hackerPenaltyPoints} PTS // VIRUS UPLOADED`, "#ff38c7");
      this.setStatus("SYSTEM INFECTED", "danger");
      this.particles.burst(x, y, "#00f5ff", 22);
      this.particles.burst(x, y, "#ff38c7", 22);
      this.particles.burst(x, y, "#a855f7", 18);
    } else if (type === "hero") {
      this.hits++;
      this.applyAntiCheat(button, x, y);
      this.particles.burst(x, y, "#fff4dc", 24);
      this.particles.burst(x, y, "#ff7a00", 28);
      this.particles.burst(x, y, "#246bff", 20);
    } else {
      this.hits++;
      this.comboCount++;
      this.mult = Math.min(CONFIG.maxCombo, 1 + Math.floor(this.comboCount / 3));
      this.maxCombo = Math.max(this.maxCombo, this.mult);

      let points = CONFIG.rabbitPoints;
      if (type === "golden") points = CONFIG.goldenPoints;
      else if (type === "freeze") points = CONFIG.freezePoints;

      points *= this.mult;
      this.score += points;
      this.levelHits++;

      if (type === "golden") {
        this.timeLeft += CONFIG.goldenBonus;
        this.flash("GOLDEN RABBIT", `+${points} / +${CONFIG.goldenBonus.toFixed(1)}s`, "#ffd34d");
        this.particles.burst(x, y, "#ffd34d", 30);
      } else if (type === "freeze") {
        this.applyFreeze();
        this.flash("FREEZE RABBIT", `TIME SLOWED! +${points}`, "#00f5ff");
        this.particles.burst(x, y, "#00f5ff", 30);
      } else {
        this.flash("DIRECT HIT", `+${points}`, "#00f5ff");
        this.particles.burst(x, y, "#00f5ff", 20);
      }

      this.effect("is-hit");
      this.setStatus("TARGET CONFIRMED", "normal");

      if (this.levelHits >= CONFIG.hitsPerLevel) {
        this.levelUp();
      }
    }

    setTimeout(() => {
      button.remove();
    }, 230);

    this.update();
  }

  applyFreeze() {
    this.isFrozen = true;
    this.e.stage.classList.add("is-frozen");
    clearTimeout(this.freezeTimer);
    this.freezeExpiresAt = performance.now() + 4000;

    this.freezeTimer = setTimeout(() => {
      this.isFrozen = false;
      this.freezeExpiresAt = 0;
      this.e.stage.classList.remove("is-frozen");
    }, 4000);
  }

  applyHackerVirus(duration = CONFIG.hackerVirusDuration) {
    this.isVirusActive = true;
    this.e.stage.classList.add("is-virus");
    this.e.shell.classList.remove("is-panic-impact");

    requestAnimationFrame(() => {
      this.e.shell.classList.add("is-panic-impact");
    });

    setTimeout(() => {
      this.e.shell.classList.remove("is-panic-impact");
    }, 650);

    clearTimeout(this.virusTimer);
    this.virusExpiresAt = performance.now() + duration;

    this.virusTimer = setTimeout(() => {
      this.isVirusActive = false;
      this.virusExpiresAt = 0;
      this.e.stage.classList.remove("is-virus");
      if (this.state === "playing") {
        this.setStatus("VIRUS PURGED", "normal");
      }
    }, duration);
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

    requestAnimationFrame(() => {
      this.e.stage.classList.add("is-anti-cheat");
    });

    clearTimeout(this.virusTimer);
    this.isVirusActive = false;
    this.virusExpiresAt = 0;
    this.virusRemaining = 0;

    this.e.stage.classList.remove("is-virus");
    this.e.shell.classList.remove("is-panic-impact");

    const dangerousTypes = new Set(["decoy", "redrabbit", "net", "hacker", "blackhole"]);

    for (const [id, target] of [...this.targets.entries()]) {
      if (!dangerousTypes.has(target.type)) continue;

      clearTimeout(target.timerId);
      clearTimeout(target.cloneTimerId);
      clearTimeout(target.portalTimerId);
      clearInterval(target.gravityTimerId);
      this.targets.delete(id);

      target.element.classList.add("is-anti-cheat-deleted");

      const targetRect = target.element.getBoundingClientRect();
      const particleX = targetRect.left - stageRect.left + targetRect.width / 2;
      const particleY = targetRect.top - stageRect.top + targetRect.height / 2;

      const color =
        target.type === "hacker"
          ? "#ff38c7"
          : target.type === "blackhole"
          ? "#ffffff"
          : target.type === "redrabbit"
          ? "#ff0033"
          : target.type === "net"
          ? "#a855f7"
          : "#ff325f";

      this.particles.burst(particleX, particleY, color, ["hacker", "blackhole"].includes(target.type) ? 32 : 22);

      setTimeout(() => {
        target.element.remove();
      }, 580);
    }

    this.clearGravityMarks();

    setTimeout(() => {
      wave.remove();
      this.e.stage.classList.remove("is-anti-cheat");
    }, CONFIG.antiCheatDuration);
  }

  miss(id) {
    if (!this.targets.has(id) || this.state !== "playing") return;

    const target = this.targets.get(id);
    this.targets.delete(id);
    clearTimeout(target.cloneTimerId);
    clearTimeout(target.portalTimerId);
    clearInterval(target.gravityTimerId);

    if (target.type === "blackhole") {
      this.clearGravityMarks();
    }

    target.element.classList.add("is-expiring");

    setTimeout(() => {
      target.element.remove();
    }, 180);

    const harmlessToIgnore = [
      "decoy", "redrabbit", "net", "life", "golden", "freeze", "hacker", "hero", "blackhole"
    ].includes(target.type);

    if (!harmlessToIgnore) {
      this.attempts++;
      this.breakCombo();
      this.lives--;
      this.audio.bad();
      this.flash("TARGET ESCAPED", "LIFE -1", "#ff325f");
      this.effect("is-damaged");
      this.setStatus("TARGET ESCAPED", "warning");

      if (this.lives <= 0) {
        this.finish();
        return;
      }
    }

    this.update();
  }

  emptyTap() {
    this.taps++;
    this.attempts++;
    this.breakCombo();
    this.audio.bad();
    this.flash("MISS", "COMBO RESET", "#8fa3b8");
    this.update();
  }

  levelUp() {
    this.levelHits = 0;

    if (this.level < CONFIG.maxLevel) {
      this.level++;
    }

    // Pozivanje otkljucavanja slojeva po nivoima!
    if (this.music) {
      this.music.setIntensity(this.level);
    }

    this.audio.level();
    this.effect("is-level-up");
    this.flash(`LEVEL ${String(this.level).padStart(2, "0")}`, "RABBIT FLOW INCREASED!", "#ffd34d");
    this.setStatus("LEVEL ADVANCED", "normal");
  }

  breakCombo() {
    this.comboCount = 0;
    this.mult = 1;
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

    if (this.raf) {
      cancelAnimationFrame(this.raf);
    }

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

    this.goodDueAt = 0;
    this.hazardDueAt = 0;
    this.hackerDueAt = 0;
    this.heroDueAt = 0;
    this.blackHoleDueAt = 0;

    for (const target of this.targets.values()) {
      if (target.type === "hacker" && !target.cloneSpent && target.cloneDueAt) {
        target.cloneRemaining = Math.max(1, target.cloneDueAt - now);
        target.cloneDueAt = 0;
      }

      clearTimeout(target.timerId);
      clearTimeout(target.cloneTimerId);
      clearTimeout(target.portalTimerId);
      clearInterval(target.gravityTimerId);

      if (target.type === "blackhole" && target.portalDueAt) {
        target.portalRemaining = Math.max(1, target.portalDueAt - now);
        target.portalDueAt = 0;
      }

      target.remaining = Math.max(1, this.targetRemaining(target, now));
    }

    if (this.isFrozen && this.freezeExpiresAt) {
      this.freezeRemaining = Math.max(1, this.freezeExpiresAt - now);
      clearTimeout(this.freezeTimer);
      this.freezeExpiresAt = 0;
    }

    if (this.isVirusActive && this.virusExpiresAt) {
      this.virusRemaining = Math.max(1, this.virusExpiresAt - now);
      clearTimeout(this.virusTimer);
      this.virusExpiresAt = 0;
    }

    (this.e.layer.getAnimations?.({ subtree: true }) ?? []).forEach((animation) => animation.pause());
    this.show(this.e.pauseO, true);

    this.e.pause.disabled = true;
    this.audio.stopSamples();
    this.setStatus("SYSTEM SUSPENDED", "warning");
  }

  resume() {
    if (this.state !== "paused") return;

    const now = performance.now();

    this.show(this.e.pauseO, false);
    this.state = "playing";
    this.e.pause.disabled = false;
    this.last = now;

    if (this.music) {
      this.music.start();
    }

    for (const [id, target] of this.targets.entries()) {
      const remaining = Math.max(1, target.remaining ?? target.life);
      target.life = remaining;
      target.spawnAt = now;

      target.timerId = setTimeout(() => this.miss(id), remaining);

      if (target.type === "hacker" && !target.cloneSpent) {
        this.startHackerCloneTimer(id, target, Math.max(1, target.cloneRemaining || CONFIG.hackerCloneDelay));
        target.cloneRemaining = 0;
      }

      if (target.type === "blackhole") {
        if (!target.portalSpent) {
          this.startBlackHoleSystems(id, target, Math.max(1, target.portalRemaining || CONFIG.blackHoleHackerDelay));
        } else {
          target.gravityTimerId = setInterval(() => {
            this.applyBlackHoleGravity(id, target);
          }, CONFIG.blackHoleGravityRate);
        }
        target.portalRemaining = 0;
      }
      delete target.remaining;
    }

    (this.e.layer.getAnimations?.({ subtree: true }) ?? []).forEach((animation) => animation.play());

    if (this.isFrozen && this.freezeRemaining > 0) {
      const remaining = this.freezeRemaining;
      this.freezeRemaining = 0;
      this.freezeExpiresAt = now + remaining;
      this.freezeTimer = setTimeout(() => {
        this.isFrozen = false;
        this.freezeExpiresAt = 0;
        this.e.stage.classList.remove("is-frozen");
      }, remaining);
    }

    if (this.isVirusActive && this.virusRemaining > 0) {
      const remaining = this.virusRemaining;
      this.virusRemaining = 0;
      this.applyHackerVirus(remaining);
    }

    this.raf = requestAnimationFrame((time) => this.loop(time));

    this.scheduleGood(Math.max(1, this.goodRemaining || this.goodDelay()));
    this.scheduleHazard(Math.max(1, this.hazardRemaining || this.hazardDelay()));
    this.scheduleHacker(Math.max(1, this.hackerRemaining || this.hackerDelay()));
    this.scheduleHero(Math.max(1, this.heroRemaining || this.heroDelay()));
    this.scheduleBlackHole(Math.max(1, this.blackHoleRemaining || this.blackHoleDelay()));

    this.goodRemaining = 0;
    this.hazardRemaining = 0;
    this.hackerRemaining = 0;
    this.heroRemaining = 0;
    this.blackHoleRemaining = 0;

    this.setStatus("TARGET ACQUISITION", "normal");
    this.audio.click();
  }

  togglePause() {
    if (this.state === "playing") {
      this.pause();
    } else if (this.state === "paused") {
      this.resume();
    }
  }

  finish() {
    if (this.state === "gameover") return;

    this.state = "gameover";
    this.clearFeedback();

    if (this.raf) {
      cancelAnimationFrame(this.raf);
    }

    if (this.music) {
      this.music.stopIntro();
      this.music.stop();
    }

    clearTimeout(this.goodSpawnTimer);
    clearTimeout(this.hazardSpawnTimer);
    clearTimeout(this.hackerSpawnTimer);
    clearTimeout(this.heroSpawnTimer);
    clearTimeout(this.blackHoleSpawnTimer);

    clearTimeout(this.freezeTimer);
    clearTimeout(this.virusTimer);

    this.isVirusActive = false;
    this.e.stage.classList.remove("is-virus", "is-anti-cheat");
    this.e.shell.classList.remove("is-panic-impact");

    this.removeAllTargets();
    this.e.pause.disabled = true;

    const record = this.score > this.best;
    if (record) {
      this.best = this.score;
      browserStorage.set(CONFIG.bestKey, String(this.best));
    }

    const accuracy = ReflexRules.accuracy(this.hits, this.attempts);

    this.e.finalScore.textContent = pad(this.score);
    this.e.finalBest.textContent = pad(this.best);
    this.e.finalCombo.textContent = `x${this.maxCombo}`;
    this.e.finalAcc.textContent = `${accuracy}%`;
    this.e.rank.textContent = this.rank();

    this.e.record.classList.toggle("is-visible", record);

    this.update();
    this.show(this.e.overO, true);

    this.setStatus("SESSION COMPLETE", "danger");
    this.audio.stopSamples();
    this.audio.over();

    clearTimeout(this.lobbyTimer);
    this.lobbyTimer = setTimeout(() => {
      if (this.state === "gameover") {
        this.audio.playLobby(0.1);
      }
    }, 4200);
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
    const runId = this.runId;
    requestAnimationFrame(() => {
      if (runId === this.runId && this.state === "playing") this.e.float.classList.add("is-visible");
    });
  }

  clearFeedback() {
    for (const [className, timer] of this.feedbackTimers) {
      clearTimeout(timer);
      this.e.stage.classList.remove(className);
    }
    this.feedbackTimers.clear();
    this.e.float.classList.remove("is-visible");
  }

  effect(className) {
    clearTimeout(this.feedbackTimers.get(className));
    this.e.stage.classList.remove(className);
    const runId = this.runId;
    requestAnimationFrame(() => {
      if (runId === this.runId && this.state === "playing") this.e.stage.classList.add(className);
    });
    this.feedbackTimers.set(className, setTimeout(() => {
      this.e.stage.classList.remove(className);
      this.feedbackTimers.delete(className);
    }, 700));
  }

  updateSound() {
    this.e.sound.setAttribute("aria-pressed", String(this.audio.enabled));
    this.e.soundIcon.textContent = this.audio.enabled ? "ON" : "OFF";
  }

  update() {
    this.e.score.textContent = pad(this.score);
    this.e.best.textContent = pad(this.best);
    this.e.combo.textContent = String(this.mult);
    this.e.level.textContent = String(this.level).padStart(2, "0");
    this.e.time.textContent = this.timeLeft.toFixed(1);
    this.e.lives.textContent = `${String(this.lives).padStart(2, "0")}/${String(CONFIG.maxLives).padStart(2, "0")}`;

    this.e.comboCard.classList.toggle("is-hot", this.mult >= 3);
    this.e.timeCard.classList.toggle("is-critical", this.timeLeft <= 8);
    this.e.lives.closest(".hud-card--lives")?.classList.toggle("is-critical", this.lives <= 1);

    this.e.progressText.textContent = `${this.levelHits} / ${CONFIG.hitsPerLevel}`;
    this.e.progressFill.style.width = `${(this.levelHits / CONFIG.hitsPerLevel) * 100}%`;

  }
}

window.addEventListener("DOMContentLoaded", () => {
  try {
    new Game();
  } catch (error) {
    console.error(error);
    alert(
      "Igra nije mogla da se pokrene. Proveri da li su index.html, style.css i script.js u istom folderu."
    );
  }
});
