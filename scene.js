// The three floating islands at the top of the page. All textures are drawn here.
import * as T from './vendor/three.js';

let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const still = matchMedia('(prefers-reduced-motion: reduce)');

function texture(base, spread, paint) {
  const c = document.createElement('canvas');
  c.width = c.height = 16;
  const g = c.getContext('2d');
  const color = new T.Color(base);
  const px = (x, y, k, hex) => {
    const p = (hex ? new T.Color(hex) : color.clone()).multiplyScalar(k);
    g.fillStyle = `#${p.getHexString()}`;
    g.fillRect(x, y, 1, 1);
  };
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) px(x, y, 1 - spread + rnd() * spread * 1.6);
  paint?.(px);
  const t = new T.CanvasTexture(c);
  t.magFilter = T.NearestFilter;
  t.colorSpace = T.SRGBColorSpace;
  return t;
}
const mat = (base, spread = 0.18, paint, extra) => new T.MeshLambertMaterial({ map: texture(base, spread, paint), ...extra });

const planks = (px) => { for (let y = 3; y < 16; y += 4) for (let x = 0; x < 16; x++) px(x, y, 0.55); for (let r = 0; r < 4; r++) for (let y = 0; y < 3; y++) px((r * 7 + 4) % 16, r * 4 + y, 0.6); };
const bricks = (px) => { for (let y = 3; y < 16; y += 4) for (let x = 0; x < 16; x++) px(x, y, 0.55); for (let r = 0; r < 4; r++) for (let y = 0; y < 3; y++) for (const o of [0, 8]) px((o + (r % 2) * 4) % 16, r * 4 + y, 0.55); };
const bark = (px) => { for (let x = 0; x < 16; x += 3) for (let y = 0; y < 16; y++) if (rnd() > 0.2) px(x, y, 0.62); };
const leaves = (px) => { for (let i = 0; i < 70; i++) px(Math.floor(rnd() * 16), Math.floor(rnd() * 16), 0.5); };
const turf = (hex) => (px) => { for (let x = 0; x < 16; x++) for (let y = 0; y < 3 + rnd() * 3; y++) px(x, y, 0.8 + rnd() * 0.35, hex); };

const dirt = mat('#8a5c3a');
const grass = (hex) => { const top = mat(hex, 0.22); const side = mat('#8a5c3a', 0.18, turf(hex)); return [side, side, top, dirt, side, side]; };
const M = {
  dirt, grass: grass('#62ad3f'), moss: grass('#4a7f45'), meadow: grass('#86c25a'),
  stone: mat('#85888c', 0.16), brick: mat('#8b8e92', 0.12, bricks), mossy: mat('#76876c', 0.2, bricks),
  oak: mat('#b58c55', 0.12, planks), spruce: mat('#7a5733', 0.12, planks), roof: mat('#4f3524', 0.12, planks),
  log: mat('#6d5032', 0.12, bark), dark: mat('#4b3420', 0.12, bark),
  leaf: mat('#4f9a35', 0.25, leaves), needle: mat('#2f6144', 0.25, leaves),
  gravel: mat('#77736f', 0.35), iron: mat('#c9ccd1', 0.06), coal: mat('#33363d', 0.2),
  red: mat('#b5402f', 0.1), brass: mat('#dca83e', 0.12), cog: mat('#9a6b3c', 0.14), canvas: mat('#efe6d0', 0.07),
  gem: mat('#5fe0d5', 0.2), glass: mat('#bfe6fa', 0.08),
  petal: mat('#f3a6c8', 0.22, leaves), blue: mat('#3d74c9', 0.1), white: mat('#f2efe8', 0.06), water: mat('#4b9fe0', 0.12),
  lamp: new T.MeshBasicMaterial({ color: '#ffc65c' }), fire: new T.MeshBasicMaterial({ color: '#ff8a2b' }),
};
const cube = new T.BoxGeometry(1, 1, 1);

function box(parent, material, w, h, d, x, y, z) {
  const m = new T.Mesh(cube, material);
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}

