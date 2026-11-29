import RAPIER from "@dimforge/rapier3d-compat";
import * as THREE from "three";

// Occupancy grid for a ground robot, built by probing the physics world, so
// anything with a fixed collider is an obstacle and nothing else needs to know
// about navigation.

export class NavGrid {
  readonly cell = 0.05;
  readonly cols: number;
  readonly rows: number;
  private blocked: Uint8Array;

  constructor(
    world: RAPIER.World,
    readonly min: THREE.Vector2,
    max: THREE.Vector2,
    radius: number,
  ) {
    this.cols = Math.ceil((max.x - min.x) / this.cell);
    this.rows = Math.ceil((max.y - min.y) / this.cell);
    this.blocked = new Uint8Array(this.cols * this.rows);
    const probe = new RAPIER.Cylinder(0.035, radius);
    const rot = { x: 0, y: 0, z: 0, w: 1 };
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const p = this.center(c, r);
        let hit = false;
        world.intersectionsWithShape(
          { x: p.x, y: 0.05, z: p.y },
          rot,
          probe,
          () => {
            hit = true;
            return false;
          },
          RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC |
            RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC,
        );
        this.blocked[r * this.cols + c] = hit ? 1 : 0;
      }
    }
  }

  center(c: number, r: number) {
    return new THREE.Vector2(
      this.min.x + (c + 0.5) * this.cell,
      this.min.y + (r + 0.5) * this.cell,
    );
  }

  cellOf(p: THREE.Vector2): [number, number] {
    return [
      Math.floor((p.x - this.min.x) / this.cell),
      Math.floor((p.y - this.min.y) / this.cell),
    ];
  }

  free(c: number, r: number) {
    return (
      c >= 0 &&
      r >= 0 &&
      c < this.cols &&
      r < this.rows &&
      !this.blocked[r * this.cols + c]
    );
  }

  isFree(p: THREE.Vector2) {
    return this.free(...this.cellOf(p));
  }

  // Closest free cell to p (breadth-first), or null if none within reach.
  nearestFree(p: THREE.Vector2, maxSteps = 4000): [number, number] | null {
    const [c0, r0] = this.cellOf(p);
    if (this.free(c0, r0)) {
      return [c0, r0];
    }
    const seen = new Set([r0 * this.cols + c0]);
    const queue: Array<[number, number]> = [[c0, r0]];
    // Array iterators are live, so cells pushed below are visited too.
    for (const [i, [c, r]] of queue.entries()) {
      if (i >= maxSteps) {
        break;
      }
      for (const [dc, dr] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const) {
        const nc = c + dc;
        const nr = r + dr;
        const key = nr * this.cols + nc;
        if (
          nc < 0 ||
          nr < 0 ||
          nc >= this.cols ||
          nr >= this.rows ||
          seen.has(key)
        ) {
          continue;
        }
        if (this.free(nc, nr)) {
          return [nc, nr];
        }
        seen.add(key);
        queue.push([nc, nr]);
      }
    }
    return null;
  }

  lineFree(a: THREE.Vector2, b: THREE.Vector2) {
    const steps = Math.ceil(a.distanceTo(b) / (this.cell * 0.5));
    const p = new THREE.Vector2();
    for (let i = 0; i <= steps; i++) {
      p.lerpVectors(a, b, i / Math.max(steps, 1));
      if (!this.isFree(p)) {
        return false;
      }
    }
    return true;
  }

  // A* over 8-connected cells, then string-pulled to a few waypoints.
  path(from: THREE.Vector2, to: THREE.Vector2): Array<THREE.Vector2> | null {
    const start = this.nearestFree(from);
    const goal = this.nearestFree(to);
    if (!start || !goal) {
      return null;
    }
    const n = this.cols * this.rows;
    const g = new Float32Array(n).fill(Infinity);
    const parent = new Int32Array(n).fill(-1);
    const closed = new Uint8Array(n);
    const startKey = start[1] * this.cols + start[0];
    const goalKey = goal[1] * this.cols + goal[0];
    const h = (k: number) => {
      const dx = Math.abs((k % this.cols) - goal[0]);
      const dy = Math.abs(Math.floor(k / this.cols) - goal[1]);
      return Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy);
    };
    const heap = new MinHeap();
    g[startKey] = 0;
    heap.push(startKey, h(startKey));
    while (heap.size > 0) {
      const k = heap.pop();
      if (k === goalKey) {
        break;
      }
      if (closed[k]) {
        continue;
      }
      closed[k] = 1;
      const c = k % this.cols;
      const r = Math.floor(k / this.cols);
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if ((dc === 0 && dr === 0) || !this.free(c + dc, r + dr)) {
            continue;
          }
          // No corner cutting.
          if (
            dc !== 0 &&
            dr !== 0 &&
            (!this.free(c + dc, r) || !this.free(c, r + dr))
          ) {
            continue;
          }
          const nk = (r + dr) * this.cols + (c + dc);
          const cost =
            (g[k] ?? Infinity) + (dc !== 0 && dr !== 0 ? Math.SQRT2 : 1);
          if (cost < (g[nk] ?? Infinity)) {
            g[nk] = cost;
            parent[nk] = k;
            heap.push(nk, cost + h(nk));
          }
        }
      }
    }
    if (parent[goalKey] === -1 && goalKey !== startKey) {
      return null;
    }
    const cells: Array<THREE.Vector2> = [];
    for (let k = goalKey; k !== -1; k = parent[k] ?? -1) {
      cells.push(this.center(k % this.cols, Math.floor(k / this.cols)));
    }
    cells.reverse();
    // String pulling: keep only the waypoints needed for line of sight.
    const first = cells[0];
    if (!first) {
      return null;
    }
    const out = [first];
    let anchor = first;
    let prev = first;
    for (const [i, cell] of cells.entries()) {
      if (i >= 2 && !this.lineFree(anchor, cell)) {
        anchor = prev;
        out.push(prev);
      }
      prev = cell;
    }
    if (cells.length > 1) {
      out.push(prev);
    }
    return out;
  }

  // Back-and-forth lanes across a rectangle, keeping only reachable stretches.
  coverage(min: THREE.Vector2, max: THREE.Vector2, spacing: number) {
    const points: Array<THREE.Vector2> = [];
    let flip = false;
    for (let z = min.y + spacing / 2; z < max.y; z += spacing) {
      const runs: Array<[THREE.Vector2, THREE.Vector2]> = [];
      let runStart: THREE.Vector2 | null = null;
      let last: THREE.Vector2 | null = null;
      for (let x = min.x; x <= max.x; x += this.cell) {
        const p = new THREE.Vector2(x, z);
        if (this.isFree(p)) {
          runStart ??= p;
          last = p;
        } else if (runStart && last) {
          runs.push([runStart, last]);
          runStart = null;
        }
      }
      if (runStart && last) {
        runs.push([runStart, last]);
      }
      const lane = runs.filter(([a, b]) => a.distanceTo(b) > 0.1).flat();
      points.push(...(flip ? lane.reverse() : lane));
      flip = !flip;
    }
    return points;
  }
}

