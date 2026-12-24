import { TAU, pointAt, locate, intersect } from "./geometry.js"
import { TooDenseError } from "./errors.js"

// The inner loops here use plain numbers rather than Vec2, because they run
// for every vertex and edge and allocating would dominate.

/**
 * @typedef {import("./index.js").Bounds} Bounds
 * @typedef {import("./geometry.js").Prim} Prim
 * @typedef {{x: number, y: number, seam: boolean}} Vertex `seam` vertices only exist to close a circle that nothing crosses.
 * @typedef {Object} EdgeBase
 * @property {number} a Start vertex.
 * @property {number} b End vertex.
 * @property {number} src Index of the primitive it's part of.
 * @property {number} span Length, or radians for an arc.
 * @property {number} mx Midpoint.
 * @property {number} my Midpoint.
 * @typedef {EdgeBase & {arc: false, angle: number}} LineEdge
 * @typedef {EdgeBase & {arc: true, cx: number, cy: number, r: number, a0: number}} ArcEdge
 * @typedef {LineEdge | ArcEdge} Edge
 * @typedef {number[]} Loop Half-edges in order.
 * @typedef {{loops: Loop[], area: number, home: number, box: Bounds, point: [number, number]}} Region
 *   One enclosed cell: its outline first, then any holes, and a point inside.
 * @typedef {Object} Arrangement
 * @property {Vertex[]} vertices
 * @property {Edge[]} edges
 * @property {Region[]} regions
 * @property {(x: number, y: number) => number} findRegion Gives an index, or -1.
 */

const VERTEX_BIN = 0.05
const SCANLINES = [0.5, 0.4, 0.6, 0.25, 0.75, 0.1, 0.9]

/** @type {(i: number, j: number) => number} */
const binKey = (i, j) => i * 1e7 + j

/** @type {<K, V>(map: Map<K, V[]>, key: K, value: V) => void} */
const pushTo = (map, key, value) => {
  const list = map.get(key)
  if (list) list.push(value)
  else map.set(key, [value])
}

/**
 * Finds or creates vertices, treating points within the tolerance as the same one.
 * @param {number} tol
 * @param {number} maxVertices
 */
const createVertexStore = (tol, maxVertices) => {
  // Never smaller than the tolerance, or each lookup would visit many bins.
  const size = Math.max(VERTEX_BIN, tol)
  /** @type {Vertex[]} */
  const vertices = []
  /** @type {Map<number, number[]>} */
  const bins = new Map()
  /** @type {(point: {x: number, y: number}, seam?: boolean) => number} */
  const get = ({ x, y }, seam = false) => {
    const i1 = Math.floor((x + tol) / size)
    const j1 = Math.floor((y + tol) / size)
    for (let i = Math.floor((x - tol) / size); i <= i1; i++) {
      for (let j = Math.floor((y - tol) / size); j <= j1; j++) {
        for (const id of bins.get(binKey(i, j)) ?? []) {
          const v = vertices[id]
          if (Math.hypot(v.x - x, v.y - y) > tol) continue
          if (!seam) v.seam = false
          return id
        }
      }
    }
    if (vertices.length >= maxVertices) throw new TooDenseError("vertices", maxVertices)
    vertices.push({ x, y, seam })
    pushTo(bins, binKey(Math.floor(x / size), Math.floor(y / size)), vertices.length - 1)
    return vertices.length - 1
  }
  return { vertices, get }
}

/** @type {(bounds: Bounds, count: number) => number} */
const binSizeFor = ({ x0, y0, x1, y1 }, count) =>
  Math.min(20, Math.max(2, Math.sqrt(((x1 - x0) * (y1 - y0)) / Math.max(1, count))))

/**
 * Calls visit(i, j) once for each pair of primitives that pass near each other.
 * @param {Prim[]} prims
 * @param {Bounds} bounds
 * @param {number} tol
 * @param {(i: number, j: number) => void} visit
 */