// Whole blocks are collected first and drawn as one mesh per material.
class Blocks {
  map = new Map();
  set(kind, x, y, z) { this.map.set(`${x},${y},${z}`, { kind, x, y, z }); }
  fill(kind, x0, y0, z0, x1, y1, z1) { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) this.set(kind, x, y, z); }
  addTo(parent) {
    const kinds = {};
    for (const b of this.map.values()) (kinds[b.kind] ??= []).push(b);
    const m = new T.Matrix4();
    for (const [kind, list] of Object.entries(kinds)) {
      const mesh = new T.InstancedMesh(cube, M[kind], list.length);
      list.forEach((b, i) => mesh.setMatrixAt(i, m.makeTranslation(b.x, b.y, b.z)));
      mesh.castShadow = mesh.receiveShadow = true;
      parent.add(mesh);
    }
  }
}

function ground(b, top, rx, rz) {
  for (let x = -rx - 1; x <= rx + 1; x++) for (let z = -rz - 1; z <= rz + 1; z++) {
    const d = Math.hypot(x / rx, z / rz) + rnd() * 0.09;
    if (d > 1.03) continue;
    b.set(top, x, 0, z);
    const deep = Math.round((1.03 - d) * 7 + rnd() * 1.4);
    for (let y = 1; y <= deep; y++) b.set(y < 3 ? 'dirt' : 'stone', x, -y, z);
  }
}

// An oval track with a steam train on it
function railway(root, cab, boiler) {
  // Track: an oval with even spacing
  const path = new T.CatmullRomCurve3(Array.from({ length: 24 }, (_, i) => {
    const a = (i / 24) * Math.PI * 2;
    return new T.Vector3(Math.cos(a) * 8, 0.5, Math.sin(a) * 5);
  }), true);
  const n = 58;
  for (let i = 0; i < n; i++) {
    const p = path.getPointAt(i / n);
    const t = path.getTangentAt(i / n);
    const g = new T.Group();
    g.position.copy(p);
    g.rotation.y = Math.atan2(t.x, t.z);
    box(g, M.spruce, 1.25, 0.1, 0.3, 0, 0.05, 0);
    box(g, M.iron, 0.1, 0.12, 0.76, 0.4, 0.15, 0);
    box(g, M.iron, 0.1, 0.12, 0.76, -0.4, 0.15, 0);
    root.add(g);
  }

  const wheels = [];
  const wheel = (g, z, r = 0.42) => { for (const x of [-0.42, 0.42]) { const w = new T.Group(); w.position.set(x, r + 0.2, z); box(w, M.coal, 0.14, r * 2, r * 0.9, 0, 0, 0); box(w, M.coal, 0.14, r * 0.9, r * 2, 0, 0, 0); box(w, M.brass, 0.18, 0.16, 0.16, 0, 0, 0); g.add(w); wheels.push(w); } };
  const engine = new T.Group();
  box(engine, M.coal, 1.05, 0.2, 2.6, 0, 0.72, 0);
  box(engine, M[boiler], 0.82, 0.82, 1.4, 0, 1.22, 0.55);
  box(engine, M.coal, 0.86, 0.86, 0.12, 0, 1.22, 0.4);
  box(engine, M[cab], 1.05, 1.15, 0.95, 0, 1.38, -0.72);
  box(engine, M.glass, 1.08, 0.42, 0.45, 0, 1.6, -0.72);
  box(engine, M.coal, 1.25, 0.14, 1.2, 0, 2.02, -0.72);
  box(engine, M.coal, 0.3, 0.6, 0.3, 0, 1.85, 0.9);
  box(engine, M.coal, 0.44, 0.16, 0.44, 0, 2.2, 0.9);
  box(engine, M.lamp, 0.26, 0.26, 0.08, 0, 1.3, 1.29);
  box(engine, M[cab], 1.05, 0.26, 0.22, 0, 0.55, 1.36);
  [-0.8, 0.1, 0.9].forEach((z) => wheel(engine, z));
  const wagon = (load) => {
    const g = new T.Group();
    box(g, M.spruce, 1.05, 0.2, 1.9, 0, 0.72, 0);
    for (const x of [-0.48, 0.48]) box(g, M.oak, 0.12, 0.5, 1.9, x, 1.05, 0);
    for (const z of [-0.9, 0.9]) box(g, M.oak, 1.05, 0.5, 0.12, 0, 1.05, z);
    load.forEach((m, i) => box(g, M[m], 0.55, 0.55, 0.55, (i % 2) * 0.3 - 0.15, 1.12, i * 0.55 - 0.5));
    wheel(g, -0.6, 0.34); wheel(g, 0.6, 0.34);
    return g;
  };
  const cars = [[engine, 0], [wagon(['gem', 'gem', 'coal']), 2.55], [wagon(['brass', 'coal', 'brass']), 4.75]];
  cars.forEach(([g]) => root.add(g));

  const smoke = Array.from({ length: 12 }, (_, i) => {
    const m = new T.Mesh(cube, new T.MeshBasicMaterial({ color: '#ffffff', transparent: true }));
    m.userData.age = i / 12;
    root.add(m);
    return m;
  });
  const length = path.getLength();
  const chimney = new T.Vector3();
  let go = 3;
  let boost = 0;
  return {
    toot() { boost = 1; },
    step(dt) {
      boost = Math.max(0, boost - dt * 0.35);
      const speed = 2.6 + boost * 7;
      go += speed * dt;
      for (const [g, back] of cars) {
        const u = (((go - back) / length) % 1 + 1) % 1;
        path.getPointAt(u, g.position);
        const t = path.getTangentAt(u);
        g.rotation.y = Math.atan2(t.x, t.z);
        g.position.y += 0.02;
      }
      wheels.forEach((w) => { w.rotation.x += speed * dt * 2.2; });
      root.worldToLocal(engine.localToWorld(chimney.set(0, 2.4, 0.9)));
      for (const s of smoke) {
        s.userData.age += dt * 0.55;
        if (s.userData.age > 1 || !s.userData.from) { s.userData.age %= 1; s.userData.from = chimney.clone(); }
        const a = s.userData.age;
        s.position.copy(s.userData.from);
        s.position.x += a * 0.5;
        s.position.y += a * 2.8;
        s.scale.setScalar(0.2 + a * (0.55 + boost * 0.6));
        s.material.opacity = (1 - a) * 0.8;
      }
    },
  };
}

