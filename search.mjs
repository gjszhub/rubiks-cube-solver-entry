// Restructured two-phase search: enumerate every phase-1 arrival at depth <= D1
// (phase-1 enumeration is cheap: ~3M nodes to depth 11), sort arrivals by
// d1 + d2min, and solve phase 2 optimally for the most promising first, with a
// deterministic node budget. This beats the kit solver's fixed DFS order, which
// spends its budget on unpromising phase-2 attempts.
import {
  T, COORD, NEXT1, NEXT2, PARITY_MOVE, N_SLICE1, N_SLICE2,
  dist1of, dist2of, cornerParity, initTables,
} from './tables.mjs';

export function phase1Coords(cube) {
  return {
    flip: COORD.flip.get(cube),
    twist: COORD.twist.get(cube),
    slice: (COORD.FRtoBR.get(cube) / 24) | 0,
    parity: cornerParity(cube),
    urftodlf: COORD.URFtoDLF.get(cube),
    urtoul: COORD.URtoUL.get(cube),
    ubtodf: COORD.UBtoDF.get(cube),
    frtobr: COORD.FRtoBR.get(cube),
  };
}

/** Optimal phase-2 IDA* from coords; returns {len, moves, nodes} or null. */
function solvePhase2(urtodf, urftodlf, frtobr, parity, lastFace, maxLen, budget) {
  const path = new Int8Array(24);
  let nodes = 0;
  let stop = false;
  function rec(depth, togo, a, b, c, p, last) {
    if (++nodes > budget.nodes) { stop = true; return false; }
    if (togo === 0) return dist2of(a, b, c, p) === 0;
    if (dist2of(a, b, c, p) > togo) return false;
    for (const m of NEXT2[last]) {
      path[depth] = m;
      if (rec(depth + 1, togo - 1, T.URtoDF[a * 18 + m], T.URFtoDLF[b * 18 + m], T.FRtoBR[c * 18 + m], PARITY_MOVE[p][m], (m / 3) | 0)) return true;
      if (stop) return false;
    }
    return false;
  }
  const dmin = dist2of(urtodf, urftodlf, frtobr, parity);
  for (let d = dmin; d <= maxLen; d++) {
    if (rec(0, d, urtodf, urftodlf, frtobr, parity, lastFace)) return { len: d, moves: Array.from(path.subarray(0, d)), nodes };
    if (stop) return { len: null, nodes, stopped: true };
  }
  return { len: null, nodes };
}

/**
 * Solve one cube (already in view coords). Returns {moves, nodes, best} or {moves:null}.
 * enumBudget: max nodes for the phase-1 enumeration (a cap here still leaves
 *   the phase-2 budget intact, so a capped enumeration can still solve).
 * p2Budget: max nodes for all phase-2 attempts in this view.
 * D1: max phase-1 depth enumerated.
 * orderMoves: when true, explore phase-1 moves in dist1-reducing order, so a
 * node-capped enumeration still reaches the most promising arrivals first.
 */
