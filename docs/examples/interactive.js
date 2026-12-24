import { combine, gridPath, triangular, polar } from "svgriddle"

const page = { width: 160, height: 100, margin: 5 }
const fixed = triangular({ side: 18 })
const moving = polar({ x: 80, y: 50, rings: 3, spacing: 11, spokes: 8 })
let grid = combine([fixed, moving], page)

// A point inside each filled cell. Cells are remade when a grid moves, but
// points stay put, so the drawing survives.
let marks = []

export default (svg) => {
  svg.setAttribute("viewBox", `0 0 ${page.width} ${page.height}`)
  svg.style.touchAction = "none"
  svg.innerHTML = `<path class="filled" fill="var(--accent)" fill-rule="evenodd" />
    <path class="lines" stroke="var(--line)" stroke-width="0.3" />
    <path class="moving" stroke="var(--accent)" stroke-width="0.5" />
    <circle r="3" fill="var(--accent)" stroke="var(--vp-c-bg)" cursor="grab" />`
  const handle = svg.querySelector("circle")

  const draw = () => {
    const filled = new Set(marks.map(([x, y]) => grid.cellAt(x, y)).filter(Boolean))
    const d = [...filled].map((cell) => cell.path()).join("")
    svg.querySelector(".filled").setAttribute("d", d)
    svg.querySelector(".lines").setAttribute("d", grid.path())
    svg.querySelector(".moving").setAttribute("d", gridPath(moving, page))
    handle.setAttribute("cx", moving.x)
    handle.setAttribute("cy", moving.y)
  }

  const pointOf = (event) =>
    new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.getScreenCTM().inverse())

  handle.addEventListener("pointerdown", (event) => handle.setPointerCapture(event.pointerId))
  handle.addEventListener("pointermove", (event) => {
    if (!handle.hasPointerCapture(event.pointerId)) return
    const { x, y } = pointOf(event)
    Object.assign(moving, { x, y })
    grid = combine([fixed, moving], page)
    draw()
  })
  svg.addEventListener("click", (event) => {
    if (event.target === handle) return
    const { x, y } = pointOf(event)
    const cell = grid.cellAt(x, y)
    if (!cell) return
    const others = marks.filter((mark) => grid.cellAt(...mark) !== cell)
    marks = others.length < marks.length ? others : [...marks, cell.point]
    draw()
  })
  draw()
}
