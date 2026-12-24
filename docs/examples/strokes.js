import { combine, square, polar } from "svgriddle"

const page = { width: 160, height: 100, margin: 5 }
const grid = combine([square({ rotation: 20 }), polar({ rings: 3, spacing: 13 })], page)
const strokes = grid.strokes()

export default (svg, controls) => {
  svg.setAttribute("viewBox", `0 0 ${page.width} ${page.height}`)
  controls.innerHTML = `<label>Strokes drawn
    <input type="range" min="1" max="${strokes.length}" value="${strokes.length}" />
    <output></output></label>`
  const slider = controls.querySelector("input")

  const draw = () => {
    const count = slider.valueAsNumber
    // The latest stroke stands out, so you can follow the pen.
    svg.innerHTML = strokes
      .slice(0, count)
      .map((d, i) => {
        const colour = i === count - 1 ? "var(--accent)" : "var(--line)"
        return `<path d="${d}" stroke="${colour}" stroke-width="${i === count - 1 ? 0.9 : 0.3}" />`
      })
      .join("")
    controls.querySelector("output").textContent = `${count} of ${strokes.length}`
  }
  controls.addEventListener("input", draw)
  draw()
}
