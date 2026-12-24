import { combine, square, polar } from "svgriddle"

const page = { width: 160, height: 100, margin: 5 }
const grid = combine([square(), polar({ rings: 4, spacing: 10 })], page)

export default (svg) => {
  svg.setAttribute("viewBox", `0 0 ${page.width} ${page.height}`)
  svg.innerHTML = `<path d="${grid.path()}" stroke="var(--line)" stroke-width="0.3" />`
}
