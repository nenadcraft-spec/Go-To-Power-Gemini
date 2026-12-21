"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = (name) => fs.readFileSync(path.join(__dirname, name), "utf8");
class Classes {
  constructor() { this.values = new Set(); }
  add(...values) { values.forEach(v => this.values.add(v)); }
  remove(...values) { values.forEach(v => this.values.delete(v)); }
  contains(v) { return this.values.has(v); }
  toggle(v, on) { if (on ?? !this.contains(v)) this.add(v); else this.remove(v); }
}
class Element {
  constructor(width = 360, height = 500) {
    this.width = width; this.height = height; this.classList = new Classes();
    const props = new Map();
    this.style = { setProperty: (k,v) => props.set(k,v), getPropertyValue: k => props.get(k) };
    this.events = new Map(); this.children = [];
  }
  addEventListener(event, fn) { this.events.set(event, fn); }
  setAttribute(key, val) { this[key] = val; }
  appendChild(child) { this.children.push(child); child.parent = this; }
  remove() { if (this.parent) this.parent.children = this.parent.children.filter(e => e !== this); }
  closest() { return null; }
  getAnimations() { return []; }
  getBoundingClientRect() { return { left:0, top:0, width:this.width, height:this.height }; }
}
function fixture() {
  let now = 0, nextId = 0;
  const timers = new Map(), raf = new Map(), elements = new Map(), docEvents = new Map(), values = new Map();
  const setTimer = (fn, delay, repeat = false) => {
    const id = ++nextId;
    timers.set(id, {fn, at:now+Number(delay), delay:Number(delay), repeat});
    return id;
  };
  const advance = ms => {
    const end = now + ms;
    for (;;) {
      let candidate = [...timers].filter(([,t]) => t.at <= end).sort((a,b)=>a[1].at-b[1].at)[0];
      if (!candidate) break;
      const [id, timer] = candidate;
      now = timer.at;
      if (timer.repeat) timer.at += timer.delay; else timers.delete(id);
      timer.fn();
    }
    now = end;
  };
  const document = {
    getElementById: id => { if (!elements.has(id)) elements.set(id,new Element()); return elements.get(id); },
    querySelector: () => new Element(),
    createElement: () => new Element(),
    addEventListener: (e,fn) => docEvents.set(e,fn),
  };
  const window = {innerWidth: 390, addEventListener() {}};
  const context = vm.createContext({
    window, document, console,
    performance: { now: () => now },
    localStorage: { getItem: k => values.get(k) ?? null, setItem: (k,v) => values.set(k,v) },
    setTimeout: setTimer, clearTimeout: id => timers.delete(id),
    setInterval: (fn,d) => setTimer(fn,d,true), clearInterval: id => timers.delete(id),
    requestAnimationFrame: fn => { raf.set(++nextId,fn); return nextId; },
    cancelAnimationFrame: id => raf.delete(id),
  });
  vm.runInContext(source("reflex-core.js"),context);
  vm.runInContext(source("visuals.js").slice(source("visuals.js").indexOf("/* Original WHR")),context);
  vm.runInContext(`
     class AudioFX { constructor(){return new Proxy({}, {get:()=>()=>{}})} }
     class MusicEngine { constructor(){return new Proxy({}, {get:()=>()=>{},set:()=>true})} }
     class Particles { burst(){} }
  `,context);
  vm.runInContext(source("script.js"),context);
  const game = vm.runInContext("new Game()",context);
  return {context, game, values, elements, docEvents, advance};
}
const read = (f, text) => vm.runInContext(text, f.context);

test("ten models are distinct and threats carry a different role", () => {
  const f=fixture();
  const [count, unique, threats] = read(f,`[Object.keys(ReflexTargets).length,
    new Set(Object.keys(ReflexTargets).map(reflexTargetMarkup)).size,
    Object.values(ReflexTargets).filter(t=>t.threat).length]`);
  assert.deepEqual([count,unique,threats],[10,10,5]);
});
test("spawn stays in bounds and never chooses an occupied board", () => {
  const f=fixture();
  let point=read(f,"ReflexRules.position(70,320,420,[],()=>0)");
  assert.deepEqual([point.x,point.y],[43,43]);
  assert.equal(read(f,"ReflexRules.position(70,320,420,[{x:160,y:210,size:1500}])"),null);
  assert.equal(read(f,"ReflexRules.position(70,60,50,[])"),null);
  assert.ok(read(f,"ReflexRules.targetLife(20) < ReflexRules.targetLife(1)"));
  assert.ok(read(f,"ReflexRules.targetLife(99) >= 720"));
});
test("first target is white, wrong click lowers accuracy and breaks combo", () => {
  const f=fixture(), g=f.game;
  g.state="playing"; g.pickGoodType=()=> "golden";
  g.scheduleGood(1); f.advance(1);
  const target=[...g.targets.values()][0];
  assert.equal(target.type,"rabbit");
  target.element.events.get("pointerdown")({button:2,stopPropagation(){}});
  assert.equal(g.hits,0);
  target.element.events.get("pointerdown")({button:0,stopPropagation(){}});
  assert.equal(g.score,250);
  assert.equal(g.attempts,1);
  g.emptyTap();
  assert.equal(g.attempts,2);
  assert.equal(g.mult,1);
  assert.equal(read(f,"ReflexRules.accuracy(1,2)"),50);
});
test("missing bonus does not cost life; white expiry does; red breaks combo", () => {
  const f=fixture(), g=f.game;
  g.state="playing";
  for (const type of ["golden","rabbit","redrabbit"]) {
    g.spawn(type,type==="redrabbit"?"hazard":"good");
    const [id,t] = [...g.targets.entries()][0];
    if(type==="redrabbit") {
      g.comboCount=7;g.mult=3;g.hit(id,type,t.element,t.x,t.y);
      assert.equal(g.mult,1);assert.equal(g.timeLeft,57);
    } else {
      g.miss(id);
      assert.equal(g.lives,type==="golden"?3:2);
    }
  }
});
test("pause preserves target countdown; ending or resetting cancels old feedback", () => {
  const f=fixture(), g=f.game;g.state="playing";
  g.spawn("rabbit","good");f.advance(400);
  g.pause(); const target=[...g.targets.values()][0];
  assert.equal(target.remaining,1050);
  f.advance(2000);assert.equal(g.lives,3);assert.equal(g.targets.size,1);
  g.resume();f.advance(1049);assert.equal(g.lives,3);
  f.advance(1);assert.equal(g.lives,2);
  g.finish();g.reset();assert.equal(g.lives,3);assert.equal(g.score,0);
});
test("old record remains untouched and a new score persists separately",()=>{
  const f=fixture(),g=f.game;
  f.values.set("whr-rabbit-reflex-best-score","9999");
  g.state="playing";g.score=250;g.finish();
  assert.equal(f.values.get("whr-rabbit-reflex-best-score"),"9999");
  assert.equal(f.values.get("whr-rabbit-reflex-remaster-best-score"),"250");
});
