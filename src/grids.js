import { Vec2, degToRad } from "wtc-math"
import { TAU, line, curve, clip } from "./geometry.js"
import { checkNumber, checkPositive, checkNotNegative, checkCount } from "./options.js"
import { gridParams, defaultsOf } from "./params.js"
import { TooDenseError } from "./errors.js"

/**
 * @typedef {import("./index.js").Bounds} Bounds
 * @typedef {import("./index.js").Grid} Grid
 * @typedef {import("./index.js").GridType} GridType
 * @typedef {import("./geometry.js").Prim} Prim
 * @typedef {Record<string, number>} Values A grid whose numbers have been checked.
 * @typedef {(grid: Values, bounds: Bounds, add: (p: Prim) => void) => void} Build
 */

/**
 * Maps grid-local coordinates to the page, and the page bounds back to local.
 * @param {Values} grid
 * @param {Bounds} bounds
 */
const localFrame = ({ x, y, rotation }, { x0, y0, x1, y1 }) => {
  const centre = new Vec2(x, y)
  const angle = degToRad(rotation)
  const right = new Vec2(1, 0).rotate(angle)
  const down = new Vec2(0, 1).rotate(angle)
  /** @type {(u: number, v: number) => Vec2} */
  const toPage = (u, v) => right.scaleNew(u).add(down.scaleNew(v)).add(centre)
  const corners = [new Vec2(x0, y0), new Vec2(x1, y0), new Vec2(x1, y1), new Vec2(x0, y1)]
  const local = corners.map((corner) => corner.subtract(centre))
  const us = local.map((corner) => corner.dot(right))
  const vs = local.map((corner) => corner.dot(down))
  return {
    toPage,
    u0: Math.min(...us),
    u1: Math.max(...us),
    v0: Math.min(...vs),
    v1: Math.max(...vs),
  }
}

/** @type {Build} */
const buildSquare = (grid, bounds, add) => {
  const w = checkPositive("cellWidth", grid.cellWidth)
  const h = checkPositive("cellHeight", grid.cellHeight)
  const { toPage, u0, u1, v0, v1 } = localFrame(grid, bounds)
  for (let i = Math.ceil(u0 / w); i * w <= u1; i++)
    add(line(toPage(i * w, v0 - 1), toPage(i * w, v1 + 1)))
  for (let j = Math.ceil(v0 / h); j * h <= v1; j++)
    add(line(toPage(u0 - 1, j * h), toPage(u1 + 1, j * h)))
}

/** @type {Build} */
const buildTriangular = (grid, bounds, add) => {
  const rowHeight = (checkPositive("side", grid.side) * Math.sqrt(3)) / 2
  // Three families of parallel lines through the centre, 60° apart.
  for (const turn of [0, 60, 120]) {
    const turned = { ...grid, rotation: grid.rotation + turn }
    const { toPage, u0, u1, v0, v1 } = localFrame(turned, bounds)
    for (let j = Math.ceil(v0 / rowHeight); j * rowHeight <= v1; j++)
      add(line(toPage(u0 - 1, j * rowHeight), toPage(u1 + 1, j * rowHeight)))
  }
}

/** @type {Build} */
const buildHexagonal = (grid, bounds, add) => {
  const s = checkPositive("side", grid.side)
  const { toPage, u0, u1, v0, v1 } = localFrame(grid, bounds)
  const w = Math.sqrt(3) * s
  const rowHeight = 1.5 * s
  for (let j = Math.floor(v0 / rowHeight) - 1; j * rowHeight <= v1 + s; j++) {
    const shift = j / 2
    for (let i = Math.floor(u0 / w - shift) - 1; (i + shift) * w <= u1 + w; i++) {
      const u = (i + shift) * w
      const v = j * rowHeight
      // Three of the six sides; the neighbours supply the rest.
      const a = toPage(u + w / 2, v - s / 2)
      const b = toPage(u + w / 2, v + s / 2)
      const c = toPage(u, v + s)
      const d = toPage(u - w / 2, v + s / 2)
      add(line(a, b))
      add(line(b, c))
      add(line(c, d))
    }
  }
}

/** @type {Build} */
const buildConcentric = ({ x, y, rings, spacing, inner }, bounds, add) => {
  checkCount("rings", rings)
  checkPositive("spacing", spacing)
  checkNotNegative("inner", inner)
  const centre = new Vec2(x, y)
  for (let i = 0; i <= rings; i++) {
    const r = inner + i * spacing
    if (r > 0) add(curve(centre, r))
  }
}

