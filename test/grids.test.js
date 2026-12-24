import { describe, expect, test } from "vitest"
import * as svgriddle from "../src/index.js"
import { lengthOf } from "./helpers.js"

const { combine, gridPath, gridParams, segment, arc, square, polar, TooDenseError } =
  svgriddle
const page = { width: 100, height: 100 }
const builtIn = Object.keys(gridParams)

test("exports only the agreed API", () => {
  expect(Object.keys(svgriddle).sort()).toEqual(
    [
      ...["combine", "gridPath", "gridParams", "segment", "arc", "TooDenseError"],
      ...["square", "triangular", "hexagonal", "concentric", "polar"],
    ].sort()
  )
})

describe.each(builtIn)("%s", (type) => {
  const make = svgriddle[type]

  test("is described by its parameters", () => {
    const grid = make()
    expect(grid.type).toBe(type)
    for (const param of gridParams[type]) {
      expect(grid[param.key]).toBe(param.default)
      expect(param.min).toBeLessThanOrEqual(param.default)
      expect(param.max).toBeGreaterThanOrEqual(param.default)
      expect(param.step).toBeGreaterThan(0)
      expect(typeof param.unit).toBe("string")
    }
    expect(Object.keys(grid)).toHaveLength(gridParams[type].length + 1)
  })

  test("survives JSON", () => {
    const grid = make({ x: 40, y: 45 })
    expect(JSON.parse(JSON.stringify(grid))).toEqual(grid)
  })

  test("centres on the page unless told otherwise", () => {
    const centred = gridPath(make({ x: 50, y: 50 }), page)
    expect(gridPath(make(), page)).toBe(centred)
    expect(gridPath({ type }, page)).toBe(centred)
    expect(gridPath(make({ x: undefined }), page)).toBe(centred)
    expect(gridPath(make({ x: 43 }), page)).not.toBe(centred)
  })

  test("works at every parameter's smallest and largest value", () => {
    for (const { key, min, max } of gridParams[type])
      for (const value of [min, max])
        expect(combine([make({ [key]: value })], page).cells.length).toBeGreaterThan(0)
  })

  test("refuses values that aren't finite numbers", () => {
    for (const key of ["x", "y", ...gridParams[type].map((param) => param.key)])
      for (const value of [NaN, Infinity, "20", null])
        expect(() => gridPath(make({ [key]: value }), page)).toThrow(RangeError)
  })
})

test("sizes must be above 0", () => {
  const bad = [
    ["square", "cellWidth"],
    ["square", "cellHeight"],
    ["triangular", "side"],
    ["hexagonal", "side"],
    ["concentric", "spacing"],
    ["polar", "spacing"],
  ]
  for (const [type, key] of bad)
    for (const value of [0, -5])
      expect(() => combine([svgriddle[type]({ [key]: value })], page)).toThrow(key)
  expect(() => combine([polar({ spokes: 2.5 })], page)).toThrow("spokes")
  expect(() => combine([polar({ inner: -1 })], page)).toThrow("inner")
})

test("options are checked", () => {
  const bad = [
    { width: 0 },
    { height: NaN },
    { margin: -1 },
    { margin: 50 },
    { tolerance: 0 },
    { maxVertices: "many" },
  ]
  for (const options of bad)
    expect(() => combine([], { ...page, ...options })).toThrow(RangeError)
  expect(() => combine([])).toThrow(RangeError)
  expect(combine([], { ...page, margin: undefined }).cells).toHaveLength(1)
})

test("margin insets the page", () => {
  const [cell] = combine([], { ...page, margin: 10 }).cells
  expect(cell.bounds).toEqual({ x0: 10, y0: 10, x1: 90, y1: 90 })
})

test("a grid that misses the page draws nothing", () => {
  expect(gridPath(polar({ x: 900 }), page)).toBe("")
})

