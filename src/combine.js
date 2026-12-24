import { frame } from "./geometry.js"
import { buildGrid } from "./grids.js"
import { buildArrangement, contains } from "./arrangement.js"
import { primitivesPath, halfEdgesPath, loopPoints, chainEdges } from "./paths.js"
import { checkPositive, resolveOptions } from "./options.js"

/**
 * @typedef {import("./index.js").Cell} CellShape
 * @typedef {import("./index.js").CombinedGrid} CombinedGridShape
 * @typedef {import("./index.js").Grid} Grid
 * @typedef {import("./index.js").Options} Options
 * @typedef {import("./arrangement.js").Arrangement} Arrangement
 */

const DEFAULT_FLATNESS = 0.1

/** @implements {CellShape} */
class Cell {
  /** @type {Combined} */
  #grid

  /**
   * @param {Combined} grid
   * @param {number} id
   */
  constructor(grid, id) {
    const { area, box, point } = grid.arrangement.regions[id]
    this.#grid = grid
    this.id = id
    this.area = area
    this.bounds = box
    this.point = point
  }

  get #region() {
    return this.#grid.arrangement.regions[this.id]
  }

  path() {
    return this.#region.loops
      .map((loop) => halfEdgesPath(this.#grid.arrangement, loop))
      .join("")
  }

  neighbours() {
    const { owners, cells } = this.#grid
    const ids = new Set()
    for (const loop of this.#region.loops) for (const h of loop) ids.add(owners[h ^ 1])
    // -1 is the outside of the page; the cell itself is across any loose end.
    ids.delete(-1)
    ids.delete(this.id)
    return [...ids].map((id) => cells[id])
  }

  /** @type {CellShape["contains"]} */
  contains(x, y) {
    const { vertices, edges } = this.#grid.arrangement
    return contains(vertices, edges, this.#region, x, y)
  }

  /** @type {CellShape["polygons"]} */
  polygons(flatness = DEFAULT_FLATNESS) {
    checkPositive("flatness", flatness)
    return this.#region.loops.map((loop) =>
      loopPoints(this.#grid.arrangement, loop, flatness)
    )
  }
}

/** Shared by the cells; `combine` hands out only the public part. */
class Combined {
  /** @type {Int32Array | null} */
  #owners = null

  /** @param {Arrangement} arrangement */
  constructor(arrangement) {
    this.arrangement = arrangement
    this.cells = arrangement.regions.map((_, id) => new Cell(this, id))
  }

  /** The cell on each half-edge's side, or -1. Worked out when first needed. */
  get owners() {
    if (this.#owners) return this.#owners
    const { edges, regions } = this.arrangement
    const owners = new Int32Array(edges.length * 2).fill(-1)
    regions.forEach(({ loops }, id) => {
      for (const loop of loops) for (const h of loop) owners[h] = id
    })
    this.#owners = owners
    return owners
  }

  /** @param {Iterable<CellShape>} [chosen] */
  edgeIds(chosen) {
    const { edges, regions } = this.arrangement
    if (!chosen) return edges.keys()
    const ids = new Set()
    for (const cell of chosen) {
      if (!cell || this.cells[cell.id] !== cell)
        throw new TypeError("strokes() takes cells from the same grid.")
      for (const loop of regions[cell.id].loops) for (const h of loop) ids.add(h >> 1)
    }
    return ids
  }
}

/**
 * Overlays grids and works out every vertex and enclosed cell. The edges of the
 * page, inside any margin, count as lines too.
 * @param {Grid[]} grids From {@link square}, {@link polar} and the others, or plain objects of the same shape.
 * @param {Options} options The page, limits and any custom kinds of grid.
 * @returns {CombinedGridShape}
 * @throws {TooDenseError} A {@link TooDenseError} when the grids are too fine to combine.
 * @throws {RangeError} A `RangeError` when a size is zero, negative or not a finite number.
 * @throws {TypeError} A `TypeError` when a grid's type isn't known.
 */
const combine = (grids, options) => {
  const resolved = resolveOptions(options)
  const prims = [
    ...frame(resolved.bounds),
    ...grids.map((grid) => buildGrid(grid, resolved)).flat(),
  ]
  const arrangement = buildArrangement(prims, resolved)
  const combined = new Combined(arrangement)
  return {
    cells: combined.cells,
    vertices: arrangement.vertices
      .filter((vertex) => !vertex.seam)
      .map(({ x, y }) => ({ x, y })),
    cellAt: (x, y) => combined.cells[arrangement.findRegion(x, y)] ?? null,
    path: () => primitivesPath(prims),
    strokes: (cells) =>
      chainEdges(arrangement, combined.edgeIds(cells)).map((chain) =>
        halfEdgesPath(arrangement, chain)
      ),
  }
}

/**
 * SVG path data for one grid on its own, clipped to the page. It doesn't combine
 * anything, so it's quick enough to call while a grid is being dragged.
 * @param {Grid} grid
 * @param {Options} options The same options you give {@link combine}.
 * @returns {string} Empty when no part of the grid is on the page.
 * @throws {TooDenseError} A {@link TooDenseError} when the grid makes too many lines.
 * @throws {RangeError} A `RangeError` when a size is zero, negative or not a finite number.
 * @throws {TypeError} A `TypeError` when the grid's type isn't known.
 */
const gridPath = (grid, options) => primitivesPath(buildGrid(grid, resolveOptions(options)))

export { combine, gridPath }
