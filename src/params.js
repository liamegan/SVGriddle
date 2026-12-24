/** @typedef {import("./index.js").GridParam} GridParam */

/** @type {(key: string, label: string, value: number, min: number, max: number) => GridParam} */
const mm = (key, label, value, min, max) => ({
  key,
  label,
  default: value,
  min,
  max,
  step: 0.5,
  unit: "mm",
})

/** @type {(key: string, label: string, value: number, min: number, max: number) => GridParam} */
const count = (key, label, value, min, max) => ({
  key,
  label,
  default: value,
  min,
  max,
  step: 1,
  unit: "",
})

/** @type {() => GridParam} */
const rotation = () => ({
  key: "rotation",
  label: "Rotation",
  default: 0,
  min: -180,
  max: 180,
  step: 0.5,
  unit: "°",
})

/** @type {(count: number, spacing: number) => GridParam[]} */
const rings = (number, spacing) => [
  count("rings", "Rings", number, 1, 100),
  mm("spacing", "Ring spacing", spacing, 1, 100),
  mm("inner", "Inner radius", 0, 0, 200),
]

/**
 * The parameters of each built-in grid, for building controls. `min`, `max` and
 * `step` are suggestions for sliders and fields; the library doesn't enforce them.
 * `x` and `y`, which every grid has, aren't listed because their range depends on
 * your page.
 */
const gridParams = {
  /** Parameters of {@link square}. */
  square: [
    mm("cellWidth", "Cell width", 20, 2, 200),
    mm("cellHeight", "Cell height", 20, 2, 200),
    rotation(),
  ],
  /** Parameters of {@link triangular}. */
  triangular: [mm("side", "Side length", 20, 2, 200), rotation()],
  /** Parameters of {@link hexagonal}. */
  hexagonal: [mm("side", "Side length", 15, 2, 150), rotation()],
  /** Parameters of {@link concentric}. */
  concentric: rings(8, 10),
  /** Parameters of {@link polar}. */
  polar: [...rings(6, 14), count("spokes", "Spokes", 12, 2, 180), rotation()],
}

/**
 * Default values from a list of parameters.
 * @param {GridParam[]} params
 * @returns {Record<string, number>}
 */
const defaultsOf = (params) =>
  Object.fromEntries(params.map((param) => [param.key, param.default]))

export { gridParams, defaultsOf }
