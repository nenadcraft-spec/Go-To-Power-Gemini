"use strict";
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

      if (this.context.resetTransform) {
        this.context.resetTransform();
      } else {
        this.context.setTransform(1, 0, 0, 1, 0, 0);
      }
      this.context.scale(density, density);
    };

    window.addEventListener("resize", this.resize);
    this.resize();

    requestAnimationFrame((time) => {
      this.loop(time);
    });
  }

  burst(x, y, color, count = 18) {
    for (let index = 0; index < count; index++) {
      const angle = (Math.PI * 2 * index) / count + Math.random() * 0.4;
      const speed = 2 + Math.random() * 4;
      const life = 350 + Math.random() * 350;

      this.items.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life,
        maxLife: life,
        color,
        size: 1 + Math.random() * 3,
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

    requestAnimationFrame((nextTime) => {
      this.loop(nextTime);
    });
  }
}


/* Original WHR silhouettes. Shapes read without relying on hue. */
const ReflexTargets = Object.freeze({
  rabbit:    { label: "Beli zec, primarna meta", art: "white" },
  golden:    { label: "Zlatni zec, vreme i poeni", art: "gold" },
  freeze:    { label: "Plavi zec, usporavanje", art: "ice" },
  life:      { label: "Dodatni život", art: "life" },
  redrabbit: { label: "Crveni zec, pretnja", art: "red", threat: true },
  decoy:     { label: "Deepfake, lažna meta", art: "clone", threat: true },
  net:       { label: "Cyber mreža, zamka", art: "net", threat: true },
  hacker:    { label: "Crni haker, pretnja", art: "hacker", threat: true },
  hero:      { label: "Beli haker, čisti pretnje", art: "hero" },
  blackhole: { label: "Crna rupa, pretnja", art: "hole", threat: true },
});

const rabbitFace = '<path fill="#f4fbff" stroke="#0a1430" stroke-width="2" d="M19 33 13 10q0-4 4-4l11 4 5 20h8l6-22 11-2q4 0 3 5l-5 23 6 10-4 14-12 9H28l-12-9-4-14z"/><path fill="#8cabd9" d="m22 13 7 18h-5l-5-18zm29 1h5l-5 18h-6zM21 52l10 8h14l10-8-8 13H29z"/><path fill="#0a1430" d="M23 41h10v5H23zm23 0h10v5H46zm-12 9h10l-5 5z"/>';
const targetArt = Object.freeze({
  white: rabbitFace,
  gold: rabbitFace + '<path fill="#ffda58" stroke="#4c2d04" stroke-width="2" d="m17 31-1-14 12 6 10-12 10 12 13-7-3 15z"/><path fill="#fff7c3" d="m37 18 5 6-5 5-5-5z"/>',
  ice: rabbitFace + '<path d="M37 32v28M25 39l24 14M25 53l24-14m-15-4 3 4 3-4m-6 22 3-4 3 4" stroke="#124569" stroke-width="3.5" stroke-linecap="round"/>',
  life: '<path fill="#ceffdf" stroke="#194930" stroke-width="2.5" d="M38 64 11 40c-13-16 8-34 22-20l5 5 5-5c14-14 35 4 22 20z"/><path d="M38 33v19m-9-10h18" stroke="#194930" stroke-width="5" stroke-linecap="round"/>',
  red: '<path fill="#ff526d" stroke="#36091d" stroke-width="2.5" d="M10 36 6 16l17 4 12 15h8l11-16 17-4-4 22 3 10-10 17-21 6-21-6L8 47z"/><path d="m19 39 13 6m24-6-13 6M29 57l10-6 9 6" stroke="#380912" stroke-width="5" stroke-linecap="round"/>',
  clone: '<path fill="#5b274d" stroke="#ffadc8" stroke-width="2.5" d="M38 7 67 36 38 66 9 36z"/><path d="M19 32h34M17 40h42M29 24l18 26m4-26L31 50" fill="none" stroke="#fef0ff" stroke-width="3" stroke-dasharray="5 3"/>',
  net: '<rect x="12" y="12" width="52" height="52" rx="7" fill="#2d154d" stroke="#dfbfff" stroke-width="3"/><path d="M12 24h52M12 38h52M12 52h52M24 12v52M38 12v52M52 12v52" stroke="#dfbfff" stroke-width="1.5"/><path d="m28 28 20 20m0-20L28 48" stroke="#fff" stroke-width="4"/>',
  hacker: '<path fill="#180b2c" stroke="#ff80e6" stroke-width="3" d="m38 7 21 9 11 24-12 22H18L6 40l11-24z"/><path fill="#a63290" d="m20 36 18-17 18 17-9 22H29z"/><path d="m23 38 11 4m8 0 11-4M32 51h12" stroke="#fff" stroke-width="4" stroke-linecap="round"/>',
  hero: '<path fill="#faf9f4" stroke="#5ae2d8" stroke-width="3" d="M38 8 63 17v24L54 58 38 67 22 58 13 41V17z"/><path fill="#173267" d="M19 30h38v7H19zm9-13h20l5 15H23z"/><path d="m27 46 8 7 15-12" fill="none" stroke="#116d62" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>',
  hole: '<ellipse cx="38" cy="38" rx="32" ry="16" transform="rotate(-27 38 38)" fill="#31184d" stroke="#f0c1ff" stroke-width="3"/><circle cx="38" cy="38" r="19" fill="#06060d" stroke="#976fea" stroke-width="3"/><path d="M23 38c7 13 26 12 32-2" fill="none" stroke="#d2baff" stroke-width="2"/>',
});

function reflexTargetMarkup(type) {
  const model = ReflexTargets[type];
  return '<span class="target__timer"></span><span class="target__ring"></span>' +
    '<svg class="target__model" viewBox="0 0 76 76" focusable="false" aria-hidden="true">' +
    targetArt[model.art] + '</svg>';
}
