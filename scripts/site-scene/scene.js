// The 3D scene on the landing page: a yard with four cameras at golden hour, and
// an office whose wall screen shows whichever camera is live.
// `npm ci && npm run build` in this folder bundles it to site/scene.js.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const PAINT = {
  trunk: '#5f4537', treeA: '#5f6638', treeB: '#6f7340', bush: '#686b3c', wall: '#efe2c8', roof: '#5a4440',
  chimney: '#80503f', door: '#7e2f1f', step: '#cdbb9c', frame: '#f7eedb', window: '#5b5a55', garageDoor: '#cdb895',
  groove: '#a89272', drive: '#ddd2bf', car: '#5d7672', carTop: '#33413f', tire: '#22252b', bin: '#4a5540',
  binInside: '#20241a', binLid: '#3d4735', trashA: '#ffffff', trashB: '#e0b75c', trashC: '#a14a30',
  shedFloor: '#a98058', shedBack: '#7f5f47', shedSide: '#916c4e', shedRoof: '#5a4440', bench: '#d2b384',
  printer: '#22252b', metal: '#4b4d55', filament: '#d9692a', tray: '#99714e', seed: '#3a2f29', feederRoof: '#7e2f1f',
  jay: '#3b62a8', jayHead: '#22252b', jayTail: '#4a72b8', coop: '#94492f', coopRoof: '#d9c9a9', coopDoor: '#3a2f29',
  fence: '#f3e8d2', henGold: '#d08a35', henWhite: '#ffffff', henBrown: '#8a3d22', comb: '#b83a22', beak: '#f2a922',
  base: '#33222b', floor: '#d9b483', officeWall: '#614050', officeSide: '#523542', bezel: '#14161c', table: '#eee0c6',
  dark: '#14161c', laptop: '#c9ccd4', cup: '#a14a30', pot: '#e4d5ba', plant: '#5f6b3c', shirtA: '#c98f3e',
  shirtB: '#94452f', shirtC: '#55694f', shirtD: '#d6a894', camera: '#fff8ea', post: '#d9c9a9',
};
const materials = new Map();
// A color is a name from PAINT or a hex value.
const mat = (color) => {
  if (!materials.has(color)) materials.set(color, new THREE.MeshStandardMaterial({ color: PAINT[color] ?? color, roughness: 1 }));
  return materials.get(color);
};

function add(parent, geometry, color, x, y, z) {
  const mesh = new THREE.Mesh(geometry, typeof color === 'string' ? mat(color) : color);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
// Boxes sit on y, so stacking things is plain addition.
const box = (p, w, h, d, color, x, y, z, r = 0.05) =>
  add(p, new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), color, x, y + h / 2, z);
const cyl = (p, r1, r2, h, color, x, y, z, n = 24) =>
  add(p, new THREE.CylinderGeometry(r1, r2, h, n), color, x, y + h / 2, z);
const ball = (p, r, color, x, y, z, sx = 1, sy = 1, sz = 1) => {
  const m = add(p, new THREE.SphereGeometry(r, 24, 18), color, x, y, z);
  m.scale.set(sx, sy, sz);
  return m;
};
const group = (p, x = 0, y = 0, z = 0, ry = 0) => {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  p.add(g);
  return g;
};
// A gable roof with its ridge along x.
function gable(p, w, h, d, color, x, y, z) {
  const s = new THREE.Shape();
  s.moveTo(-d / 2, 0);
  s.lineTo(0, h);
  s.lineTo(d / 2, 0);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 2 });
  g.translate(0, 0, -w / 2);
  g.rotateY(Math.PI / 2);
  return add(p, g, color, x, y, z);
}

function tree(p, x, z, s, color) {
  cyl(p, 0.13 * s, 0.18 * s, 1.1 * s, 'trunk', x, 0, z);
  ball(p, 1 * s, color, x, 1.9 * s, z, 1, 1.15, 1);
  ball(p, 0.68 * s, color, x + 0.65 * s, 1.5 * s, z + 0.3 * s);
}

