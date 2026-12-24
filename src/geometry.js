import { Vec2 } from "wtc-math"
import { checkNumber, checkPositive } from "./options.js"

/**
 * @typedef {import("./index.js").Bounds} Bounds
 * @typedef {import("./index.js").Primitive} Primitive
 * @typedef {{arc: false, from: Vec2, to: Vec2, dir: Vec2, span: number}} Segment `span` is its length.
 * @typedef {{arc: true, centre: Vec2, r: number, a0: number, span: number, full: boolean}} Arc
 *   Runs from angle `a0` through `span` radians, in the direction of increasing angle.
 * @typedef {Segment | Arc} Prim
 */

const TAU = Math.PI * 2
// Below this sine, two page-length lines never diverge by more than the tolerance.
const PARALLEL = 1e-7
const TOUCH = 1e-7

/** @type {(a: number, n: number) => number} */
const mod = (a, n) => ((a % n) + n) % n

/** @type {(from: Vec2, to: Vec2) => Segment} */
const line = (from, to) => {
  const dir = to.subtractNew(from)
  const span = dir.length
  return { arc: false, from, to, dir: dir.normalise(), span }
}

/** @type {(centre: Vec2, r: number, a0?: number, span?: number) => Arc} */
const curve = (centre, r, a0 = 0, span = TAU) => ({
  arc: true,
  centre,
  r,
  a0,
  span,
  full: span > TAU - 1e-9,
})

/**
 * A straight line, to pass to `add` in a custom grid.
 * @param {number} x1
 * @param {number} y1
 * @param {number} x2
 * @param {number} y2
 * @returns {Primitive}
 * @throws {RangeError} A `RangeError` when a coordinate isn't a finite number.
 */
const segment = (x1, y1, x2, y2) => {
  // Checked first, because Vec2 turns NaN into 0.
  for (const v of [x1, y1, x2, y2]) checkNumber("A segment's coordinate", v)
  return line(new Vec2(x1, y1), new Vec2(x2, y2))
}

/**
 * Part of a circle, or all of it, to pass to `add` in a custom grid.
 * @param {number} cx Centre.
 * @param {number} cy Centre.
 * @param {number} r Radius, above 0.
 * @param {number} [start=0] Start angle in radians. 0 points right, and angles increase clockwise on screen.
 * @param {number} [sweep] Radians to turn through, a full circle by default; negative goes anticlockwise.
 * @returns {Primitive}
 * @throws {RangeError} A `RangeError` when a value isn't a finite number, or the radius isn't above 0.
 */
const arc = (cx, cy, r, start = 0, sweep = TAU) => {
  checkNumber("An arc's centre", cx)
  checkNumber("An arc's centre", cy)
  checkPositive("An arc's radius", r)
  checkNumber("An arc's start", start)
  checkNumber("An arc's sweep", sweep)
  const a0 = sweep < 0 ? start + sweep : start
  return curve(new Vec2(cx, cy), r, a0, Math.min(Math.abs(sweep), TAU))
}

/**
 * Point at a distance along a primitive.
 * @param {Prim} p
 * @param {number} t Page units along a segment, radians along an arc.
 */
const pointAt = (p, t) =>
  p.arc
    ? new Vec2(p.r * Math.cos(p.a0 + t), p.r * Math.sin(p.a0 + t)).add(p.centre)
    : p.dir.scaleNew(t).add(p.from)

/**
 * Inverse of `pointAt`.
 * @param {Prim} p
 * @param {Vec2} point
 * @param {number} tol
 * @returns {number} Distance along the primitive, or -1 when the point isn't on it.
 */
const locate = (p, point, tol) => {
  if (!p.arc) {
    const v = point.subtractNew(p.from)
    if (Math.abs(v.cross(p.dir)) > tol) return -1
    const t = v.dot(p.dir)
    if (t < -tol || t > p.span + tol) return -1
    return Math.min(Math.max(t, 0), p.span)
  }
  const v = point.subtractNew(p.centre)
  if (Math.abs(v.length - p.r) > tol) return -1
  const t = mod(v.angle - p.a0, TAU)
  if (p.full || t <= p.span) return t
  const slack = tol / p.r
  if (t - p.span < slack) return p.span
  if (TAU - t < slack) return 0
  return -1
}

/** @type {(p: Prim) => Vec2[]} */
const endpoints = (p) => (p.arc && p.full ? [] : [pointAt(p, 0), pointAt(p, p.span)])

/** @type {(p: Segment, q: Segment, tol: number) => Vec2[]} */
const lineLine = (p, q, tol) => {
  const cross = p.dir.cross(q.dir)
  const v = q.from.subtractNew(p.from)
  if (Math.abs(cross) < PARALLEL) {
    if (Math.abs(v.cross(p.dir)) > tol) return []
    return [...endpoints(p), ...endpoints(q)]
  }
  return [pointAt(p, v.cross(q.dir) / cross)]
}