const eachNearbyPair = (prims, bounds, tol, visit) => {
  const size = binSizeFor(bounds, prims.length)
  /** @type {Map<number, number[]>} */
  const bins = new Map()
  const seen = new Int32Array(prims.length).fill(-1)

  prims.forEach((p, i) => {
    // Walking in bin-sized steps keeps long diagonals and big arcs out of most bins.
    const length = p.arc ? p.span * p.r : p.span
    const steps = Math.max(p.arc ? Math.ceil(p.span / 0.5) : 1, Math.ceil(length / size))
    const pad = tol * 2 + (p.arc ? p.r * (1 - Math.cos(p.span / steps / 2)) : 0)
    const own = new Set()
    let a = pointAt(p, 0)
    for (let s = 1; s <= steps; s++) {
      const b = pointAt(p, (p.span * s) / steps)
      const i1 = Math.floor((Math.max(a.x, b.x) + pad) / size)
      const j0 = Math.floor((Math.min(a.y, b.y) - pad) / size)
      const j1 = Math.floor((Math.max(a.y, b.y) + pad) / size)
      for (let bi = Math.floor((Math.min(a.x, b.x) - pad) / size); bi <= i1; bi++)
        for (let bj = j0; bj <= j1; bj++) own.add(binKey(bi, bj))
      a = b
    }
    for (const key of own) {
      for (const j of bins.get(key) ?? []) {
        if (seen[j] === i) continue
        seen[j] = i
        visit(i, j)
      }
      pushTo(bins, key, i)
    }
  })
}

/**
 * Vertices along one primitive, in order, as [distance along, vertex id].
 * @param {Prim} p
 * @param {Array<[number, number]>} hits
 * @param {ReturnType<typeof createVertexStore>} store
 */
const orderHits = (p, hits, store) => {
  hits.sort((a, b) => a[0] - b[0])
  const out = hits.filter(([, id], i) => i === 0 || id !== hits[i - 1][1])
  if (!p.arc || !p.full) return out

  if (out.length > 1 && out[0][1] === out[out.length - 1][1]) out.pop()
  // A circle needs two vertices to be made of ordinary edges.
  const from = out.length ? out[0][0] : 0
  if (out.length < 1) out.push([from, store.get(pointAt(p, from), true)])
  if (out.length < 2)
    out.push([from + Math.PI, store.get(pointAt(p, from + Math.PI), true)])
  out.push([out[0][0] + TAU, out[0][1]])
  return out
}

/**
 * @param {Prim[]} prims
 * @param {Bounds} bounds
 * @param {number} tol
 * @param {number} maxVertices
 */
const splitIntoEdges = (prims, bounds, tol, maxVertices) => {
  const store = createVertexStore(tol, maxVertices)
  const hits = prims.map((p) =>
    /** @type {Array<[number, number]>} */ (
      p.arc && p.full
        ? []
        : [
            [0, store.get(pointAt(p, 0))],
            [p.span, store.get(pointAt(p, p.span))],
          ]
    )
  )
  eachNearbyPair(prims, bounds, tol, (i, j) => {
    for (const point of intersect(prims[i], prims[j], tol)) {
      const ti = locate(prims[i], point, tol)
      if (ti < 0) continue
      const tj = locate(prims[j], point, tol)
      if (tj < 0) continue
      const id = store.get(point)
      hits[i].push([ti, id])
      hits[j].push([tj, id])
    }
  })

  /** @type {Edge[]} */
  const edges = []
  /** @type {Map<number, Edge[]>} */
  const byEnds = new Map()
  prims.forEach((p, src) => {
    const along = orderHits(p, hits[src], store)
    for (let k = 1; k < along.length; k++) {
      const [t0, a] = along[k - 1]
      const [t1, b] = along[k]
      if (a === b) continue
      const { x: mx, y: my } = pointAt(p, (t0 + t1) / 2)
      // Overlapping grids produce the same edge twice; keep the first.
      const key = Math.min(a, b) * 2 ** 26 + Math.max(a, b)
      const twins = byEnds.get(key) ?? []
      if (twins.some((e) => Math.hypot(e.mx - mx, e.my - my) < tol * 4)) continue
      const base = { a, b, src, span: t1 - t0, mx, my }
      /** @type {Edge} */
      const edge = p.arc
        ? { ...base, arc: true, cx: p.centre.x, cy: p.centre.y, r: p.r, a0: p.a0 + t0 }
        : { ...base, arc: false, angle: p.dir.angle }
      edges.push(edge)
      pushTo(byEnds, key, edge)
    }
  })
  return { vertices: store.vertices, edges }
}

/**
 * Half-edge 2e runs a→b along edge e, and 2e+1 runs b→a.
 * @type {(edges: Edge[], h: number) => number}
 */
const startOf = (edges, h) => (h & 1 ? edges[h >> 1].b : edges[h >> 1].a)

/** @type {(edges: Edge[], h: number) => number} */
const endOf = (edges, h) => startOf(edges, h ^ 1)

/**
 * Direction a half-edge leaves its start vertex.
 * @param {Edge[]} edges
 * @param {number} h
 * @param {number} [s=0] Look this far ahead, which separates curves that are tangent at the vertex.
 */