class MinHeap {
  private keys: Array<number> = [];
  private prios: Array<number> = [];
  get size() {
    return this.keys.length;
  }
  push(key: number, prio: number) {
    let i = this.keys.length;
    this.keys.push(key);
    this.prios.push(prio);
    while (i > 0) {
      const p = (i - 1) >> 1;
      const pp = this.prios[p] ?? 0;
      if (pp <= prio) {
        break;
      }
      this.keys[i] = this.keys[p] ?? 0;
      this.prios[i] = pp;
      i = p;
    }
    this.keys[i] = key;
    this.prios[i] = prio;
  }
  pop() {
    // Only called when size > 0, so the fallbacks never apply.
    const top = this.keys[0] ?? -1;
    const key = this.keys.pop() ?? -1;
    const prio = this.prios.pop() ?? 0;
    const n = this.keys.length;
    if (n > 0) {
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        let mp = prio;
        const lp = this.prios[l] ?? Infinity;
        if (l < n && lp < mp) {
          m = l;
          mp = lp;
        }
        const rp = this.prios[r] ?? Infinity;
        if (r < n && rp < mp) {
          m = r;
          mp = rp;
        }
        if (m === i) {
          break;
        }
        this.keys[i] = this.keys[m] ?? 0;
        this.prios[i] = mp;
        i = m;
      }
      this.keys[i] = key;
      this.prios[i] = prio;
    }
    return top;
  }
}
