import { combine, square, concentric } from "svgriddle"

const page = { width: 160, height: 100, margin: 5 }
const grid = combine(
  [square({ cellWidth: 30, cellHeight: 30, rotation: 15 }), concentric({ rings: 3, spacing: 12 })],
  page
)

export default (svg) => {
  svg.setAttribute("viewBox", `0 0 ${page.width} ${page.height}`)
  svg.innerHTML = `<path class="near" fill="var(--accent)" opacity="0.25" fill-rule="evenodd" />
    <path class="over" fill="var(--accent)" fill-rule="evenodd" />
    <path d="${grid.path()}" stroke="var(--line)" stroke-width="0.3" />`

  svg.addEventListener("pointermove", (event) => {
    const { x, y } = new DOMPoint(event.clientX, event.clientY).matrixTransform(
      svg.getScreenCTM().inverse()
    )
    const cell = grid.cellAt(x, y)
    const near = cell?.neighbours().map((other) => other.path()) ?? []
    svg.querySelector(".over").setAttribute("d", cell?.path() ?? "")
    svg.querySelector(".near").setAttribute("d", near.join(""))
  })
}
