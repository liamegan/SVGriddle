import { TAU, mod, pointAt } from "./geometry.js"
import { startOf, endOf, headingOf } from "./arrangement.js"

/**
 * @typedef {import("./arrangement.js").Arrangement} Arrangement
 * @typedef {import("./arrangement.js").Edge} Edge
 * @typedef {import("./arrangement.js").Loop} Loop
 * @typedef {import("./geometry.js").Prim} Prim
 */

// Flattened arcs keep at least this many points per turn, however loose the flatness.
const MIN_POINTS_PER_TURN = 8
// Turns this close are a tie, so rounding errors can't pick a stroke's route.
const SAME_TURN = 1e-9

/** @type {(v: number) => number} */
const n = (v) => Math.round(v * 1000) / 1000 || 0

/**
 * Path data for loose segments and arcs.
 * @type {(prims: Prim[]) => string}
 */
const primitivesPath = (prims) =>
  prims
    .map((p) => {
      const start = pointAt(p, 0)
      if (!p.arc) return `M${n(start.x)} ${n(start.y)}L${n(p.to.x)} ${n(p.to.y)}`
      // Halved, because SVG can't draw an arc that ends where it starts.
      const middle = pointAt(p, p.span / 2)
      const end = pointAt(p, p.span)
      const r = n(p.r)
      return `M${n(start.x)} ${n(start.y)}A${r} ${r} 0 0 1 ${n(middle.x)} ${n(middle.y)}A${r} ${r} 0 0 1 ${n(end.x)} ${n(end.y)}`
    })
    .join("")

/**
 * Path data for connected half-edges, joining pieces of the same line or arc.
 * @type {(arrangement: Arrangement, halfEdges: Loop) => string}
 */
const halfEdgesPath = ({ vertices, edges }, halfEdges) => {
  /** @type {Array<{e: Edge, back: number, end: number, span: number}>} */
  const pieces = []
  for (const h of halfEdges) {
    const e = edges[h >> 1]
    const back = h & 1
    const end = endOf(edges, h)
    const last = pieces[pieces.length - 1]
    const joins = last && last.e.src === e.src && last.back === back
    if (joins && (!e.arc || last.span + e.span < Math.PI)) {
      last.end = end
      last.span += e.span
    } else pieces.push({ e, back, end, span: e.span })
  }
  const start = startOf(edges, halfEdges[0])
  let d = `M${n(vertices[start].x)} ${n(vertices[start].y)}`
  for (const { e, back, end, span } of pieces) {
    const to = `${n(vertices[end].x)} ${n(vertices[end].y)}`
    if (e.arc)
      d += `A${n(e.r)} ${n(e.r)} 0 ${span > Math.PI ? 1 : 0} ${back ? 0 : 1} ${to}`
    else d += `L${to}`
  }
  return pieces[pieces.length - 1].end === start ? `${d}Z` : d
}

/**
 * Points around one loop, with arcs flattened. The last point isn't the first repeated.
 * @type {(arrangement: Arrangement, loop: Loop, flatness: number) => Array<[number, number]>}
 */
const loopPoints = ({ vertices, edges }, loop, flatness) => {
  /** @type {Array<[number, number]>} */
  const points = []
  for (const h of loop) {
    const e = edges[h >> 1]
    const { x, y } = vertices[startOf(edges, h)]
    points.push([x, y])
    if (!e.arc) continue
    // The angle whose chord strays from the arc by exactly the flatness.
    const widest = 2 * Math.acos(1 - Math.min(flatness / e.r, 1))
    const steps = Math.ceil(e.span / Math.min(widest, TAU / MIN_POINTS_PER_TURN))
    for (let i = 1; i < steps; i++) {
      const a = e.a0 + e.span * (h & 1 ? 1 - i / steps : i / steps)
      points.push([e.cx + e.r * Math.cos(a), e.cy + e.r * Math.sin(a)])
    }
  }
  return points
}

/**
 * Joins edges into as few pen strokes as practical, going straight on at
 * junctions where possible. Every edge is used exactly once.
 * @param {Arrangement} arrangement
 * @param {Iterable<number>} edgeIds
 * @returns {Loop[]} Lists of connected half-edges.
 */
const chainEdges = ({ edges }, edgeIds) => {
  const free = new Set(edgeIds)
  /** @type {Map<number, number[]>} */
  const at = new Map()
  for (const id of free) {
    for (const h of [id * 2, id * 2 + 1]) {
      const v = startOf(edges, h)
      const list = at.get(v)
      if (list) list.push(h)
      else at.set(v, [h])
    }
  }
  /** @type {(v: number) => Loop} */
  const walk = (v) => {
    /** @type {Loop} */
    const chain = []
    for (;;) {
      const options = (at.get(v) ?? []).filter((h) => free.has(h >> 1))
      if (!options.length) return chain
      let best = options[0]
      if (chain.length && options.length > 1) {
        const heading = headingOf(edges, chain[chain.length - 1] ^ 1) + Math.PI
        /** @type {(h: number) => number} */
        const turn = (h) =>
          Math.abs(mod(headingOf(edges, h) - heading + Math.PI, TAU) - Math.PI)
        best = options.reduce((a, b) => (turn(b) < turn(a) - SAME_TURN ? b : a))
      }
      free.delete(best >> 1)
      chain.push(best)
      v = endOf(edges, best)
    }
  }
  const chains = []
  // A stroke has to start or end at each odd junction, so use those up first.
  const odd = [...at].filter(([, list]) => list.length % 2).map(([v]) => v)
  for (const v of [...odd, ...at.keys()]) {
    for (let chain = walk(v); chain.length; chain = walk(v)) chains.push(chain)
  }
  return chains
}

export { primitivesPath, halfEdgesPath, loopPoints, chainEdges }