export function solveView(cube, { enumBudget = 8_000_000, p2Budget = 8_000_000, D1 = 11, attemptCap = Infinity, orderMoves = false } = {}) {
  initTables();
  const c0 = phase1Coords(cube);
  const path = new Int8Array(16);
  const arrivals = []; // {d1, d2min, key, urtodf, urftodlf, frtobr, parity, lastFace, path}
  let nodes = 0;
  let best = null; // {len, moves}
  let bestLen = 23; // only accept <= 22

  // Incremental phase-2 coords along the DFS path.
  function record(depth) {
    // coords after `depth` phase-1 moves (path[0..depth-1])
    let urftodlf = c0.urftodlf, frtobr = c0.frtobr, parity = c0.parity;
    let urtoul = c0.urtoul, ubtodf = c0.ubtodf;
    for (let i = 0; i < depth; i++) {
      const m = path[i];
      urftodlf = T.URFtoDLF[urftodlf * 18 + m];
      frtobr = T.FRtoBR[frtobr * 18 + m];
      parity = PARITY_MOVE[parity][m];
      urtoul = T.URtoUL[urtoul * 18 + m];
      ubtodf = T.UBtoDF[ubtodf * 18 + m];
    }
    const urtodf = T.merge[urtoul * 336 + ubtodf];
    const d2min = dist2of(urtodf, urftodlf, frtobr, parity);
    const key = ((urtodf * 20160 + urftodlf) * 11880 + frtobr) * 2 + parity;
    arrivals.push({ d1: depth, d2min, key, urtodf, urftodlf, frtobr, parity, lastFace: depth === 0 ? 6 : (path[depth - 1] / 3) | 0, path: Array.from(path.subarray(0, depth)) });
  }

  // NOTE (30 Nov): symmetry pruning of the phase-1 DFS was tried and REMOVED — it is
  // not valid here. A symmetry maps the starting cube S to a different cube s(S), so
  // the canonical representative of a phase-1 prefix solves s(S), not S; empirically
  // it returned null for 4/10 practice cubes. The 16 symmetries are still valid as
  // VIEWS (conjugate the cube, solve, conjugate back) — see views.mjs.
  const ordVal = new Int8Array(18);
  const ordMove = new Int8Array(18);
  const flipT = T.flip, twistT = T.twist, sliceN = T.sliceNext;
  (function rec(depth, togo, flip, twist, slice, last) {
    if (++nodes > enumBudget) return;
    const d1 = dist1of(flip, twist, slice);
    if (d1 === 0 && depth > 0) record(depth);
    if (togo === 0) return;
    if (d1 > togo) return;
    const cands = NEXT1[last];
    if (orderMoves) {
      let n = 0;
      for (let k = 0; k < cands.length; k++) {
        const m = cands[k];
        ordMove[n] = m;
        ordVal[n] = dist1of(flipT[flip * 18 + m], twistT[twist * 18 + m], sliceN[slice * 18 + m]);
        n++;
      }
      for (let i = 1; i < n; i++) {
        const mv = ordMove[i], vv = ordVal[i];
        let j = i - 1;
        while (j >= 0 && (ordVal[j] > vv || (ordVal[j] === vv && ordMove[j] > mv))) {
          ordMove[j + 1] = ordMove[j]; ordVal[j + 1] = ordVal[j]; j--;
        }
        ordMove[j + 1] = mv; ordVal[j + 1] = vv;
      }
      for (let k = 0; k < n; k++) {
        const m = ordMove[k];
        path[depth] = m;
        rec(depth + 1, togo - 1, flipT[flip * 18 + m], twistT[twist * 18 + m], sliceN[slice * 18 + m], (m / 3) | 0);
        if (nodes > enumBudget) return;
      }
      return;
    }
    for (const m of cands) {
      path[depth] = m;
      rec(depth + 1, togo - 1, flipT[flip * 18 + m], twistT[twist * 18 + m], sliceN[slice * 18 + m], (m / 3) | 0);
      if (nodes > enumBudget) return;
    }
  })(0, D1, c0.flip, c0.twist, c0.slice, 6);
  if (dist1of(c0.flip, c0.twist, c0.slice) === 0) record(0); // already in G1

  // Sort by (d1 + d2min), dedupe by (d1, key): same coords, keep first path.
  arrivals.sort((a, b) => (a.d1 + a.d2min) - (b.d1 + b.d2min) || a.d2min - b.d2min);
  const seen = new Set();
  const budget = { nodes: 0 };
  const phase2Budget = p2Budget;
  for (const a of arrivals) {
    if (a.d1 + a.d2min >= bestLen) break; // sorted: nothing later can beat best
    const dk = a.d1 + '|' + a.key;
    if (seen.has(dk)) continue;
    seen.add(dk);
    const r = solvePhase2(a.urtodf, a.urftodlf, a.frtobr, a.parity, a.lastFace, bestLen - a.d1 - 1, { nodes: Math.min(phase2Budget - budget.nodes, attemptCap) });
    budget.nodes += r.nodes;
    if (r.len === null) { if (budget.nodes >= phase2Budget) break; continue; } // capped attempt: abandon it, try next arrival
    const total = a.d1 + r.len;
    if (total < bestLen) {
      bestLen = total;
      best = a.path.concat(r.moves);
      if (bestLen <= 15) break; // near par already; don't burn budget
    }
    if (budget.nodes >= phase2Budget) break;
  }
  return { moves: best, nodes: nodes + budget.nodes, bestLen: best ? bestLen : null };
}
