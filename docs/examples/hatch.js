import { combine, hexagonal, concentric } from "svgriddle"

const page = { width: 160, height: 100, margin: 5 }
const grid = combine([hexagonal({ side: 16 }), concentric({ rings: 3, spacing: 14 })], page)

// Lines across a cell at an angle: turn the cell so they're level, find where
// each one crosses the edges, then turn the pieces back.
const hatch = (cell, spacing, angle) => {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  const loops = cell.polygons().map((loop) => loop.map(([x, y]) => [x * c + y * s, y * c - x * s]))
  const heights = loops.flat().map(([, v]) => v)
  const last = Math.max(...heights)
  let d = ""
  for (let v = Math.ceil(Math.min(...heights) / spacing) * spacing; v < last; v += spacing) {
    const crossings = []
    for (const loop of loops) {
      loop.forEach(([u0, v0], i) => {
        const [u1, v1] = loop[(i + 1) % loop.length]
        if (v0 > v !== v1 > v) crossings.push(u0 + ((v - v0) / (v1 - v0)) * (u1 - u0))
      })
    }
    crossings.sort((a, b) => a - b)
    // Every second gap is outside the cell, or in a hole.
    for (let i = 0; i + 1 < crossings.length; i += 2) {
      const [from, to] = [crossings[i], crossings[i + 1]]
      d += `M${from * c - v * s} ${from * s + v * c}L${to * c - v * s} ${to * s + v * c}`
    }
  }
  return d
}

export default (svg, controls) => {
  svg.setAttribute("viewBox", `0 0 ${page.width} ${page.height}`)
  svg.innerHTML = `<path d="${grid.path()}" stroke="var(--line)" stroke-width="0.3" />
    <path class="hatch" stroke="var(--accent)" stroke-width="0.3" />`
  controls.innerHTML = `<label>Spacing <input type="range" min="0.8" max="5" step="0.1" value="1.6" /></label>`
  const spacing = controls.querySelector("input")

  const draw = () => {
    const d = grid.cells.map((cell) => hatch(cell, spacing.valueAsNumber, cell.id * 0.7))
    svg.querySelector(".hatch").setAttribute("d", d.join(""))
  }
  controls.addEventListener("input", draw)
  draw()
}