/** @type {(p: Segment, q: Arc, tol: number) => Vec2[]} */
const lineArc = (p, q, tol) => {
  const v = q.centre.subtractNew(p.from)
  const t = v.dot(p.dir)
  const d = Math.abs(v.cross(p.dir))
  if (d > q.r + TOUCH) return []
  const h = Math.sqrt(Math.max(0, q.r * q.r - d * d))
  if (h < tol / 2) return [pointAt(p, t)]
  return [pointAt(p, t - h), pointAt(p, t + h)]
}

/** @type {(p: Arc, q: Arc, tol: number) => Vec2[]} */
const arcArc = (p, q, tol) => {
  const u = q.centre.subtractNew(p.centre)
  const d = u.length
  if (d < tol && Math.abs(p.r - q.r) < tol) return [...endpoints(p), ...endpoints(q)]
  if (d < TOUCH || d > p.r + q.r + TOUCH || d < Math.abs(p.r - q.r) - TOUCH) return []
  const a = (d * d + p.r * p.r - q.r * q.r) / (2 * d)
  const h = Math.sqrt(Math.max(0, p.r * p.r - a * a))
  u.normalise()
  const middle = u.scaleNew(a).add(p.centre)
  if (h < tol / 2) return [middle]
  const offset = new Vec2(-u.y * h, u.x * h)
  return [middle.addNew(offset), middle.subtractNew(offset)]
}

/**
 * Candidate shared points of two primitives. They're worked out on the infinite
 * line or whole circle, so check each one with `locate`. Overlapping primitives
 * give their endpoints.
 * @param {Prim} p
 * @param {Prim} q
 * @param {number} tol
 * @returns {Vec2[]}
 */
const intersect = (p, q, tol) => {
  if (p.arc) return q.arc ? arcArc(p, q, tol) : lineArc(q, p, tol)
  return q.arc ? lineArc(p, q, tol) : lineLine(p, q, tol)
}

/** @type {(p: Segment, bounds: Bounds, tol: number) => Segment[]} */
const clipSegment = (p, { x0, y0, x1, y1 }, tol) => {
  let t0 = 0
  let t1 = p.span
  const { from, dir } = p
  const sides = [
    [-dir.x, from.x - x0],
    [dir.x, x1 - from.x],
    [-dir.y, from.y - y0],
    [dir.y, y1 - from.y],
  ]
  for (const [d, q] of sides) {
    if (Math.abs(d) < 1e-12) {
      if (q < -tol) return []
    } else if (d < 0) t0 = Math.max(t0, q / d)
    else t1 = Math.min(t1, q / d)
  }
  if (t1 - t0 < tol) return []
  return [line(pointAt(p, t0), pointAt(p, t1))]
}

/** @type {(p: Arc, bounds: Bounds, tol: number) => Arc[]} */
const clipArc = (p, bounds, tol) => {
  const { x0, y0, x1, y1 } = bounds
  const cuts = p.full ? [] : [0, p.span]
  for (const side of frame(bounds)) {
    for (const point of lineArc(side, p, tol)) {
      const t = locate(p, point, tol)
      if (t >= 0 && locate(side, point, tol) >= 0) cuts.push(t)
    }
  }
  /** @type {(point: Vec2) => boolean} */
  const inside = ({ x, y }) => x > x0 - tol && x < x1 + tol && y > y0 - tol && y < y1 + tol
  if (!cuts.length) return inside(pointAt(p, 0)) ? [p] : []

  cuts.sort((a, b) => a - b)
  if (p.full) cuts.push(cuts[0] + TAU)
  const out = []
  for (let i = 1; i < cuts.length; i++) {
    const span = cuts[i] - cuts[i - 1]
    if (span * p.r < tol) continue
    if (inside(pointAt(p, cuts[i - 1] + span / 2)))
      out.push(curve(p.centre, p.r, p.a0 + cuts[i - 1], span))
  }
  return out
}

/**
 * Parts of a primitive that lie inside `bounds`.
 * @type {(p: Prim, bounds: Bounds, tol: number) => Prim[]}
 */
const clip = (p, bounds, tol) =>
  p.arc ? clipArc(p, bounds, tol) : clipSegment(p, bounds, tol)

/**
 * The four sides of `bounds` as segments.
 * @type {(bounds: Bounds) => Segment[]}
 */
const frame = ({ x0, y0, x1, y1 }) => {
  const corners = [new Vec2(x0, y0), new Vec2(x1, y0), new Vec2(x1, y1), new Vec2(x0, y1)]
  return corners.map((corner, i) => line(corner, corners[(i + 1) % 4]))
}

export { TAU, mod, line, curve, segment, arc, pointAt, locate, intersect, clip, frame }
