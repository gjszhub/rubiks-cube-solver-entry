# Rubik's Cube solver — make.fun bounty rubiks-cube-solver-01-run-20261129

Kociemba two-phase solver, restructured: enumerate every phase-1 arrival at depth
<= 11, sort by (d1 + d2min), solve phase 2 optimally (IDA* with the kit's pruning
tables) for the most promising first — over 6 views (3 axes x inverse). Deterministic
(all cutoffs are node counts, never the clock).

## Measured (practice set, kit scorer)

- **Score 715,552** — passed 1, answered 10/10. Lengths 16–20 (avg ~18.5).
- Baseline house two-phase 1.0.0: 564,967. Six-view two-phase (public): 715,552.
- Runtime ~15 s local (limit 60 s); repo 33 KB (limit 1 MiB); two runs byte-identical.

## Run

```sh
MAKEFUN_INPUT_DIR=<kit>/practice/input MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Status (30 Nov 2026)

- **NOT submitted** — below the 820,000 submit bar (top-50 needs ~800k+; top live
  843,270). The two-phase approach is exhausted at this depth:
  - D1=12 polish adds 0 on top of 6-view D1=11; D1=12 single-view is 662,198.
  - 6-view D1=12 reaches 745,064 but takes 183 s — over the 60 s wall, so it
    cannot be submitted as-is (a timeout scores 0). Its gains are concentrated
    in 3 cubes/views (i002 id+inv 19→17, i003 rz 18→16, i007 rz+inv 20→19).
  - D1=13 enumeration alone costs >300M nodes (>15 s per view) — infeasible.
  - Symmetry pruning of phase-1 was tried and is INVALID (a symmetry maps the
    starting cube S to a different cube s(S); empirically returned null for 4/10
    cubes). Roll views add 0 (exhaustive D1=11 is roll-invariant).
- Tuesday: the 820k tier needs a near-optimal solver (avg ~16.5 moves), not a
  deeper two-phase. Candidates: a stronger phase-1 heuristic (joint flip/twist
  table) to make D1=13 affordable, or a legitimate optimal-solver implementation
  that fits 1 MiB / 60 s / determinism (the bounty itself names min2phase, Cube
  Explorer, kociemba, cube20's optimal solver as existing stronger tools).

## Files

- `main.ts` — driver (reads /input, writes /output, verifies every solution).
- `cube.mjs` — cubie model (kit, cubejs MIT).
- `tables.mjs` — Kociemba coordinates, move tables, pruning tables (kit, MIT).
- `search.mjs` — the restructured two-phase search.
- `views.mjs` — whole-cube rotations (3 axes) + cube inverse, verified 40/40.
- `LICENSE`, `NOTICE` — cubejs / kit attribution.
