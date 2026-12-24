import { gridPath, gridParams, polar } from "svgriddle"

const page = { width: 160, height: 100, margin: 5 }
const grid = polar({ rings: 3 })

export default (svg, controls) => {
  svg.setAttribute("viewBox", `0 0 ${page.width} ${page.height}`)
  svg.innerHTML = `<path stroke="var(--accent)" stroke-width="0.4" />`
  const draw = () => svg.querySelector("path").setAttribute("d", gridPath(grid, page))

  for (const { key, label, min, max, step } of gridParams[grid.type]) {
    const field = document.createElement("label")
    const input = document.createElement("input")
    Object.assign(input, { type: "range", min, max, step, value: grid[key] })
    input.addEventListener("input", () => {
      grid[key] = input.valueAsNumber
      draw()
    })
    field.append(label, input)
    controls.append(field)
  }
  draw()
}
