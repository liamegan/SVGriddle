# Working with cells

A cell is one enclosed region. It knows its shape, its size and what's next to it. {.lead}

Move the pointer over the grid to see a cell and its neighbours.

<Example src="cells" label="A grid that highlights the cell under the pointer and its neighbours" />

<<< @/examples/cells.js

## Find cells

- `grid.cells` lists every cell.
- `grid.cellAt(x, y)` returns the cell at a point, or `null` off the page or in the margin. It's quick enough to call on every pointer move.

## Describe a cell

| Member | What it gives you |
| --- | --- |
| `path()` | SVG path data, holes included |
| `area` | Area, with holes taken out |
| `bounds` | The smallest rectangle around it: `{ x0, y0, x1, y1 }` |
| `point` | An `[x, y]` inside it, clear of its edges and holes |
| `contains(x, y)` | Whether a point is inside it |
| `polygons(flatness)` | Its outline and holes [as points](/cells/drawing-inside) |
| `neighbours()` | The cells that share an edge with it |

## Holes

When one shape sits inside another without touching it, such as a circle in a large square, the outer cell has a hole. Its `area`, `contains` and `path()` all leave the hole out. Fill the path with `fill-rule="evenodd"` so the hole shows.

Cells on either side of a hole's edge are neighbours. Cells that only touch at a corner aren't.

## Remember a cell

Cells belong to the grid that made them. Combine again with different settings and you get new cells with new `id`s, so don't save either.

Save `cell.point` instead, and look it up later:

```js
const saved = cell.point

// after the grids change
const now = grid.cellAt(...saved)
```

[Interactive apps](/guides/interactive-apps) uses this to keep a drawing in place while its grids move.