function createIsland() {
  const root = new T.Group();
  const b = new Blocks();
  ground(b, 'grass', 10, 7);

  // Windmill tower
  b.fill('brick', -1, 1, -2, 1, 2, 0);
  b.fill('oak', -1, 3, -2, 1, 5, 0);
  b.fill('spruce', -1, 6, -2, 1, 6, 0);
  b.set('spruce', 0, 7, -1);
  // Oak tree
  b.fill('log', 5, 1, -1, 5, 3, -1);
  b.fill('leaf', 4, 4, -2, 6, 5, 0);
  b.fill('leaf', 3, 4, -1, 7, 4, -1);
  b.fill('leaf', 5, 4, -3, 5, 4, 1);
  b.set('leaf', 5, 6, -1);
  // Loading dock
  b.fill('oak', -5, 1, -1, -4, 1, 0);
  b.set('gem', -5, 2, -1);
  b.addTo(root);

  const train = railway(root, 'red', 'brass');

  // Sails and the cogs that drive them
  const sails = new T.Group();
  sails.position.set(0, 5, 0.95);
  box(sails, M.iron, 0.4, 0.4, 0.9, 0, 0, -0.1);
  for (let i = 0; i < 4; i++) {
    const arm = new T.Group();
    arm.rotation.z = (i * Math.PI) / 2;
    box(arm, M.spruce, 0.18, 3.9, 0.16, 0, 2, 0.2);
    box(arm, M.canvas, 0.95, 3, 0.08, 0.5, 2.3, 0.2);
    sails.add(arm);
  }
  root.add(sails);
  const cog = (teeth, r, x, y) => {
    const g = new T.Group();
    g.position.set(x, y, 0.75);
    box(g, M.cog, r * 1.5, r * 1.5, 0.26, 0, 0, 0);
    box(g, M.cog, r * 1.5, r * 1.5, 0.24, 0, 0, 0).rotation.z = Math.PI / 4;
    for (let i = 0; i < teeth; i++) { const a = (i / teeth) * Math.PI * 2; const t = box(g, M.cog, 0.3, 0.2, 0.24, Math.cos(a) * r, Math.sin(a) * r, 0); t.rotation.z = a; }
    box(g, M.iron, 0.24, 0.24, 0.5, 0, 0, 0);
    root.add(g);
    return g;
  };
  const big = cog(16, 0.95, -0.5, 2);
  const small = cog(8, 0.5, 1, 2);

  // A turtle robot
  const bot = new T.Group();
  box(bot, M.brass, 0.8, 0.7, 0.85, 0, 0.35, 0);
  box(bot, M.coal, 0.5, 0.22, 0.05, 0, 0.45, 0.43);
  for (const x of [-0.12, 0.12]) box(bot, M.gem, 0.09, 0.1, 0.03, x, 0.45, 0.46);
  box(bot, M.iron, 0.12, 0.5, 0.12, 0.48, 0.4, 0.1);
  bot.position.set(-3, 0.5, 2);
  root.add(bot);

  let time = 0;
  root.userData = {
    toot: train.toot,
    step(dt) {
      time += dt;
      train.step(dt);
      sails.rotation.z -= dt * 0.7;
      big.rotation.z += dt * 0.7;
      small.rotation.z -= dt * 1.4;
      bot.rotation.y = Math.floor(time * 1.6) * (Math.PI / 2);
      bot.position.y = 0.5 + Math.abs(Math.sin(time * 5)) * 0.18;
    },
  };
  return root;
}