// One tapered, bushy shape along a curve. It starts inside the body, and the
// rings are bands of color on it.
function tailGeometry(fur, dark) {
  const LONG = 120, ROUND = 24;
  const curve = new THREE.CatmullRomCurve3([V(0, 0, 0), V(-0.2, 0.01, 0), V(-0.42, 0.06, 0), V(-0.62, 0.19, 0), V(-0.73, 0.38, 0)]);
  const g = new THREE.TubeGeometry(curve, LONG, 1, ROUND);
  const { position, normal } = g.attributes;
  const colors = new Float32Array(position.count * 3), light = new THREE.Color(fur), ring = new THREE.Color(dark);
  const c = new THREE.Vector3(), v = new THREE.Vector3(), along = new THREE.Vector3();
  const width = (u) => (0.1 + 0.07 * THREE.MathUtils.smoothstep(u, 0.1, 0.6)) * Math.sqrt(Math.max(0, 1 - Math.max(0, (u - 0.62) / 0.38) ** 2.2));
  for (let i = 0; i <= LONG; i++) {
    const u = i / LONG, slope = (width(Math.min(1, u + 0.004)) - width(u - 0.004)) / (0.008 * curve.getLength());
    curve.getPointAt(u, c);
    curve.getTangentAt(u, along);
    const banded = u > 0.3 && Math.floor((u - 0.3) / 0.1) % 2 === 0;
    for (let k = 0; k <= ROUND; k++) {
      const n = i * (ROUND + 1) + k;
      v.fromBufferAttribute(normal, n);
      position.setXYZ(n, c.x + v.x * width(u), c.y + v.y * width(u), c.z + v.z * width(u));
      v.addScaledVector(along, -slope).normalize();
      normal.setXYZ(n, v.x, v.y, v.z);
      (banded ? ring : light).toArray(colors, n * 3);
    }
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

// Built like the hens: a few round shapes, about the same size. Side on, with
// its face to the viewer, so the mask and the ringed tail both show.
function buildRaccoon(parent) {
  const fur = '#8d8f99', dark = '#24262d', pale = '#ffffff';
  const g = group(parent, -1.6, 0.07, 4.45, 0.1);
  ball(g, 0.27, fur, 0, 0.36, 0, 1.25, 0.95, 0.95);
  for (const x of [-0.17, 0.17]) for (const z of [-0.11, 0.11]) cyl(g, 0.055, 0.055, 0.2, dark, x, 0, z, 12);
  const tail = group(g, -0.2, 0.38, 0);
  add(tail, tailGeometry(fur, dark), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), 0, 0, 0);
  const head = group(g, 0.3, 0.58, 0.08);
  head.rotation.order = 'YXZ';
  ball(head, 0.21, fur, 0, 0, 0, 1.1, 0.92, 0.9);
  ball(head, 0.15, dark, 0, 0.02, 0.095, 1.32, 0.62, 0.78);
  ball(head, 0.1, pale, 0, -0.07, 0.14, 0.95, 0.75, 0.8);
  add(head, new THREE.ConeGeometry(0.075, 0.2, 12), pale, 0, -0.045, 0.26).rotation.x = Math.PI / 2;
  ball(head, 0.042, dark, 0, -0.035, 0.36);
  for (const x of [-1, 1]) {
    ball(head, 0.03, pale, x * 0.085, 0.04, 0.2);
    add(head, new THREE.ConeGeometry(0.08, 0.16, 12), dark, x * 0.15, 0.2, -0.02).rotation.z = x * -0.3;
  }
  return { head, tail };
}

function buildHome(root) {
  const g = group(root);
  // House
  box(g, 5.4, 3, 4.6, 'wall', -5.6, 0, -2.6);
  gable(g, 6, 1.9, 5.4, 'roof', -5.6, 3, -2.6);
  box(g, 0.7, 1.5, 0.7, 'chimney', -7, 3.6, -3.4);
  box(g, 1, 1.95, 0.12, 'door', -5.6, 0, -0.28);
  box(g, 1.7, 0.18, 0.9, 'step', -5.6, 0, 0.1);
  for (const x of [-7.3, -3.9]) {
    box(g, 1.15, 1.15, 0.1, 'frame', x, 1.05, -0.28);
    box(g, 0.95, 0.95, 0.1, 'window', x, 1.15, -0.24, 0.02);
  }
  // Garage and driveway
  box(g, 3.5, 2.4, 4, 'wall', -1.15, 0, -2.3);
  gable(g, 3.8, 1.2, 4.6, 'roof', -1.15, 2.4, -2.3);
  box(g, 2.6, 1.9, 0.1, 'garageDoor', -1.15, 0, -0.28);
  for (const y of [0.45, 0.9, 1.35]) box(g, 2.6, 0.035, 0.1, 'groove', -1.15, y, -0.25, 0.01);
  box(g, 3.3, 0.07, 6.6, 'drive', -1.15, 0, 3.1);
  // Car
  const car = group(g, -2, 0.07, 1.6);
  box(car, 1.25, 0.55, 2.6, 'car', 0, 0.2, 0, 0.2);
  box(car, 1.1, 0.5, 1.4, 'carTop', 0, 0.68, -0.15, 0.2);
  for (const x of [-0.6, 0.6]) for (const z of [-0.8, 0.8]) {
    cyl(car, 0.25, 0.25, 0.18, 'tire', x, 0.13, z).rotation.z = Math.PI / 2;
  }
  // The tipped bin, its spilled trash and the culprit
  const bin = group(g, -0.2, 0.07, 3.3, 0.2);
  box(bin, 1.25, 0.8, 0.8, 'bin', 0, 0, 0, 0.09);
  box(bin, 0.12, 0.66, 0.66, 'binInside', -0.6, 0.07, 0, 0.05);
  box(bin, 0.08, 0.86, 0.9, 'binLid', -0.72, -0.06, 0.55, 0.04).rotation.y = 0.9;
  for (const z of [-0.36, 0.36]) cyl(bin, 0.17, 0.17, 0.12, 'tire', 0.6, 0.1, z).rotation.x = Math.PI / 2;
  for (const [x, z, c] of [[-0.75, 4.8, 'trashA'], [-0.55, 4.35, 'trashB'], [-0.1, 4.6, 'trashA'], [0.15, 4.2, 'trashC']]) ball(g, 0.14, c, x, 0.16, z, 1, 0.7, 1);
  const raccoon = buildRaccoon(g);

  // Workshop, open at the front, with the printer inside
  const shed = group(g, -11.1, 0, -0.9);
  box(shed, 3.2, 0.12, 2.8, 'shedFloor', 0, 0, 0);
  box(shed, 3.2, 2.3, 0.14, 'shedBack', 0, 0.1, -1.33);
  for (const x of [-1.53, 1.53]) box(shed, 0.14, 2.3, 2.8, 'shedSide', x, 0.1, 0);
  const roof = box(shed, 3.7, 0.16, 3.2, 'shedRoof', 0, 2.5, -0.1);
  roof.rotation.x = -0.14;
  box(shed, 2.6, 0.12, 1, 'bench', 0, 0.85, -0.6);
  for (const x of [-1.15, 1.15]) box(shed, 0.12, 0.75, 0.8, 'trunk', x, 0.12, -0.6);
  box(shed, 1, 0.12, 0.8, 'printer', 0, 0.97, -0.5);
  for (const x of [-0.5, 0.5]) box(shed, 0.09, 1.05, 0.09, 'printer', x, 0.97, -0.65);
  box(shed, 1.1, 0.09, 0.09, 'printer', 0, 1.95, -0.65);
  box(shed, 1.1, 0.1, 0.1, 'metal', 0, 1.62, -0.6);
  box(shed, 0.24, 0.26, 0.2, 'metal', 0.05, 1.5, -0.52);
  ball(shed, 0.24, 'filament', -0.05, 1.25, -0.42, 1.2, 0.85, 1);
  ball(shed, 0.15, 'filament', 0.32, 1.16, -0.35);

  // Bird feeder and the jay
  const feeder = group(g, -5.3, 0, 4.1);
  cyl(feeder, 0.08, 0.1, 1.45, 'trunk', 0, 0, 0);
  box(feeder, 1.35, 0.16, 1, 'tray', 0, 1.45, 0);
  box(feeder, 1.1, 0.06, 0.76, 'seed', 0, 1.6, 0);
  for (const x of [-0.58, 0.58]) box(feeder, 0.08, 1, 0.08, 'trunk', x, 1.6, -0.35);
  const lid = box(feeder, 1.6, 0.1, 1.05, 'feederRoof', 0, 2.55, -0.25);
  lid.rotation.x = -0.15;
  const jay = group(feeder, 0.12, 1.66, 0.12, 0.5);
  ball(jay, 0.27, 'jay', 0, 0.3, 0, 0.9, 0.95, 1.25);
  ball(jay, 0.18, 'jayHead', 0, 0.62, 0.2);
  const crest = add(jay, new THREE.ConeGeometry(0.11, 0.34, 12), 'jayHead', 0, 0.83, 0.1);
  crest.rotation.x = -0.5;
  const beak = add(jay, new THREE.ConeGeometry(0.06, 0.2, 10), 'metal', 0, 0.6, 0.43);
  beak.rotation.x = Math.PI / 2;
  box(jay, 0.17, 0.06, 0.55, 'jayTail', 0, 0.25, -0.5).rotation.x = 0.35;

  // Chicken coop and run
  const coop = group(g, -10.7, 0, 4.7);
  box(coop, 1.9, 1.35, 1.5, 'coop', -0.8, 0.5, -0.6);
  gable(coop, 2.2, 0.75, 1.95, 'coopRoof', -0.8, 1.85, -0.6);
  box(coop, 0.5, 0.65, 0.1, 'coopDoor', -0.55, 0.6, 0.14);
  for (const x of [-1.6, 0]) for (const z of [-1.2, 0]) box(coop, 0.12, 0.55, 0.12, 'trunk', x, 0, z);
  const ramp = box(coop, 0.5, 0.07, 1.2, 'bench', -0.55, 0.22, 0.65);
  ramp.rotation.x = 0.48;
  for (let i = 0; i <= 8; i++) {
    box(coop, 0.08, 0.7, 0.08, 'fence', -2 + i * 0.5, 0, 2);
    if (i < 7) box(coop, 0.08, 0.7, 0.08, 'fence', 2, 0, -1 + i * 0.5);
  }
  box(coop, 4.1, 0.07, 0.05, 'fence', 0, 0.45, 2);
  box(coop, 0.05, 0.07, 3.1, 'fence', 2, 0.45, 0.45);
  const hens = [[0.7, 1.1, 0.4, 'henGold'], [1.3, -0.1, 2.2, 'henWhite'], [0.25, 1.55, -1.2, 'henBrown']].map(([x, z, ry, color]) => {
    const hen = group(coop, x, 0, z, ry);
    ball(hen, 0.26, color, 0, 0.36, 0, 0.85, 0.9, 1.15);
    ball(hen, 0.14, color, 0, 0.68, 0.22);
    ball(hen, 0.07, 'comb', 0, 0.83, 0.22, 0.6, 1, 1.3);
    add(hen, new THREE.ConeGeometry(0.045, 0.13, 8), 'beak', 0, 0.67, 0.39).rotation.x = Math.PI / 2;
    ball(hen, 0.13, color, 0, 0.55, -0.28, 0.6, 1.2, 0.8);
    return hen;
  });

  tree(g, -9, -4, 1.45, 'treeA');
  tree(g, -2.6, -6, 1.6, 'treeB');
  tree(g, -12.7, -3.6, 1.1, 'treeB');
  for (const [x, z] of [[-7.9, 0.2], [-3.1, 0.35], [1.1, -0.2]]) ball(g, 0.5, 'bush', x, 0.32, z, 1.2, 0.9, 0.9);
  return { group: g, jay, hens, raccoon };
}

const SCREEN = { w: 4.8, h: 2.7 };

function buildOffice(root) {
  const g = group(root);
  box(g, 8, 0.25, 6.4, 'base', 0, 0, 0);
  box(g, 7.6, 0.05, 6, 'floor', 0, 0.25, 0, 0.02);
  box(g, 8, 4.3, 0.22, 'officeWall', 0, 0.2, -3.1);
  box(g, 0.22, 4.3, 6.2, 'officeSide', -3.9, 0.2, 0);
  box(g, SCREEN.w + 0.24, SCREEN.h + 0.24, 0.16, 'bezel', 0.3, 1.33, -2.9);
  // Table, laptop and four colleagues
  box(g, 4.6, 0.14, 1.7, 'table', 0.3, 1.02, 0.6, 0.07);
  for (const x of [-1.4, 2]) box(g, 0.16, 0.75, 1, 'dark', x, 0.28, 0.6);
  box(g, 0.7, 0.04, 0.48, 'laptop', 0.3, 1.17, 0.95, 0.02);
  box(g, 0.7, 0.46, 0.04, 'laptop', 0.3, 1.19, 0.72, 0.02).rotation.x = -0.2;
  for (const [x, z] of [[-1, 0.3], [1.5, 0.75]]) cyl(g, 0.09, 0.08, 0.2, 'cup', x, 1.16, z);
  const people = [
    [-2.35, 0.6, 'shirtA', '#8d5a3b', '#22252b'],
    [-0.75, 2, 'shirtB', '#f0c3a0', '#6b3f26'],
    [1.35, 2, 'shirtC', '#5f3b28', '#22252b'],
    [2.95, 0.6, 'shirtD', '#eab996', '#8b8d96'],
  ].map(([x, z, shirt, skin, hair]) => {
    const p = group(g, x, 0.3, z, Math.atan2(0.3 - x, -2.9 - z));
    cyl(p, 0.3, 0.3, 0.1, 'dark', 0, 0.5, 0);
    cyl(p, 0.05, 0.05, 0.5, 'dark', 0, 0, 0);
    const body = group(p);
    box(body, 0.66, 0.85, 0.44, shirt, 0, 0.6, 0, 0.2);
    ball(body, 0.27, skin, 0, 1.68, 0);
    ball(body, 0.285, hair, 0, 1.75, -0.05, 1, 0.92, 1);
    return body;
  });
  // A plant, as in every office
  cyl(g, 0.3, 0.22, 0.5, 'pot', -3.2, 0.3, -2.3);
  for (let i = 0; i < 6; i++) {
    const leaf = ball(g, 0.42, 'plant', -3.2 + Math.cos(i) * 0.26, 1.25 + (i % 3) * 0.2, -2.3 + Math.sin(i) * 0.26, 0.35, 1.3, 0.35);
    leaf.rotation.z = Math.cos(i) * -0.6;
  }
  return { group: g, people };
}

// The picture travels as a grid of tiles in two colors, dark to light, and
// each tile takes on its real color as it lands.
const INKS = { feeder: ['#2f4f91', '#fbf3e2'], driveway: ['#4a2d3a', '#fbf0d8'], coop: ['#8c2f1c', '#fff0cc'], printer: ['#b84a18', '#fff0d8'] };
const COLS = 16, ROWS = 9, TILES = COLS * ROWS;
const FLIGHT = 0.6, STAGGER = 0.4, REVEAL = 0.25; // seconds
const TRICKLE = 26, TRICKLE_LIFE = 1.5;
const TOUR_ORDER = ['feeder', 'driveway', 'coop', 'printer'];
const TOUR = 4; // seconds per camera until someone picks one

const CAMERAS = {
  // position, what it looks at
  driveway: [V(0.1, 2.5, -0.1), V(-1.2, 0.5, 4.2)],
  feeder: [V(-3.5, 1.05, 6.1), V(-5.1, 1.9, 4.2)],
  printer: [V(-9.95, 2.25, 0.35), V(-11.1, 1.3, -1.4)],
  coop: [V(-8.3, 1.05, 7.4), V(-10.2, 0.6, 5.4)],
};

function buildCamera(parent, [from, to], needsPost) {
  const g = group(parent, from.x, from.y, from.z);
  g.lookAt(parent.localToWorld(to.clone()));
  box(g, 0.32, 0.32, 0.6, 'camera', 0, -0.16, -0.15, 0.12);
  const lens = add(g, new THREE.CylinderGeometry(0.13, 0.13, 0.12, 24), 'dark', 0, 0, 0.18);
  lens.rotation.x = Math.PI / 2;
  const lamp = ball(g, 0.05, new THREE.MeshBasicMaterial({ color: '#ff3b1f' }), 0.1, 0.17, 0.05);
  if (needsPost) cyl(parent, 0.05, 0.06, from.y - 0.1, 'post', from.x, 0, from.z);
  // The camera's field of view
  const reach = from.distanceTo(to) * 0.8;
  const cone = new THREE.ConeGeometry(reach * 0.52, reach, 4, 1, true);
  cone.rotateY(Math.PI / 4);
  cone.rotateX(-Math.PI / 2);
  cone.translate(0, 0, reach / 2 + 0.2);
  cone.scale(1, 0.62, 1);
  const view = new THREE.Mesh(cone, new THREE.MeshBasicMaterial({
    color: '#fff6dc', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide,
  }));
  g.add(view);
  return { group: g, view, lamp, from };
}

export function start({ stage, labels, media, onLive, reduced }) {
  const canvas = stage.querySelector('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#eceaf4', '#d2ab72', 1.5));
  const sun = new THREE.DirectionalLight('#ffdca8', 2.7);
  sun.position.set(-13, 13, 23);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 60 });
  sun.shadow.normalBias = 0.05;
  scene.add(sun);
  // Only shadows are drawn on the ground, so the lawn is the page's own color.
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.ShadowMaterial({ color: '#4a2418', opacity: 0.36 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const home = buildHome(scene);
  const office = buildOffice(scene);

  const feeds = {};
  for (const id of Object.keys(CAMERAS)) {
    const cam = buildCamera(home.group, CAMERAS[id], id === 'feeder' || id === 'coop');
    const colors = Array.from({ length: TILES }, () => new THREE.Color('#ffffff')), duo = colors.map((c) => c.clone());
    const [dark, light] = INKS[id].map((c) => new THREE.Color(c));
    const poster = new THREE.TextureLoader().load(`${media}/${id}.webp`, ({ image }) => {
      const small = Object.assign(document.createElement('canvas'), { width: COLS, height: ROWS }).getContext('2d');
      small.imageSmoothingQuality = 'high';
      small.drawImage(image, 0, 0, COLS, ROWS);
      const { data } = small.getImageData(0, 0, COLS, ROWS);
      colors.forEach((c, i) => c.setRGB(data[i * 4] / 255, data[i * 4 + 1] / 255, data[i * 4 + 2] / 255, THREE.SRGBColorSpace));
      // Rank by brightness, so a dark picture uses both inks as fully as a bright one.
      const light01 = (i) => data[i * 4] * 0.3 + data[i * 4 + 1] * 0.59 + data[i * 4 + 2] * 0.11;
      [...colors.keys()].sort((x, y) => light01(x) - light01(y)).forEach((i, rank) => duo[i].copy(dark).lerp(light, THREE.MathUtils.smoothstep(rank / TILES, 0.3, 0.7)));
      if (!playing) still();
      dirty = true;
    });
    poster.colorSpace = THREE.SRGBColorSpace;
    const video = document.createElement('video');
    Object.assign(video, { src: `${media}/${id}.mp4`, muted: true, loop: true, playsInline: true, preload: 'none' });
    const moving = new THREE.VideoTexture(video);
    moving.colorSpace = THREE.SRGBColorSpace;
    moving.generateMipmaps = true;
    moving.minFilter = THREE.LinearMipmapLinearFilter;
    moving.anisotropy = 4;
    feeds[id] = { cam, video, colors, duo, get map() { return video.readyState >= 2 && !reduced ? moving : poster; } };
  }

  const screen = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN.w, SCREEN.h), new THREE.MeshBasicMaterial({ map: feeds.feeder.map, toneMapped: false }));
  screen.position.set(0.3, 1.45 + SCREEN.h / 2, -2.8);
  office.group.add(screen);

  const cellW = SCREEN.w / COLS, cellH = SCREEN.h / ROWS;
  const tiles = (count) => {
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(cellW, cellH, 0.06), new THREE.MeshBasicMaterial({ toneMapped: false }), count);
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    mesh.visible = false;
    scene.add(mesh);
    return mesh;
  };
  const jitter = Array.from({ length: TILES }, () => Math.random());
  // A burst carries one whole picture. Three of them, so quick clicks can overlap.
  const bursts = Array.from({ length: 3 }, () => ({ mesh: tiles(TILES), id: null, age: -1, order: 0 }));
  // Between bursts, a trickle of loose tiles shows the camera is still sending.
  const trickle = { mesh: tiles(TRICKLE), flights: Array.from({ length: TRICKLE }, (_, i) => ({ id: 'feeder', cell: (i * 59) % TILES, age: (i / TRICKLE) * TRICKLE_LIFE })) };
  trickle.mesh.visible = true;
  trickle.mesh.castShadow = false;

  let live = 'feeder', onScreen = 'feeder', playing = !reduced, visible = true, dirty = true, touring = !reduced;
  let laughUntil = 0, clock = 0, last = 0, sent = 0, selectedAt = 0;
  const camera = new THREE.PerspectiveCamera(24, 1, 1, 200);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), mid = new THREE.Vector3(), size = new THREE.Vector3();
  const turn = new THREE.Quaternion(), tint = new THREE.Color(), matrix = new THREE.Matrix4();

  // Puts one tile on its way from a camera (t = 0) to its cell of the wall screen (t = 1).
  // Tiles keep their place in the picture, so together they make a ribbon of it.
  function fly(mesh, i, id, cell, t, scale, lift) {
    feeds[id].cam.group.getWorldPosition(a);
    screen.getWorldPosition(b);
    mid.copy(a).lerp(b, 0.5);
    mid.y = Math.max(a.y, b.y) + (stacked ? 7.5 : 4.4);
    // On a phone the office is in front of the yard, so go right of the feeder and over the wall.
    if (stacked) mid.set(mid.x + 3.5, mid.y, b.z + 1.5);
    const u = 1 - t, spread = 0.25 + 0.75 * THREE.MathUtils.smoothstep(t, 0, 0.95);
    turn.copy(camera.quaternion).slerp(screen.quaternion, THREE.MathUtils.smoothstep(t, 0.4, 0.95));
    b.z += lift;
    a.multiplyScalar(u * u).addScaledVector(mid, 2 * u * t).addScaledVector(b, t * t);
    b.set(((cell % COLS) + 0.5 - COLS / 2) * cellW, (ROWS / 2 - Math.floor(cell / COLS) - 0.5) * cellH, (jitter[cell] - 0.5) * 0.8 * Math.sin(Math.PI * t));
    a.add(b.multiplyScalar(spread).applyQuaternion(turn));
    mesh.setMatrixAt(i, matrix.compose(a, turn, size.setScalar(Math.max(scale * spread, 0.0001))));
    mesh.setColorAt(i, tint.copy(feeds[id].duo[cell]).lerp(feeds[id].colors[cell], THREE.MathUtils.smoothstep(t, 0.8, 1)));
    mesh.instanceColor.needsUpdate = true;
    mesh.instanceMatrix.needsUpdate = true;
  }

  function drawBurst(burst) {
    const revealed = burst.age - FLIGHT - STAGGER;
    for (let i = 0; i < TILES; i++) {
      const lead = stacked ? 1 - i / TILES : 1 - (i % COLS) / COLS;
      const wait = (jitter[i] * 0.3 + lead * 0.7) * STAGGER;
      const t = THREE.MathUtils.clamp((burst.age - wait) / FLIGHT, 0, 1);
      const gone = THREE.MathUtils.clamp((revealed - jitter[i] * REVEAL * 0.5) / (REVEAL * 0.5), 0, 1);
      fly(burst.mesh, i, burst.id, i, t * (1.5 - 0.5 * t), t > 0 ? 1.02 * (1 - gone) : 0, 0.05 + (burst.order % 3) * 0.07);
    }
  }

  function drawTrickle() {
    trickle.flights.forEach((f, i) => {
      const t = Math.min(1, f.age / TRICKLE_LIFE);
      fly(trickle.mesh, i, f.id, f.cell, t, Math.min(1, t * 8) * (1 - THREE.MathUtils.smoothstep(t, 0.93, 1)), 0.05);
    });
  }

  function send(id) {
    const burst = bursts.find((x) => x.age < 0) ?? bursts.reduce((x, y) => (x.order < y.order ? x : y));
    if (burst.age >= 0) onScreen = burst.id;
    Object.assign(burst, { id, age: 0, order: ++sent });
    burst.mesh.visible = true;
  }

  function playInUse() {
    const used = new Set([live, onScreen, ...bursts.filter((x) => x.age >= 0).map((x) => x.id)]);
    for (const [id, { video }] of Object.entries(feeds)) {
      if (playing && visible && used.has(id)) video.play().catch(() => {});
      else video.pause();
    }
  }

  function still() {
    // Without motion, show the new picture at once and the trickle caught mid-flight.
    for (const burst of bursts) {
      burst.age = -1;
      burst.mesh.visible = false;
    }
    trickle.flights.forEach((f, i) => Object.assign(f, { id: live, age: ((i + 0.5) / TRICKLE) * TRICKLE_LIFE }));
    onScreen = live;
    drawTrickle();
  }

  function select(id) {
    const changed = id !== live;
    live = id;
    selectedAt = clock;
    for (const [key, { cam }] of Object.entries(feeds)) {
      cam.view.material.opacity = key === id ? 0.15 : 0;
      cam.lamp.visible = key === id;
    }
    for (const el of labels) el.setAttribute('aria-pressed', String(el.dataset.cam === id));
    if (!playing) still();
    else if (changed) {
      feeds[id].video.currentTime = 0;
      send(id);
    }
    onLive(id);
    playInUse();
    dirty = true;
  }

  let stacked = false;
  function layout() {
    const { clientWidth: w, clientHeight: h } = stage;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(w, h, false);
    stacked = w / h < 1.15;
    office.group.position.copy(stacked ? V(-5.8, 0, 18.6) : V(7.6, 0, 0.6));
    const direction = (stacked ? V(0.16, 0.74, 1) : V(0.22, 0.5, 1)).normalize();
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    camera.position.copy(direction);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    // Pull back until everything that matters fits, whatever the stage's shape.
    const right = V(1, 0, 0).applyQuaternion(camera.quaternion);
    const up = V(0, 1, 0).applyQuaternion(camera.quaternion);
    const points = [];
    const span = (x0, x1, y1, z0, z1) => {
      for (const x of [x0, x1]) for (const y of [0, y1]) for (const z of [z0, z1]) points.push(V(x, y, z));
    };
    span(-12.8, 0.8, stacked ? 5 : 4.4, stacked ? -6 : -3.5, 6.6);
    const o = office.group.position;
    span(o.x - 4, o.x + 4, 4.5, o.z - 3.2, o.z + 3.2);
    const ty = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * 0.96, tx = ty * camera.aspect;
    const target = V(-2, 0, 1);
    let distance = 40;
    for (let i = 0; i < 14; i++) {
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (const p of points) {
        const d = p.clone().sub(target), depth = distance - d.dot(direction);
        const sx = d.dot(right) / depth / tx, sy = d.dot(up) / depth / ty;
        minX = Math.min(minX, sx); maxX = Math.max(maxX, sx);
        minY = Math.min(minY, sy); maxY = Math.max(maxY, sy);
      }
      target.addScaledVector(right, ((minX + maxX) / 2) * tx * distance);
      target.addScaledVector(up, ((minY + maxY) / 2) * ty * distance);
      distance *= Math.max((maxX - minX) / 2, (maxY - minY) / 2);
    }
    camera.position.copy(target).addScaledVector(direction, distance);
    camera.updateMatrixWorld();
    scene.updateMatrixWorld(true);
    for (const el of labels) {
      const { cam } = feeds[el.dataset.cam];
      cam.group.getWorldPosition(a);
      // Hang these two under their cameras, clear of the animals.
      const below = 'below' in el.dataset;
      el.classList.toggle('below', below);
      a.y += below ? -0.35 : 0.35;
      a.project(camera);
      const half = el.offsetWidth / 2 + 8;
      el.style.left = `${Math.min(w - half, Math.max(half, ((a.x + 1) / 2) * w))}px`;
      el.style.top = `${((1 - a.y) / 2) * h}px`;
    }
    if (!playing) still();
    dirty = true;
  }

  function tick(now) {
    requestAnimationFrame(tick);
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (!visible || (!playing && !dirty)) return;
    if (playing) {
      clock += dt;
      if (touring && clock - selectedAt >= TOUR) select(TOUR_ORDER[(TOUR_ORDER.indexOf(live) + 1) % TOUR_ORDER.length]);
      for (const burst of bursts) {
        if (burst.age < 0) continue;
        burst.age += dt;
        if (burst.age >= FLIGHT + STAGGER && burst.id !== onScreen && burst.order === Math.max(...bursts.filter((x) => x.age >= FLIGHT + STAGGER).map((x) => x.order))) {
          onScreen = burst.id;
          laughUntil = clock + 1.4;
        }
        if (burst.age >= FLIGHT + STAGGER + REVEAL) {
          burst.age = -1;
          burst.mesh.visible = false;
          playInUse();
        } else drawBurst(burst);
      }
      for (const f of trickle.flights) {
        f.age += dt;
        if (f.age >= TRICKLE_LIFE) Object.assign(f, { id: live, age: f.age - TRICKLE_LIFE, cell: Math.floor(Math.random() * TILES) });
      }
      drawTrickle();
      for (const [id, { cam }] of Object.entries(feeds)) {
        const since = clock - selectedAt;
        const pop = id === live && since < 0.4 && sent ? 1 + Math.sin((since / 0.4) * Math.PI) * 0.7 : 1;
        cam.group.scale.setScalar(pop);
        cam.view.scale.setScalar(1 / pop);
      }
      home.jay.rotation.y = 0.5 + Math.sin(clock * 1.3) * 0.35;
      home.jay.rotation.x = Math.max(0, Math.sin(clock * 2.1)) * 0.25;
      home.hens.forEach((hen, i) => { hen.rotation.x = Math.max(0, Math.sin(clock * 2.6 + i * 2)) * 0.45; });
      home.raccoon.head.rotation.y = -0.05 + Math.sin(clock * 0.9) * 0.3;
      home.raccoon.head.rotation.x = Math.max(0, Math.sin(clock * 1.7)) * 0.2;
      home.raccoon.tail.rotation.y = Math.sin(clock * 1.4) * 0.22;
      const laughing = clock < laughUntil;
      office.people.forEach((p, i) => {
        p.position.y = laughing ? Math.abs(Math.sin(clock * 11 + i)) * 0.13 : 0;
        p.rotation.z = laughing ? Math.sin(clock * 7 + i * 2) * 0.08 : 0;
      });
    }
    if (screen.material.map !== feeds[onScreen].map) {
      screen.material.map = feeds[onScreen].map;
      screen.material.needsUpdate = true; // video and still textures compile differently
    }
    renderer.render(scene, camera);
    dirty = false;
  }

  for (const el of labels) el.addEventListener('click', () => {
    touring = false;
    select(el.dataset.cam);
  });
  new ResizeObserver(layout).observe(stage);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    dirty = true;
    playInUse();
  }).observe(stage);
  layout();
  select(live);
  requestAnimationFrame(tick);
  return {
    setPlaying(next) {
      playing = next;
      playInUse();
      dirty = true;
    },
  };
}
