# Rubik's Cube solver — make.fun bounty rubiks-cube-solver-01-run-20261129

Kociemba two-phase solver, restructured: enumerate every phase-1 arrival at depth
<= 12, sort by (d1 + d2min), solve phase 2 optimally (IDA* with the kit's pruning
tables) for the most promising first — over 6 views (3 axes x inverse). Deterministic
(all cutoffs are node counts, never the clock).

## Measured (practice set, kit scorer)

- **Score 745,064** — passed 1, answered 10/10. Lengths 16–20 (avg 18.0).
- Baseline house two-phase 1.0.0: 564,967. Six-view two-phase (public): 715,552.
- Runtime ~39 s local (limit 60 s); repo 39 KB (limit 1 MiB); two runs byte-identical.

## What changed 1 Dec (Tuesday iteration)

- Added a joint (flip,twist) pruning table (min2phase-style, 2048×2187, builds in
  ~0.7 s). It strengthens the phase-1 lower bound and cuts enumeration ~3.4x
  (D1=12: 23.6M → 7.1M nodes/view) — that is what makes depth 12 fit the wall:
  6-view D1=12 used to take 183 s, now ~39 s, same score.
- Micro-optimised the phase-1 DFS (dist1 computed once per node, precomputed
  slice move table): ~1.3x faster, ~19M nodes/s.

## Status (1 Dec 2026)

- **NOT submitted** — 745,064 is below the 820,000 submit bar (top-50 needs
  ~800k+; top live 843,270; 525 entries ≥820k on practice).
- A depth-13 pass was built and measured 1 Dec: it reaches the optimal 15–17 on
  i002, i004, i006, i007 (e.g. i004 20→15) and ~822k if run on all cubes/views —
  but it costs ~6 s per view and the winning view is not predictable from
  shallower search (D1=11/D1=12 best axis predicts the D1=13 winner in only
  ~half the cubes), so it cannot fit the 60 s wall. A capped D1=13 enumeration
  (ordered or not) misses the good arrivals and scores worse.
- The 820k tier needs a near-optimal solver (avg ~16.5 moves) or ~10x more
  compute than 60 s of JS allows (a WASM toolchain is not available on this VM).
- Symmetry pruning of phase-1 was tried and is INVALID (a symmetry maps the
  starting cube S to a different cube s(S); empirically returned null for 4/10
  cubes). Roll views add 0 (exhaustive D1 enumeration is roll-invariant).
  A phase-2-distance prune during phase-1 was tested and is INVALID too
  (violates the bound on 60/195 solution prefixes, worst by 7).

## Run

```sh
MAKEFUN_INPUT_DIR=<kit>/practice/input MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Files

- `main.ts` — driver (reads /input, writes /output, verifies every solution).
- `cube.mjs` — cubie model (kit, cubejs MIT).
- `tables.mjs` — Kociemba coordinates, move tables, pruning tables (kit, MIT)
  plus the joint (flip,twist) table.
- `search.mjs` — the restructured two-phase search.
- `views.mjs` — whole-cube rotations (3 axes) + cube inverse, verified 40/40.
- `LICENSE`, `NOTICE` — cubejs / kit attribution.