const headingOf = (edges, h, s = 0) => {
  const e = edges[h >> 1]
  if (!e.arc) return h & 1 ? e.angle + Math.PI : e.angle
  const bend = s / (2 * e.r)
  return h & 1 ? e.a0 + e.span - Math.PI / 2 - bend : e.a0 + Math.PI / 2 + bend
}

/** @type {(vertices: Vertex[], e: Edge) => number} */
const signedArea = (vertices, e) => {
  if (!e.arc) {
    const a = vertices[e.a]
    const b = vertices[e.b]
    return (a.x * b.y - b.x * a.y) / 2
  }
  const a1 = e.a0 + e.span
  const dx = Math.sin(a1) - Math.sin(e.a0)
  const dy = Math.cos(a1) - Math.cos(e.a0)
  return (e.r * (e.r * e.span + e.cx * dx - e.cy * dy)) / 2
}

/** @type {(vertices: Vertex[], edges: Edge[]) => Array<{loop: Loop, area: number}>} */
const traceLoops = (vertices, edges) => {
  /** @type {number[][]} */
  const outgoing = vertices.map(() => [])
  for (let h = 0; h < edges.length * 2; h++) outgoing[startOf(edges, h)].push(h)

  const next = new Int32Array(edges.length * 2)
  for (const list of outgoing) {
    const lengths = list.map((h) => {
      const e = edges[h >> 1]
      return e.span * (e.arc ? e.r : 1)
    })
    const s = Math.min(...lengths) / 2
    const sorted = list
      .map((h) => {
        const a = headingOf(edges, h, s) % TAU
        return [a < 0 ? a + TAU : a, h]
      })
      .sort((p, q) => p[0] - q[0])
    sorted.forEach(([, h], i) => {
      next[h ^ 1] = sorted[(i + sorted.length - 1) % sorted.length][1]
    })
  }

  const loops = []
  const used = new Uint8Array(edges.length * 2)
  for (let start = 0; start < used.length; start++) {
    if (used[start]) continue
    const loop = []
    let area = 0
    for (let h = start; !used[h]; h = next[h]) {
      used[h] = 1
      loop.push(h)
      area += signedArea(vertices, edges[h >> 1]) * (h & 1 ? -1 : 1)
    }
    loops.push({ loop, area })
  }
  return loops
}

/** @type {(vertices: Vertex[], edges: Edge[]) => number[]} */
const labelComponents = (vertices, edges) => {
  const parent = vertices.map((_, i) => i)
  /** @type {(i: number) => number} */
  const find = (i) => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]]
    return i
  }
  for (const { a, b } of edges) parent[find(a)] = find(b)
  return vertices.map((_, i) => find(i))
}

/**
 * Pushes every x where the edge crosses the horizontal line at y. Vertices count
 * as above or below, never on, so a boundary always gives an even number.
 * @type {(vertices: Vertex[], e: Edge, y: number, out: number[]) => void}
 */
const crossingsAt = (vertices, e, y, out) => {
  const a = vertices[e.a]
  const b = vertices[e.b]
  if (!e.arc) {
    if (a.y > y !== b.y > y) out.push(a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x))
    return
  }
  const end = e.a0 + e.span
  let from = e.a0
  let fromY = a.y
  while (from < end) {
    // The next top or bottom of the circle, where y changes direction.
    let to = (Math.floor(from / Math.PI - 0.5 + 1e-9) + 1.5) * Math.PI
    let toY = e.cy + e.r * Math.sin(to)
    if (to >= end - 1e-9) {
      to = end
      toY = b.y
    }
    if (fromY > y !== toY > y) {
      const half = Math.sqrt(Math.max(0, e.r * e.r - (y - e.cy) ** 2))
      out.push(e.cx + (Math.cos((from + to) / 2) > 0 ? half : -half))
    }
    from = to
    fromY = toY
  }
}

/** @type {(vertices: Vertex[], edges: Edge[], loops: Loop[], y: number) => number[]} */
const boundaryXs = (vertices, edges, loops, y) => {
  /** @type {number[]} */
  const xs = []
  for (const loop of loops)
    for (const h of loop) crossingsAt(vertices, edges[h >> 1], y, xs)
  return xs
}