/** @type {Build} */
const buildPolar = (grid, bounds, add) => {
  const { x, y, rings, spacing, inner, spokes, rotation } = grid
  checkCount("spokes", spokes)
  buildConcentric(grid, bounds, add)
  const outer = inner + rings * spacing
  const centre = new Vec2(x, y)
  for (let i = 0; i < spokes; i++) {
    const dir = new Vec2(1, 0).rotate((i / spokes) * TAU + degToRad(rotation))
    add(line(dir.scaleNew(inner).add(centre), dir.scaleNew(outer).add(centre)))
  }
}

/** @type {Record<string, GridType>} */
const GRID_TYPES = Object.fromEntries(
  Object.entries({
    square: buildSquare,
    triangular: buildTriangular,
    hexagonal: buildHexagonal,
    concentric: buildConcentric,
    polar: buildPolar,
  }).map(([type, build]) => [
    type,
    /** @type {GridType} */ (
      /** @type {unknown} */ ({
        params: gridParams[/** @type {keyof typeof gridParams} */ (type)],
        build,
      })
    ),
  ])
)

/** @type {(type: keyof typeof gridParams, values?: object) => any} */
const describe = (type, values) => ({ type, ...defaultsOf(gridParams[type]), ...values })

/**
 * Describes a grid of squares or rectangles, with a line crossing at its centre.
 * @param {Partial<Omit<import("./index.js").SquareGrid, "type">>} [values] Anything left out gets its default.
 * @returns {import("./index.js").SquareGrid}
 */
const square = (values) => describe("square", values)

/**
 * Describes a grid of equilateral triangles, with a corner at its centre.
 * @param {Partial<Omit<import("./index.js").TriangularGrid, "type">>} [values] Anything left out gets its default.
 * @returns {import("./index.js").TriangularGrid}
 */
const triangular = (values) => describe("triangular", values)

/**
 * Describes a grid of regular hexagons, with a hexagon around its centre.
 * @param {Partial<Omit<import("./index.js").HexagonalGrid, "type">>} [values] Anything left out gets its default.
 * @returns {import("./index.js").HexagonalGrid}
 */
const hexagonal = (values) => describe("hexagonal", values)

/**
 * Describes evenly spaced circles that share a centre.
 * @param {Partial<Omit<import("./index.js").ConcentricGrid, "type">>} [values] Anything left out gets its default.
 * @returns {import("./index.js").ConcentricGrid}
 */
const concentric = (values) => describe("concentric", values)

/**
 * Describes concentric circles divided by spokes.
 * @param {Partial<Omit<import("./index.js").PolarGrid, "type">>} [values] Anything left out gets its default.
 * @returns {import("./index.js").PolarGrid}
 */
const polar = (values) => describe("polar", values)

/** @type {(grid: Grid, types: Record<string, GridType>) => GridType} */
const typeOf = (grid, types) => {
  if (typeof grid !== "object" || grid === null)
    throw new TypeError(`A grid must be an object, not ${String(grid)}.`)
  for (const known of [types, GRID_TYPES])
    if (Object.hasOwn(known, grid.type)) return known[grid.type]
  throw new TypeError(`Unknown grid type "${grid.type}". Pass custom grids in \`types\`.`)
}

/**
 * Lines and arcs for one grid, clipped to the area inside the margins.
 * @param {Grid} grid
 * @param {ReturnType<typeof import("./options.js").resolveOptions>} options
 * @returns {Prim[]}
 * @throws {TooDenseError}
 */
const buildGrid = (grid, { width, height, bounds, tolerance, maxPrimitives, types }) => {
  const { params = [], build } = typeOf(grid, types)
  const given = Object.entries(grid).filter(([, value]) => value !== undefined)
  /** @type {Record<string, any>} */
  const filled = {
    x: width / 2,
    y: height / 2,
    ...defaultsOf(params),
    ...Object.fromEntries(given),
  }
  for (const key of ["x", "y", ...params.map((param) => param.key)])
    checkNumber(key, filled[key])

  /** @type {Prim[]} */
  const out = []
  let made = 0
  build(filled, { ...bounds }, (primitive) => {
    const p = /** @type {Prim} */ (/** @type {unknown} */ (primitive))
    if (typeof p?.arc !== "boolean")
      throw new TypeError("add() takes what segment() and arc() return.")
    // Counted before clipping, so off-page work is bounded too.
    if (++made > maxPrimitives) throw new TooDenseError("primitives", maxPrimitives)
    out.push(...clip(p, bounds, tolerance))
  })
  return out
}

export { square, triangular, hexagonal, concentric, polar, buildGrid }
