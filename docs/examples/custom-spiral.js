import { combine, polar, arc } from "svgriddle"

// Each half turn is centred a little to one side of the last, and is wider.
const spiral = {
  params: [
    { key: "turns", label: "Turns", default: 4, min: 1, max: 20, step: 1, unit: "" },
    { key: "gap", label: "Gap", default: 10, min: 2, max: 50, step: 0.5, unit: "mm" },
  ],
  build({ x, y, turns, gap }, bounds, add) {
    for (let i = 0; i < turns * 2; i++) {
      const side = i % 2
      const centre = side ? x + gap / 4 : x - gap / 4
      add(arc(centre, y, ((i + 0.5) * gap) / 2, side * Math.PI, Math.PI))
    }
  },
}

const page = { width: 160, height: 100, margin: 5, types: { spiral } }
const grid = combine([{ type: "spiral" }, polar({ rings: 1, spacing: 42, spokes: 9 })], page)

export default (svg) => {
  svg.setAttribute("viewBox", `0 0 ${page.width} ${page.height}`)
  svg.innerHTML = grid.cells
    .slice(1)
    .map((cell, i) => {
      const fill = i % 2 ? "var(--accent)" : "none"
      return `<path d="${cell.path()}" fill="${fill}" fill-rule="evenodd"
        stroke="var(--line)" stroke-width="0.3" />`
    })
    .join("")
}
