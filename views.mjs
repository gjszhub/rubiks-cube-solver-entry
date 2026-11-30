// Whole-cube views: rotations that change the two-phase axis, and the inverse cube.
// Verified empirically by test-views.mjs (solve view -> map moves back -> original solved).
import { Cube } from './cube.mjs';

const FACES = 'URFDLB';
// facelet slot coords: for face f (0..5), k=0..8 (row-major as seen from outside).
// Returns [x,y,z] position and [nx,ny,nz] outward normal.
function slotCoord(f, k) {
  const r = (k / 3) | 0, c = k % 3;
  switch (f) {
    case 0: return [[c - 1, 1, r - 1], [0, 1, 0]];   // U
    case 1: return [[1, 1 - r, 1 - c], [1, 0, 0]];   // R
    case 2: return [[c - 1, 1 - r, 1], [0, 0, 1]];   // F
    case 3: return [[c - 1, -1, 1 - r], [0, -1, 0]]; // D
    case 4: return [[-1, 1 - r, c - 1], [-1, 0, 0]]; // L
    case 5: return [[1 - c, 1 - r, -1], [0, 0, -1]]; // B
  }
}
const key = (p, n) => p.join(',') + '|' + n.join(',');
const slotIndex = new Map();
for (let f = 0; f < 6; f++) for (let k = 0; k < 9; k++) {
  const [p, n] = slotCoord(f, k);
  slotIndex.set(key(p, n), f * 9 + k);
}
// Rotation matrices as functions on [x,y,z].
const RX = ([x, y, z]) => [x, -z, y];   // +90 about R axis: U->F, F->D, D->B, B->U
const RZ = ([x, y, z]) => [-y, x, z];   // +90 about F axis: R->U, U->L, L->D, D->R
const RY = ([x, y, z]) => [z, y, -x];   // +90 about U axis: F->R, R->B, B->L, L->F (axis unchanged)
const RINV = (R) => ([x, y, z]) => {
  // inverse rotation by trying all: brute force via the three known inverses
  return null;
};
// Inverse rotations (computed by applying the forward rotation 3x is wrong for reflections; use matrix inverse directly).
const RXi = ([x, y, z]) => [x, z, -y];
const RZi = ([x, y, z]) => [y, -x, z];
const RYi = ([x, y, z]) => [-z, y, x];

function faceOfNormal(n) {
  if (n[0] === 1) return 1; if (n[0] === -1) return 4;
  if (n[1] === 1) return 0; if (n[1] === -1) return 3;
  if (n[2] === 1) return 2; return 5;
}

// Build a view transform for rotation R with inverse Ri.
// Returns { name, applyFacelets(s), mapMoveBack(m) }.
function makeRotation(name, R, Ri) {
  const src = new Int32Array(54); // src[dest] = source slot
  for (let f = 0; f < 6; f++) for (let k = 0; k < 9; k++) {
    const [p, n] = slotCoord(f, k);
    const s = slotIndex.get(key(Ri(p), Ri(n)));
    if (s === undefined) throw new Error('bad rotation');
    src[f * 9 + k] = s;
  }
  // relabel: color c (face whose centre color it is) moves to face R(c).
  const relabel = new Array(6);
  for (let f = 0; f < 6; f++) {
    const [, n] = slotCoord(f, 4); // centre normal = face normal
    relabel[f] = faceOfNormal(R(n));
  }
  // move back: transformed face g is physical face Ri(g).
  const backFace = new Array(6);
  for (let g = 0; g < 6; g++) {
    const [, n] = slotCoord(g, 4);
    backFace[g] = faceOfNormal(Ri(n));
  }
  return {
    name,
    applyFacelets(s) {
      let out = '';
      for (let d = 0; d < 54; d++) out += FACES[relabel[FACES.indexOf(s[src[d]])]];
      return out;
    },
    // move number in view coords -> move number in original coords (same power)
    mapMoveBack(m) { return backFace[(m / 3) | 0] * 3 + (m % 3); },
  };
}

export const VIEWS = [
  { name: 'id', applyFacelets: (s) => s, mapMoveBack: (m) => m },
  makeRotation('rx', RX, RXi),   // FB axis becomes UD
  makeRotation('rz', RZ, RZi),   // RL axis becomes UD
];
// NOTE (30 Nov): roll views (rotations about the UD axis, ry/ry2/ry3) were tried and
// removed — the exhaustive D1=11 enumeration is invariant under roll, so they add 0
// to the score and only cost time. Verified: 12 views = 715,552, same as 6 views.

// Cube inverse (Kociemba cubie formula). moveInv maps a solution of the inverse back.
export function invertCube(cube) {
  const inv = new Cube();
  for (let i = 0; i < 8; i++) {
    inv.cp[cube.cp[i]] = i;
    inv.co[cube.cp[i]] = (3 - cube.co[i]) % 3;
  }
  for (let i = 0; i < 12; i++) {
    inv.ep[cube.ep[i]] = i;
    inv.eo[cube.ep[i]] = cube.eo[i];
  }
  return inv;
}
// Invert a move sequence: reverse order, invert each move's power (0<->2, 1 stays).
export function invertMoves(moves) {
  const out = [];
  for (let i = moves.length - 1; i >= 0; i--) {
    const m = moves[i];
    out.push(((m / 3) | 0) * 3 + (m % 3 === 1 ? 1 : 2 - (m % 3)));
  }
  return out;
}
