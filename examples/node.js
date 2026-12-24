// Writes grid.svg beside this file: every line of the grid, with the smallest cells outlined in red.
import { writeFileSync } from "node:fs"
import { combine, square, polar } from "svgriddle"

const page = { width: 210, height: 297, margin: 15 }
const grid = combine([square({ cellWidth: 20, cellHeight: 20 }), polar({ spokes: 12 })], page)

const small = grid.cells.filter((cell) => cell.area < 40)
const layer = (strokes, colour) =>
  `<g stroke="${colour}">${strokes.map((d) => `<path d="${d}"/>`).join("")}</g>`

const file = new URL("grid.svg", import.meta.url)
writeFileSync(
  file,
  `<svg xmlns="http://www.w3.org/2000/svg" width="${page.width}mm" height="${page.height}mm"
  viewBox="0 0 ${page.width} ${page.height}" fill="none" stroke-width="0.3" stroke-linecap="round">
${layer(grid.strokes(), "#000")}
${layer(grid.strokes(small), "#d8442f")}
</svg>
`
)
console.log(`${grid.cells.length} cells, ${grid.strokes().length} strokes: ${file.pathname}`)
