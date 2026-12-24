import { gridPath, gridParams } from "svgriddle"

const page = { width: 160, height: 100, margin: 5 }

export default (svg, controls) => {
  svg.setAttribute("viewBox", `0 0 ${page.width} ${page.height}`)
  svg.innerHTML = `<path stroke="var(--accent)" stroke-width="0.4" />`
  controls.innerHTML = `<label>Grid <select></select></label>
    <label>Rotation <input type="range" min="0" max="90" value="0" /></label>`
  const type = controls.querySelector("select")
  const rotation = controls.querySelector("input")
  type.append(...Object.keys(gridParams).map((name) => new Option(name)))

  const draw = () => {
    const grid = { type: type.value, rotation: rotation.valueAsNumber }
    svg.querySelector("path").setAttribute("d", gridPath(grid, page))
  }
  controls.addEventListener("input", draw)
  draw()
}