describe("too dense", () => {
  const caught = (run) => {
    try {
      run()
    } catch (error) {
      return error
    }
    return null
  }

  test("says which limit was passed", () => {
    const lines = caught(() => combine([square()], { ...page, maxPrimitives: 5 }))
    expect(lines).toBeInstanceOf(TooDenseError)
    expect(lines).toMatchObject({ name: "TooDenseError", limit: "primitives", max: 5 })
    const vertices = caught(() => combine([square()], { ...page, maxVertices: 5 }))
    expect(vertices).toMatchObject({ name: "TooDenseError", limit: "vertices", max: 5 })
  })

  test("applies with the default limits", () => {
    const fine = square({ cellWidth: 0.001, cellHeight: 0.001 })
    expect(() => gridPath(fine, page)).toThrow(TooDenseError)
  })
})

describe("custom grids", () => {
  const types = {
    cross: {
      params: [{ ...gridParams.square[0], key: "size", default: 30 }],
      build: ({ x, y, size }, bounds, add) => {
        add(segment(x - size, y, x + size, y))
        add(segment(x, y - size, x, y + size))
        add(arc(x, y, size))
      },
    },
  }

  test("combine like any other, with defaults filled in", () => {
    const grid = combine([{ type: "cross" }], { ...page, types })
    expect(grid.cells).toHaveLength(5)
    expect(grid.cellAt(60, 60).area).toBeCloseTo((Math.PI * 900) / 4)
    expect(combine([{ type: "cross" }, square()], { ...page, types }).cells.length).toBe(
      combine([square(), { type: "cross", size: 30 }], { ...page, types }).cells.length
    )
  })

  test("get the area inside the margins, and are clipped to it", () => {
    let given
    const line = {
      build: (_, bounds, add) => {
        given = bounds
        add(segment(-50, 50, 500, 50))
      },
    }
    const options = { ...page, margin: 10, types: { line } }
    expect(gridPath({ type: "line" }, options)).toBe("M10 50L90 50")
    expect(given).toEqual({ x0: 10, y0: 10, x1: 90, y1: 90 })
  })

  test("must be known", () => {
    for (const type of ["spiral", "constructor", undefined])
      expect(() => combine([{ type }], { ...page, types })).toThrow("Unknown grid type")
    expect(() => combine([null], page)).toThrow(TypeError)
  })

  test("only take segments and arcs", () => {
    const wrong = { build: (_, __, add) => add({ x1: 0 }) }
    expect(() => combine([{ type: "wrong" }], { ...page, types: { wrong } })).toThrow(
      TypeError
    )
    expect(() => segment(0, 0, NaN, 1)).toThrow(RangeError)
    expect(() => arc(0, 0, 0)).toThrow(RangeError)
  })

  test("may leave loose ends and zero-length lines", () => {
    const loose = {
      build: (_, __, add) => {
        add(segment(0, 50, 30, 50))
        add(segment(60, 60, 60, 60))
      },
    }
    const grid = combine([{ type: "loose" }], { ...page, types: { loose } })
    expect(grid.cells).toHaveLength(1)
    expect(grid.cells[0].area).toBeCloseTo(10000)
    expect(grid.cells[0].neighbours()).toEqual([])
  })
})

test("arcs turn clockwise on screen, and a negative sweep goes back", () => {
  const pathOf = (primitive) =>
    gridPath(
      { type: "one" },
      { ...page, types: { one: { build: (_, __, add) => add(primitive) } } }
    )
  const forwards = pathOf(arc(50, 50, 10, 0, Math.PI / 2))
  expect(forwards.startsWith("M60 50A")).toBe(true)
  expect(forwards.endsWith("50 60")).toBe(true)
  expect(pathOf(arc(50, 50, 10, Math.PI / 2, -Math.PI / 2))).toBe(forwards)
  expect(lengthOf(pathOf(arc(50, 50, 10, 1, 99)))).toBeCloseTo(Math.PI * 20, 1)
})