function rellowIsland() {
  const root = new T.Group();
  const b = new Blocks();
  ground(b, 'moss', 10, 7);

  // Tavern
  b.fill('brick', -5, 1, -4, 1, 1, 1);
  b.fill('spruce', -5, 2, -4, 1, 4, 1);
  for (const x of [-5, 1]) for (const z of [-4, 1]) b.fill('dark', x, 1, z, x, 4, z);
  for (let i = 0; i < 4; i++) b.fill('roof', -6, 5 + i, -5 + i, 2, 5 + i, 2 - i);
  b.fill('brick', -4, 5, -3, -4, 9, -3);
  b.fill('coal', -2, 1, 1, -2, 2, 1);
  b.addTo(root);
  for (const x of [-4, -3.4, 0]) box(root, M.lamp, x === 0 ? 1 : 0.5, 0.9, 0.06, x, 3, 1.52);
  box(root, M.lamp, 0.06, 0.9, 1, 1.52, 3, -1.5);
  box(root, M.lamp, 0.35, 0.45, 0.35, -0.9, 2.6, 1.8);

  const extra = new Blocks();
  // Spruces
  for (const [x, z, h] of [[-8, 0, 4], [4, -5, 6], [7, -2, 5]]) {
    extra.fill('dark', x, 1, z, x, h, z);
    for (let y = 2; y <= h + 1; y++) {
      const r = y > h ? 0 : (h - y) % 2 ? 1 : Math.min(2, h - y + 1);
      for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) if ((dx || dz || y > h) && Math.abs(dx) + Math.abs(dz) <= r + (r > 1 ? 1 : 0)) extra.set('needle', x + dx, y, z + dz);
    }
  }
  // Dungeon entrance
  extra.fill('mossy', 4, 1, 1, 4, 3, 1); extra.fill('brick', 7, 1, 1, 7, 3, 1);
  extra.fill('brick', 4, 4, 1, 7, 4, 1); extra.set('mossy', 5, 4, 1); extra.set('mossy', 4, 5, 1); extra.set('brick', 7, 5, 1);
  extra.fill('coal', 5, 1, 0, 6, 3, 0); extra.set('mossy', 8, 1, 2); extra.set('brick', 3, 1, 2);
  extra.addTo(root);
  for (const x of [4, 7]) { box(root, M.spruce, 0.12, 0.45, 0.12, x, 3, 1.62); box(root, M.fire, 0.18, 0.18, 0.18, x, 3.3, 1.62); }

  // Campfire
  for (const r of [0, Math.PI / 2]) { const l = box(root, M.dark, 1.3, 0.25, 0.3, 1.5, 0.65, 4); l.rotation.y = r + 0.4; }
  const flames = [0, 1, 2].map((i) => box(root, i ? M.fire : M.lamp, 0.3, 0.7, 0.3, 1.5 + (i - 1) * 0.2, 1.1, 4 + (i % 2) * 0.2));
  const light = new T.PointLight('#ff9a3d', 60, 14);
  light.position.set(1.5, 2.2, 4.4);
  const window1 = new T.PointLight('#ffc65c', 26, 9);
  window1.position.set(-2, 3, 3.2);
  root.add(light, window1);
  let time = 0;
  root.userData = {
    toot() {},
    step(dt) {
      time += dt;
      flames.forEach((f, i) => { f.scale.y = 0.6 + Math.abs(Math.sin(time * 6 + i * 2)) * 0.6; f.position.y = 0.75 + f.scale.y / 2; });
      light.intensity = 55 + Math.sin(time * 9) * 8 + Math.sin(time * 23) * 5;
    },
  };
  return root;
}

