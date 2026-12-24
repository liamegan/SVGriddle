import { describe, expect, test } from "vitest"
import {
  combine,
  square,
  triangular,
  hexagonal,
  concentric,
  polar,
} from "../src/index.js"
import { lengthOf, shoelace, sum } from "./helpers.js"

const page = { width: 100, height: 100 }
const PAGE_AREA = 100 * 100

const mixes = {
  "nothing": [],
  "square": [square()],
  "triangular": [triangular({ rotation: 13 })],
  "hexagonal": [hexagonal()],
  "square and polar": [square({ rotation: 7 }), polar({ x: 40, spokes: 9 })],
  "all five": [square(), triangular(), hexagonal(), concentric({ x: 20 }), polar()],
}

describe.each(Object.entries(mixes))("any mix: %s", (_, grids) => {
  const grid = combine(grids, page)

  test("cells tile the page", () => {
    expect(sum(grid.cells.map((cell) => cell.area))).toBeCloseTo(PAGE_AREA, 4)
    expect(grid.cells.every((cell) => cell.area > 0)).toBe(true)
  })

  test("each cell's point is inside it and nothing else", () => {
    for (const cell of grid.cells) {
      expect(cell.contains(...cell.point)).toBe(true)
      expect(grid.cellAt(...cell.point)).toBe(cell)
    }
  })

  test("neighbours are mutual", () => {
    for (const cell of grid.cells) {
      const neighbours = cell.neighbours()
      expect(neighbours).not.toContain(cell)
      expect(new Set(neighbours).size).toBe(neighbours.length)
      for (const other of neighbours) expect(other.neighbours()).toContain(cell)
    }
  })

  test("polygons cover the cell", () => {
    for (const cell of grid.cells) {
      const loops = cell.polygons(0.0001)
      expect(sum(loops.map(shoelace))).toBeCloseTo(cell.area, 1)
      expect(shoelace(loops[0])).toBeGreaterThan(0)
      for (const hole of loops.slice(1)) expect(shoelace(hole)).toBeLessThanOrEqual(0)
    }
  })
})

test("circles that touch meet at one vertex", () => {
  const circle = { rings: 1, spacing: 20 }
  const grid = combine(
    [concentric({ ...circle, x: 30 }), concentric({ ...circle, x: 70 })],
    page
  )
  expect(grid.cells).toHaveLength(3)
  expect(grid.vertices).toHaveLength(5)
  expect(grid.vertices).toContainEqual({ x: expect.closeTo(50), y: expect.closeTo(50) })
  const [left, right] = [grid.cellAt(30, 50), grid.cellAt(70, 50)]
  expect(left.area).toBeCloseTo(Math.PI * 400)
  expect(left.neighbours()).not.toContain(right)
})

test("a circle that touches the page edge is one cell", () => {
  const grid = combine([concentric({ rings: 1, spacing: 50 })], page)
  expect(grid.cells).toHaveLength(5)
  expect(grid.cellAt(50, 50).area).toBeCloseTo(Math.PI * 2500)
})

test("overlapping grids add nothing", () => {
  for (const make of [square, triangular, hexagonal, concentric, polar]) {
    const once = combine([make()], page)
    const twice = combine([make(), make()], page)
    expect(twice.cells).toHaveLength(once.cells.length)
    expect(twice.vertices).toHaveLength(once.vertices.length)
    expect(sum(twice.strokes().map(lengthOf))).toBeCloseTo(
      sum(once.strokes().map(lengthOf)),
      1
    )
  }
})

test("circles nothing crosses become cells with holes", () => {
  const grid = combine([concentric({ rings: 2, spacing: 10 })], page)
  expect(grid.cells).toHaveLength(3)
  // The points that close each circle aren't real vertices.
  expect(grid.vertices).toHaveLength(4)
  const inner = grid.cellAt(50, 50)
  const ring = grid.cellAt(65, 50)
  const outside = grid.cellAt(5, 5)
  expect(inner.area).toBeCloseTo(Math.PI * 100)
  expect(ring.area).toBeCloseTo(Math.PI * 300)
  expect(outside.area).toBeCloseTo(PAGE_AREA - Math.PI * 400)
  expect(ring.polygons()).toHaveLength(2)
  expect(ring.contains(50, 50)).toBe(false)
  expect(ring.path().match(/M/g)).toHaveLength(2)
  // Neighbours reach across a hole's edge, both ways.
  expect(new Set(ring.neighbours())).toEqual(new Set([inner, outside]))
  expect(inner.neighbours()).toEqual([ring])
  expect(grid.strokes()).toHaveLength(3)
})

