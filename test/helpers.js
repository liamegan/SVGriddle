const NUMBER = /-?\d+(?:\.\d+)?/g

const numbersIn = (text) => (text.match(NUMBER) ?? []).map(Number)
const shapeOf = (text) => text.replace(NUMBER, "#")

/** Whether two path strings have the same commands, and numbers within rounding. */
const samePath = (a, b) => {
  if (shapeOf(a) !== shapeOf(b)) return false
  const other = numbersIn(b)
  return numbersIn(a).every((v, i) => Math.abs(v - other[i]) < 0.0011)
}

/** Drawn length of path data made of M, L, A and Z. */
const lengthOf = (d) => {
  let total = 0
  let at = [0, 0]
  let start = at
  for (const [, command, args] of d.matchAll(/([MLAZ])([^MLAZ]*)/g)) {
    const values = numbersIn(args)
    const to = command === "Z" ? start : values.slice(-2)
    const chord = Math.hypot(to[0] - at[0], to[1] - at[1])
    if (command === "M") start = to
    else if (command === "A") {
      const [r, , , large] = values
      const turn = 2 * Math.asin(Math.min(1, chord / 2 / r))
      total += r * (large ? Math.PI * 2 - turn : turn)
    } else total += chord
    at = to
  }
  return total
}

const sum = (list) => list.reduce((a, b) => a + b, 0)

/** Signed area of a list of points. */
const shoelace = (points) =>
  sum(
    points.map(([x, y], i) => {
      const [nx, ny] = points[(i + 1) % points.length]
      return (x * ny - nx * y) / 2
    })
  )

export { samePath, lengthOf, shoelace, sum }
