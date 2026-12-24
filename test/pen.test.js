import { describe, expect, test } from "vitest"
import { combine, gridPath } from "../src/index.js"
import { samePath, lengthOf, sum } from "./helpers.js"
import fixtures from "./fixtures/pen.json"

const expectPaths = (actual, expected) => {
  expect(actual).toHaveLength(expected.length)
  actual.forEach((d, i) => expect(samePath(d, expected[i]), `path ${i}`).toBe(true))
}

// Recorded from the grid-plotter pen before its geometry moved here.
describe.each(fixtures)("matches the pen: $name", ({ page, grids, expected }) => {
  const grid = combine(grids, page)

  test("lines", () => {
    expectPaths([grid.path()], [expected.path])
    expectPaths(
      grids.map((g) => gridPath(g, page)),
      expected.sources
    )
  })

  test("vertices", () => {
    expect(grid.vertices).toHaveLength(expected.vertices.length)
    grid.vertices.forEach(({ x, y }, i) => {
      expect(x).toBeCloseTo(expected.vertices[i][0], 4)
      expect(y).toBeCloseTo(expected.vertices[i][1], 4)
    })
  })

  test("cells", () => {
    expectPaths(
      grid.cells.map((cell) => cell.path()),
      expected.cells.map((cell) => cell.path)
    )
    grid.cells.forEach((cell, i) => {
      const { area, point, bounds } = expected.cells[i]
      expect(cell.id).toBe(i)
      expect(cell.area).toBeCloseTo(area, 3)
      expect(cell.point[0]).toBeCloseTo(point[0], 3)
      expect(cell.point[1]).toBeCloseTo(point[1], 3)
      for (const key of ["x0", "y0", "x1", "y1"])
        expect(cell.bounds[key]).toBeCloseTo(bounds[key], 3)
    })
  })

  // Routes may differ where two turns are equal, but never what gets drawn.
  test("strokes", () => {
    const some = grid.cells.filter((cell) => cell.id % 3 === 0)
    for (const [actual, recorded] of [
      [grid.strokes(), expected.strokes],
      [grid.strokes(some), expected.someStrokes],
    ]) {
      const drawn = sum(recorded.map(lengthOf))
      expect(Math.abs(sum(actual.map(lengthOf)) - drawn)).toBeLessThan(drawn * 1e-3)
      expect(actual.length).toBeLessThanOrEqual(Math.ceil(recorded.length * 1.05))
    }
  })
})