test("a grid inside a cell is a hole in it", () => {
  const grid = combine(
    [square({ cellWidth: 200, cellHeight: 200, x: 0, y: 0 }), polar({ rings: 2, spacing: 10 })],
    page
  )
  const around = grid.cellAt(2, 2)
  expect(around.polygons()).toHaveLength(2)
  expect(around.neighbours()).toHaveLength(12)
})

describe("triangular", () => {
  const side = 10
  const grid = combine([triangular({ side })], page)

  test("three lines meet at one vertex", () => {
    const { vertices } = grid
    expect(vertices).toContainEqual({ x: expect.closeTo(50), y: expect.closeTo(50) })
    const inside = vertices.filter(({ x, y }) => x > 1 && x < 99 && y > 1 && y < 99)
    for (const v of inside) {
      const nearest = Math.min(
        ...vertices.filter((o) => o !== v).map((o) => Math.hypot(o.x - v.x, o.y - v.y))
      )
      expect(nearest).toBeGreaterThan(0.3)
    }
  })

  test("cells away from the edges are equilateral triangles", () => {
    const whole = grid.cells.filter(
      ({ bounds: b }) => b.x0 > 0.01 && b.y0 > 0.01 && b.x1 < 99.99 && b.y1 < 99.99
    )
    expect(whole.length).toBeGreaterThan(100)
    for (const cell of whole) {
      expect(cell.area).toBeCloseTo((Math.sqrt(3) / 4) * side * side)
      expect(cell.polygons()[0]).toHaveLength(3)
      expect(cell.neighbours()).toHaveLength(3)
    }
  })

  test("rotation turns it about its centre", () => {
    const turned = combine([triangular({ side, rotation: 60 })], page)
    expect(turned.cells).toHaveLength(grid.cells.length)
    const quarter = combine([triangular({ side, rotation: 90 })], page)
    expect(quarter.cellAt(50.1, 45)).not.toBe(null)
    expect(quarter.vertices).toContainEqual({ x: expect.closeTo(50), y: expect.closeTo(60) })
  })
})

describe("cellAt", () => {
  const grid = combine([square()], { ...page, margin: 10 })

  test("gives null outside the margins", () => {
    for (const [x, y] of [[5, 50], [50, 95], [-1, -1], [500, 50], [NaN, 50]])
      expect(grid.cellAt(x, y)).toBe(null)
  })

  test("agrees with contains", () => {
    for (let x = 0.5; x < 100; x += 7)
      for (let y = 0.5; y < 100; y += 7)
        expect(grid.cells.filter((cell) => cell.contains(x, y))).toEqual(
          [grid.cellAt(x, y)].filter(Boolean)
        )
  })
})

describe("polygons", () => {
  const cell = combine([concentric({ rings: 1, spacing: 40 })], page).cellAt(50, 50)

  test("stay within the flatness", () => {
    for (const flatness of [0.01, 0.1, 1]) {
      const [points] = cell.polygons(flatness)
      points.forEach(([x, y], i) => {
        const [nx, ny] = points[(i + 1) % points.length]
        const middle = Math.hypot((x + nx) / 2 - 50, (y + ny) / 2 - 50)
        expect(Math.hypot(x - 50, y - 50)).toBeCloseTo(40)
        expect(40 - middle).toBeLessThanOrEqual(flatness + 1e-9)
      })
    }
  })

  test("use fewer points for a looser flatness, but keep a shape", () => {
    expect(cell.polygons(1)[0].length).toBeLessThan(cell.polygons(0.01)[0].length)
    expect(cell.polygons(1000)[0].length).toBeGreaterThanOrEqual(8)
  })

  test("need a flatness above 0", () => {
    for (const flatness of [0, -1, NaN])
      expect(() => cell.polygons(flatness)).toThrow(RangeError)
  })
})

describe("strokes", () => {
  const grid = combine([square({ cellWidth: 25, cellHeight: 25 })], page)

  test("draw every line once", () => {
    expect(sum(grid.strokes().map(lengthOf))).toBeCloseTo(1000)
  })

  test("draw a shared edge once", () => {
    const cell = grid.cellAt(30, 30)
    expect(grid.strokes([cell])).toHaveLength(1)
    const pair = [cell, grid.cellAt(55, 30)]
    expect(sum(grid.strokes(pair).map(lengthOf))).toBeCloseTo(175)
  })

  test("take any iterable, including an empty one", () => {
    expect(grid.strokes(new Set(grid.cells))).toHaveLength(grid.strokes().length)
    expect(grid.strokes([])).toEqual([])
  })

  test("refuse another grid's cells", () => {
    const other = combine([square()], page)
    expect(() => grid.strokes(other.cells)).toThrow(TypeError)
    expect(() => grid.strokes([null])).toThrow(TypeError)
  })
})
