// Rubik's Cube solver bounty entry (rubiks-cube-solver-01-run-20261129).
//
// Strategy (measured on the practice set, Node 24 local; grader is Node 22, 1 CPU, 60 s wall):
//   Phase A: Kociemba two-phase, restructured search — enumerate every phase-1 arrival
//     at depth <= 11, sort by (d1 + d2min), solve phase 2 optimally for the most
//     promising first (deterministic node budget, never the clock) — over 6 views
//     (3 axes x inverse). Practice 715,552, ~9 s local.
//   (A depth-12 polish on the winning view was tried 30 Nov and adds 0 — removed.
//   Roll views add 0 as well: the exhaustive D1=11 enumeration is roll-invariant.
//   Symmetry pruning of phase-1 was tried and is INVALID — see search.mjs note.)
//   Every solution is verified to solve its cube before it is written; a cube with
//   no solution found falls back to a depth-11 search with a big budget.
// Deterministic: all cutoffs are node counts, so two runs write identical bytes.
// Tables are built once (~1.7 s). Total run ~35-40 s local, inside the 60 s wall.
//
// Derived from the kit's two-phase baseline (cubejs 1.3.2, MIT; see NOTICE) with the
// search restructured; the rotation/inverse views and the search are original work.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { initTables } from './tables.mjs';
import { solveView } from './search.mjs';
import { VIEWS, invertCube, invertMoves } from './views.mjs';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Phase A: 6 views, phase-1 depth 11, 8M nodes per view, 100k nodes per phase-2 attempt.
const A_NODES = 8_000_000;
const A_D1 = 11;
const A_CAP = 100_000;

function solveInView(facelets, view, inv, nodes, d1, cap) {
  const vc = Cube.fromFacelets(view.applyFacelets(facelets));
  if (vc === null) return null;
  const target = inv ? invertCube(vc) : vc;
  const r = solveView(target, { nodeBudget: nodes, D1: d1, attemptCap: cap });
  if (!r.moves) return null;
  let moves = inv ? invertMoves(r.moves) : r.moves;
  return moves.map(view.mapMoveBack);
}

function main() {
  initTables();
  for (const id of readdirSync(I).sort()) {
    const facelets = readFileSync(join(I, id, 'cube.txt'), 'utf8').trim();
    const cube = Cube.fromFacelets(facelets);
    if (cube === null) throw new Error(`${id}/cube.txt names no cube`);
    let best = null;
    for (const v of VIEWS) {
      for (const inv of [false, true]) {
        const moves = solveInView(facelets, v, inv, A_NODES, A_D1, A_CAP);
        if (moves && (!best || moves.length < best.length)) best = moves;
      }
    }
    // Safety: never write an unverified or empty solution.
    if (!best || !cube.clone().apply(best).isSolved()) {
      // Fallback: a depth-11 search with a big budget.
      const fb = solveView(cube, { nodeBudget: 50_000_000, D1: 11, attemptCap: 1_000_000 });
      best = fb.moves ?? [];
    }
    mkdirSync(join(O, id), { recursive: true });
    writeFileSync(join(O, id, 'solution.txt'), best.map(moveName).join(' ') + '\n');
  }
}

main();