function elliIsland() {
  const root = new T.Group();
  const b = new Blocks();
  ground(b, 'meadow', 10, 7);
  // Pond
  for (let x = -5; x <= -2; x++) for (let z = 0; z <= 2; z++) if (!(x === -5 && z !== 1) && !(x === -2 && z === 0)) b.set('water', x, 0, z);
  // Cherry trees
  for (const [x, z, h] of [[-4, -2, 3], [6, -1, 2]]) {
    b.fill('dark', x, 1, z, x, h, z);
    b.fill('petal', x - 1, h + 1, z - 1, x + 1, h + 2, z + 1);
    for (const [dx, dz] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) b.set('petal', x + dx, h + 1, z + dz);
    b.set('petal', x, h + 3, z);
  }
  // Station
  b.fill('oak', -1, 1, -3, 4, 1, -1);
  b.fill('white', 0, 2, -3, 3, 3, -2);
  b.fill('blue', -1, 4, -3, 4, 4, -1);
  b.fill('blue', 0, 5, -3, 3, 5, -2);
  b.addTo(root);
  for (const x of [-1, 4]) box(root, M.spruce, 0.25, 2, 0.25, x, 2.5, -0.7);
  box(root, M.spruce, 0.8, 1.5, 0.06, 1.5, 2.25, -1.48);
  for (const x of [0.2, 2.8]) box(root, M.glass, 0.7, 0.7, 0.06, x, 2.7, -1.48);
  box(root, M.white, 0.95, 0.95, 0.12, 1.5, 4.6, -0.44);
  const hand = new T.Group();
  hand.position.set(1.5, 4.6, -0.34);
  box(hand, M.coal, 0.09, 0.4, 0.05, 0, 0.16, 0);
  root.add(hand);
  for (let i = 0; i < 34; i++) {
    const a = rnd() * Math.PI * 2;
    const d = 0.2 + rnd() * 0.4;
    box(root, i % 3 ? M.petal : M.lamp, 0.22, 0.22, 0.22, Math.cos(a) * d * 10, 0.61, Math.sin(a) * d * 6 + 1);
  }
  const petals = Array.from({ length: 16 }, () => { const p = box(root, M.petal, 0.16, 0.05, 0.16, 0, 0, 0); p.userData = { x: rnd() * 14 - 7, z: rnd() * 8 - 4, t: rnd() * 7 }; return p; });
  const train = railway(root, 'blue', 'white');
  root.userData = {
    toot: train.toot,
    step(dt) {
      train.step(dt);
      hand.rotation.z -= dt * 0.5;
      for (const p of petals) {
        const u = p.userData;
        u.t = (u.t + dt) % 7;
        p.position.set(u.x + Math.sin(u.t * 1.7) * 0.7, 6.2 - u.t * 0.8, u.z);
        p.rotation.set(u.t * 2, u.t, 0);
      }
    },
  };
  return root;
}

