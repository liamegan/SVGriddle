# Your first grid

Describe some grids, combine them on a page, and use the cells. {.lead}

## Combine

[`combine`](/api/functions/combine) takes a list of grids and the size of the page:

```js
import { combine, square, polar } from "svgriddle"

const grid = combine([square({ cellWidth: 25 }), polar({ spokes: 8 })], {
  width: 210,
  height: 297,
  margin: 15,
})
```

Grids are centred on the page unless you give them an `x` and `y`. The page's edges, inside any margin, count as lines too, so every part of the page belongs to a cell.

Lengths can be in any unit. The defaults suit millimetres, which is what plotters use.

## Show it

`path()` returns every line as SVG path data:

```js
document.querySelector("svg").innerHTML = `<path d="${grid.path()}" fill="none" stroke="#000" />`
```

Give the SVG a `viewBox` that matches the page, `0 0 210 297` here, so page units line up.

## Use the cells

```js
const cell = grid.cellAt(50, 80)

cell.path() // SVG path data
cell.area // in square page units
cell.neighbours() // the cells that share an edge
```

`cellAt` returns `null` when the point is off the page or in the margin.

::: warning
Fill cells with `fill-rule="evenodd"`. Without it, a cell's holes may be filled in.
:::

## Write a file from Node

`strokes()` joins the lines up for a plotter:

```js
import { writeFileSync } from "node:fs"

const paths = grid.strokes().map((d) => `<path d="${d}"/>`)

writeFileSync(
  "grid.svg",
  `<svg xmlns="http://www.w3.org/2000/svg" width="210mm" height="297mm" viewBox="0 0 210 297"
  fill="none" stroke="#000" stroke-width="0.3">${paths.join("")}</svg>`
)
```

## Next

- [Built-in grids](/grids/built-in) covers each kind and its settings.
- [Working with cells](/cells/working-with-cells) covers what a cell can tell you.
- [Interactive apps](/guides/interactive-apps) adds clicking and dragging.
