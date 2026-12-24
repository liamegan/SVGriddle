# Custom grids

Add your own kind of grid with one function that draws its lines. {.lead}

<Example src="custom-spiral" label="A spiral cut into cells by nine spokes" />

<<< @/examples/custom-spiral.js

## The build function

`build(grid, bounds, add)` gets your grid object, the area inside the page's margins, and a function to call with each line:

- `add(segment(x1, y1, x2, y2))` adds a straight line.
- `add(arc(cx, cy, r, start, sweep))` adds part of a circle, or all of it without the last two. Angles are in radians. 0 points right, and angles increase clockwise on screen.

Everything is clipped to the page, so it's fine to draw past the edges. Use `bounds` to avoid drawing far more than you need.

Lines don't have to join up. A loose end stays in `path()` and `strokes()` but doesn't divide a cell.

## Pass it in `types`

```js
combine([{ type: "spiral", gap: 8 }], { width: 210, height: 297, types: { spiral } })
```

The key in `types` is the `type` your grid objects use. Because the function lives in the options and not in the grid, the grid itself can still be saved as JSON. Give [`gridPath`](/api/functions/gridPath) the same options.

## Parameters

`params` is optional. It uses the same shape as [`gridParams`](/api/variables/gridParams), and does two things: it fills in values a grid leaves out, and it checks that the rest are finite numbers. `x` and `y` are always filled in and checked.

Without `params`, check the values yourself before you loop over them.