/** @type {(box: Bounds, x: number, y: number) => boolean} */
const inBox = ({ x0, y0, x1, y1 }, x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1

/**
 * Whether a point is inside loops, whose bounds are `box`.
 * @type {(vertices: Vertex[], edges: Edge[], region: {loops: Loop[], box: Bounds}, x: number, y: number) => boolean}
 */
const contains = (vertices, edges, { loops, box }, x, y) =>
  inBox(box, x, y) &&
  boundaryXs(vertices, edges, loops, y).filter((cx) => cx > x).length % 2 === 1

/** @type {(vertices: Vertex[], edges: Edge[], loop: Loop) => Bounds} */
const boundsOf = (vertices, edges, loop) => {
  const box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }
  /** @type {(x: number, y: number) => void} */
  const grow = (x, y) => {
    box.x0 = Math.min(box.x0, x)
    box.y0 = Math.min(box.y0, y)
    box.x1 = Math.max(box.x1, x)
    box.y1 = Math.max(box.y1, y)
  }
  for (const h of loop) {
    const e = edges[h >> 1]
    grow(vertices[e.a].x, vertices[e.a].y)
    grow(vertices[e.b].x, vertices[e.b].y)
    if (!e.arc) continue
    const quarter = Math.PI / 2
    for (let q = Math.ceil(e.a0 / quarter); q * quarter < e.a0 + e.span; q++)
      grow(e.cx + e.r * Math.cos(q * quarter), e.cy + e.r * Math.sin(q * quarter))
  }
  return box
}

/**
 * Middle of the widest horizontal span, so the point stays clear of the edges.
 * @type {(vertices: Vertex[], edges: Edge[], region: {loops: Loop[], box: Bounds}) => [number, number]}
 */
const interiorPoint = (vertices, edges, { loops, box }) => {
  /** @type {[number, number]} */
  let best = [box.x0, box.y0]
  let width = 0
  for (const f of SCANLINES) {
    const y = box.y0 + (box.y1 - box.y0) * f
    const xs = boundaryXs(vertices, edges, loops, y).sort((a, b) => a - b)
    for (let i = 1; i < xs.length; i += 2) {
      if (xs[i] - xs[i - 1] <= width * 1.05) continue
      width = xs[i] - xs[i - 1]
      best = [(xs[i] + xs[i - 1]) / 2, y]
    }
  }
  return best
}

/** @type {(vertices: Vertex[], edges: Edge[], regions: Region[], bounds: Bounds) => Arrangement["findRegion"]} */
const createLocator = (vertices, edges, regions, bounds) => {
  const size = binSizeFor(bounds, regions.length)
  /** @type {Map<number, number[]>} */
  const bins = new Map()
  regions.forEach(({ box }, id) => {
    for (let i = Math.floor(box.x0 / size); i <= Math.floor(box.x1 / size); i++)
      for (let j = Math.floor(box.y0 / size); j <= Math.floor(box.y1 / size); j++)
        pushTo(bins, binKey(i, j), id)
  })
  return (x, y) => {
    const near = bins.get(binKey(Math.floor(x / size), Math.floor(y / size))) ?? []
    for (const id of near) if (contains(vertices, edges, regions[id], x, y)) return id
    return -1
  }
}

/**
 * Overlays primitives into one planar set of vertices, edges and cells.
 * @param {Prim[]} prims Segments and arcs inside `bounds`, including its four sides.
 * @param {{bounds: Bounds, tolerance: number, maxVertices: number}} options
 * @returns {Arrangement}
 * @throws {TooDenseError}
 */
const buildArrangement = (prims, { bounds, tolerance, maxVertices }) => {
  const { vertices, edges } = splitIntoEdges(prims, bounds, tolerance, maxVertices)
  const component = labelComponents(vertices, edges)
  /** @type {Region[]} */
  const regions = []
  const holes = []
  for (const { loop, area } of traceLoops(vertices, edges)) {
    const home = component[startOf(edges, loop[0])]
    if (area > 0) {
      const box = boundsOf(vertices, edges, loop)
      regions.push({ loops: [loop], area, home, box, point: [0, 0] })
    } else holes.push({ loop, area, home })
  }

  // A loop traced backwards is the outside of its component: a hole in whichever
  // cell surrounds it, or the page's own outside when nothing does.
  const outlines = regions.map((region) => ({ ...region, loops: [...region.loops], region }))
  for (const { loop, area, home } of holes) {
    const { x, y } = vertices[startOf(edges, loop[0])]
    let host = null
    for (const o of outlines) {
      if (o.home === home || (host && o.area >= host.area)) continue
      if (contains(vertices, edges, o, x, y)) host = o
    }
    if (!host) continue
    host.region.loops.push(loop)
    host.region.area += area
  }
  for (const region of regions) region.point = interiorPoint(vertices, edges, region)

  return {
    vertices,
    edges,
    regions,
    findRegion: createLocator(vertices, edges, regions, bounds),
  }
}

export { buildArrangement, startOf, endOf, headingOf, contains }