function survivalIsland() {
  const root = new T.Group();
  const b = new Blocks();
  ground(b, 'grass', 10, 7);

  // Small oak cabin
  b.fill('brick', -3, 1, -3, 3, 1, 1);
  b.fill('oak', -3, 2, -3, 3, 3, 1);
  for (const x of [-3, 3]) for (const z of [-3, 1]) b.fill('log', x, 1, z, x, 3, z);
  for (let i = 0; i < 4; i++) b.fill('spruce', -4, 4 + i, -4 + i, 4, 4 + i, 2 - i);
  b.fill('brick', 2, 4, -2, 2, 8, -2);
  b.fill('dark', 0, 1, 1, 0, 2, 1);
  // Small wheat/garden patch
  b.fill('water', -6, 0, 1, -6, 0, 3);
  for (const x of [-7, -5]) for (const z of [1, 2, 3]) b.set('dirt', x, 0, z);
  // Oak trees
  for (const [x, z, h] of [[6, -2, 4], [-7, -3, 3]]) {
    b.fill('log', x, 1, z, x, h, z);
    b.fill('leaf', x - 1, h + 1, z - 1, x + 1, h + 2, z + 1);
    for (const [dx, dz] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) b.set('leaf', x + dx, h + 1, z + dz);
    b.set('leaf', x, h + 3, z);
  }
  b.addTo(root);

  // Windows & porch lantern
  for (const x of [-1.8, 1.8]) box(root, M.lamp, 0.7, 0.7, 0.06, x, 2.5, 1.52);
  box(root, M.lamp, 0.06, 0.7, 0.8, 3.52, 2.5, -1);
  const lantern = box(root, M.lamp, 0.3, 0.4, 0.3, 0.9, 2.6, 1.75);
  // Garden crops
  for (const x of [-7, -5]) for (const z of [1, 2, 3]) box(root, M.brass, 0.75, 0.45, 0.75, x, 0.72, z);
  // Subtle floating campfire outside
  for (const r of [0, Math.PI / 2]) { const l = box(root, M.dark, 1.2, 0.24, 0.28, 4.5, 0.62, 3); l.rotation.y = r + 0.35; }
  const flames = [0, 1].map((i) => box(root, i ? M.fire : M.lamp, 0.28, 0.6, 0.28, 4.5 + (i - 0.5) * 0.16, 1.0, 3));
  const light = new T.PointLight('#ffd27d', 22, 10);
  light.position.set(4.5, 1.8, 3);
  root.add(light);

  let time = 0;
  root.userData = {
    toot() {},
    step(dt) {
      time += dt;
      lantern.position.y = 2.6 + Math.sin(time * 2.2) * 0.04;
      flames.forEach((f, i) => { f.scale.y = 0.65 + Math.abs(Math.sin(time * 5 + i * 1.9)) * 0.5; f.position.y = 0.72 + f.scale.y / 2; });
      light.intensity = 20 + Math.sin(time * 7) * 4;
    },
  };
  return root;
}

const DAY = { sky: new T.Color('#8fcdf4'), sun: new T.Color('#fff1d6'), power: 3, fill: 2 };
const DUSK = { sky: new T.Color('#232a52'), sun: new T.Color('#ff9e7a'), power: 1.1, fill: 0.95 };
const SURVIVAL_LIGHT = { sky: new T.Color('#a8dcf0'), sun: new T.Color('#fff5dc'), power: 2.9, fill: 2.0 };
const MORNING = { sky: new T.Color('#ffc7a6'), sun: new T.Color('#ffe2b8'), power: 2.7, fill: 1.9 };
const ORDER = ['create', 'rellow', 'survival', 'elli'];
const LIGHT = [DAY, DUSK, SURVIVAL_LIGHT, MORNING];
const GAP = 80;
const WIDE = 1000;

