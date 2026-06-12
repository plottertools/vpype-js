/**
 * Static 2D KD-tree with filtered nearest-neighbor queries. Replaces scipy's
 * KDTree as used by vpype's LineIndex: instead of querying k candidates and
 * periodically rebuilding, we run a best-first search that skips points
 * rejected by the `accept` predicate (e.g. already-consumed lines), which is
 * behaviorally equivalent (returns the nearest accepted point).
 */
export class KDTree2 {
  private readonly xs: Float64Array;
  private readonly ys: Float64Array;
  /** point indices arranged in kd-tree order (median splits) */
  private readonly idx: Uint32Array;
  readonly size: number;

  constructor(xs: Float64Array, ys: Float64Array) {
    if (xs.length !== ys.length) throw new Error("xs and ys must have the same length");
    this.xs = xs;
    this.ys = ys;
    this.size = xs.length;
    this.idx = new Uint32Array(this.size);
    for (let i = 0; i < this.size; i++) this.idx[i] = i;
    if (this.size > 0) this.build(0, this.size - 1, 0);
  }

  private coord(i: number, axis: number): number {
    const p = this.idx[i];
    return axis === 0 ? this.xs[p] : this.ys[p];
  }

  /** Recursively arrange idx so that the median element splits each range. */
  private build(lo: number, hi: number, axis: number): void {
    if (hi <= lo) return;
    const mid = (lo + hi) >> 1;
    this.select(lo, hi, mid, axis);
    this.build(lo, mid - 1, axis ^ 1);
    this.build(mid + 1, hi, axis ^ 1);
  }

  /** Hoare quickselect: place the k-th smallest (by axis coord) at position k. */
  private select(lo: number, hi: number, k: number, axis: number): void {
    const idx = this.idx;
    while (lo < hi) {
      const pivot = this.coord((lo + hi) >> 1, axis);
      let i = lo;
      let j = hi;
      while (i <= j) {
        while (this.coord(i, axis) < pivot) i++;
        while (this.coord(j, axis) > pivot) j--;
        if (i <= j) {
          const tmp = idx[i];
          idx[i] = idx[j];
          idx[j] = tmp;
          i++;
          j--;
        }
      }
      if (k <= j) hi = j;
      else if (k >= i) lo = i;
      else return;
    }
  }

  /**
   * Find the nearest point to (x, y) among points for which `accept` returns
   * true, with distance <= maxDist (Infinity allowed). Returns null if none.
   */
  nearest(
    x: number,
    y: number,
    maxDist: number,
    accept: (index: number) => boolean
  ): { index: number; dist: number } | null {
    if (this.size === 0) return null;
    let bestIdx = -1;
    let bestDistSq = maxDist === Infinity ? Infinity : maxDist * maxDist;

    const visit = (lo: number, hi: number, axis: number): void => {
      if (hi < lo) return;
      const mid = (lo + hi) >> 1;
      const p = this.idx[mid];
      const dx = x - this.xs[p];
      const dy = y - this.ys[p];
      const dSq = dx * dx + dy * dy;
      // bound is inclusive while nothing is found (matches scipy's inclusive
      // distance_upper_bound), strict once we have a candidate
      const qualifies = bestIdx === -1 ? dSq <= bestDistSq : dSq < bestDistSq;
      if (qualifies && accept(p)) {
        bestDistSq = dSq;
        bestIdx = p;
      }
      const delta = axis === 0 ? dx : dy; // query coord minus node coord
      if (delta > 0) {
        visit(mid + 1, hi, axis ^ 1);
        if (delta * delta <= bestDistSq) visit(lo, mid - 1, axis ^ 1);
      } else {
        visit(lo, mid - 1, axis ^ 1);
        if (delta * delta <= bestDistSq) visit(mid + 1, hi, axis ^ 1);
      }
    };
    visit(0, this.size - 1, 0);

    if (bestIdx === -1) return null;
    return { index: bestIdx, dist: Math.sqrt(bestDistSq) };
  }
}
