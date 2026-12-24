/** Defaults for the options that aren't about the page. Lengths are in page units. */
const DEFAULTS = {
  margin: 0,
  tolerance: 1e-4,
  maxPrimitives: 60000,
  maxVertices: 100000,
}

/**
 * @param {string} name Used in the message.
 * @param {unknown} value
 * @param {(value: number) => boolean} [test]
 * @param {string} [need]
 * @returns {number}
 * @throws {RangeError}
 */
const checkNumber = (name, value, test = () => true, need = "a finite number") => {
  if (typeof value !== "number" || !Number.isFinite(value) || !test(value))
    throw new RangeError(`${name} must be ${need}, not ${String(value)}.`)
  return value
}

/** @type {(name: string, value: unknown) => number} */
const checkPositive = (name, value) =>
  checkNumber(name, value, (v) => v > 0, "a number above 0")

/** @type {(name: string, value: unknown) => number} */
const checkNotNegative = (name, value) =>
  checkNumber(name, value, (v) => v >= 0, "0 or more")

/** @type {(name: string, value: unknown) => number} */
const checkCount = (name, value) =>
  checkNumber(name, value, (v) => v >= 0 && Number.isInteger(v), "a whole number, 0 or more")

/**
 * Fills in defaults, checks every value and works out the area inside the margins.
 * @param {import("./index.js").Options} options
 */
const resolveOptions = (options) => {
  const given = Object.entries(options ?? {}).filter(([, value]) => value !== undefined)
  const { width, height, margin, tolerance, maxPrimitives, maxVertices, types = {} } =
    /** @type {typeof DEFAULTS & import("./index.js").Options} */ ({
      ...DEFAULTS,
      ...Object.fromEntries(given),
    })
  checkPositive("width", width)
  checkPositive("height", height)
  checkNotNegative("margin", margin)
  if (margin * 2 >= Math.min(width, height))
    throw new RangeError("margin leaves no room on the page.")
  checkPositive("tolerance", tolerance)
  checkPositive("maxPrimitives", maxPrimitives)
  checkPositive("maxVertices", maxVertices)
  return {
    width,
    height,
    tolerance,
    maxPrimitives,
    maxVertices,
    types,
    bounds: { x0: margin, y0: margin, x1: width - margin, y1: height - margin },
  }
}

export { checkNumber, checkPositive, checkNotNegative, checkCount, resolveOptions }