export function start(canvas, world) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene();
  scene.background = DAY.sky.clone();
  const camera = new T.PerspectiveCamera(30, 1, 1, 200);
  const islands = [createIsland(), rellowIsland(), survivalIsland(), elliIsland()];
  islands.forEach((island, i) => { island.position.x = i * GAP; scene.add(island); });

  const sky = new T.HemisphereLight('#dff1ff', '#7d6a55', DAY.fill);
  const sun = new T.DirectionalLight(DAY.sun, DAY.power);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 60 });
  sun.shadow.normalBias = 0.04;
  scene.add(sky, sun, sun.target);

  const dots = [];
  for (let i = 0; i < 160; i++) dots.push(GAP + (rnd() - 0.5) * 130, rnd() * 50 - 14, -45 - rnd() * 20);
  const starGeometry = new T.BufferGeometry();
  starGeometry.setAttribute('position', new T.Float32BufferAttribute(dots, 3));
  const stars = new T.Points(starGeometry, new T.PointsMaterial({ color: '#ffffff', size: 2.5, sizeAttenuation: false, transparent: true, opacity: 0 }));
  scene.add(stars);

  let where = Math.max(0, ORDER.indexOf(world)); // place along ORDER, in between while flying
  let target = where;
  let turn = 0.55;
  let spin = 0;
  let drag = null;
  let width = 0;

  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    width = w;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Leave room for the heading: on the left when wide, above when narrow.
    if (w > 600) camera.setViewOffset(w, h, -w * 0.2, -h * (w > WIDE ? 0.02 : 0.12), w, h);
    else camera.setViewOffset(w, h, 0, -h * 0.17, w, h);
    camera.updateProjectionMatrix();
  }

  function draw(dt) {
    where += (target - where) * Math.min(1, dt * 3.2);
    if (Math.abs(target - where) < 0.001) where = target;
    if (!drag) { spin *= 0.94; turn += spin + (still.matches ? 0 : dt * 0.05); }
    const x = where * GAP;
    const far = (width > WIDE ? 40 : Math.max(46, 45 / camera.aspect)) + Math.abs(Math.sin(where * Math.PI)) * 14;
    camera.position.set(x + Math.sin(turn) * far * 0.9, far * 0.42, Math.cos(turn) * far * 0.9);
    camera.lookAt(x, 1.2, 0);
    sun.position.set(x - 12, 20, 12);
    sun.target.position.set(x, 0, 0);
    const i = Math.min(Math.floor(where), LIGHT.length - 2);
    const [from, to, part] = [LIGHT[i], LIGHT[i + 1], where - i];
    scene.background.lerpColors(from.sky, to.sky, part);
    sun.color.lerpColors(from.sun, to.sun, part);
    sun.intensity = from.power + (to.power - from.power) * part;
    sky.intensity = from.fill + (to.fill - from.fill) * part;
    stars.material.opacity = Math.max(0, 1 - Math.abs(where - 1));
    islands.forEach((island, n) => {
      island.visible = Math.abs(where - n) < 0.96;
      if (island.visible) island.userData.step(dt);
    });
    renderer.render(scene, camera);
  }

  // Only run while the scene is on screen. With reduced motion, draw on demand.
  let visible = true;
  let last = 0;
  let frame = 0;
  function loop(now) {
    frame = 0;
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    draw(still.matches ? 0 : dt);
    if (visible && !document.hidden && !still.matches) frame = requestAnimationFrame(loop);
  }
  const wake = () => { if (!frame && visible && !document.hidden) { last = performance.now(); frame = requestAnimationFrame(loop); } };
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; wake(); }).observe(canvas);
  document.addEventListener('visibilitychange', wake);
  still.addEventListener('change', wake);
  new ResizeObserver(() => { resize(); wake(); }).observe(canvas);

  const ray = new T.Raycaster();
  canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, moved: 0 }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    drag.x = e.clientX;
    drag.moved += Math.abs(dx);
    spin = -dx * 0.006;
    turn += spin;
    wake();
  });
  const drop = (e) => {
    if (drag && drag.moved < 6 && e.type === 'pointerup') {
      const r = canvas.getBoundingClientRect();
      ray.setFromCamera(new T.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera);
      const island = islands[Math.round(where)];
      if (ray.intersectObject(island, true).length) island.userData.toot();
    }
    drag = null;
  };
  canvas.addEventListener('pointerup', drop);
  canvas.addEventListener('pointercancel', drop);

  resize();
  islands.forEach((island) => island.userData.step(0.01));
  draw(0);
  wake();
  return {
    show(name) { target = Math.max(0, ORDER.indexOf(name)); if (still.matches) where = target; wake(); },
  };
}
