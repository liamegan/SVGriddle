/**
 * Thrown when a grid makes too many lines, or the grids together make too many
 * vertices, to combine in reasonable time. Catch it to ask for wider spacing,
 * or raise the limit in the options.
 */
class TooDenseError extends Error {
  /**
   * @param {"primitives"|"vertices"} limit Which limit was passed.
   * @param {number} max Its value.
   */
  constructor(limit, max) {
    super(
      limit === "primitives"
        ? `A grid is too fine: it makes more than ${max} lines and arcs.`
        : `The grids are too fine to combine: they make more than ${max} vertices.`
    )
    /** Always `TooDenseError`. */
    this.name = "TooDenseError"
    /**
     * Which limit was passed: `primitives` for one grid, `vertices` for the combination.
     * @type {"primitives"|"vertices"}
     */
    this.limit = limit
    /**
     * The value of the limit.
     * @type {number}
     */
    this.max = max
  }
}

export { TooDenseError }
