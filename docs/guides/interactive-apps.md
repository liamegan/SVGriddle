# Interactive apps

SVGriddle has no interaction of its own. A pointer position and `cellAt` are enough to build it. {.lead}

Drag the handle to move the polar grid, and click cells to fill them.

<Example src="interactive" label="A triangular grid with a polar grid you can move, and cells you can fill" />

<<< @/examples/interactive.js

## From the pointer to the page

Pointer events are in screen pixels. Convert them to page units with the SVG's own matrix, which accounts for the `viewBox` and any scaling:

```js
const { x, y } = new DOMPoint(event.clientX, event.clientY).matrixTransform(
  svg.getScreenCTM().inverse()
)
```

## Keep the drawing when grids change

Every `combine` makes new cells. Store each cell's `point`, and find the cells again after a change. A mark can land in a cell with another mark, or off the page, so expect fewer cells than marks.

## Use few elements

A dense grid has thousands of cells. Draw all the lines as one path with `grid.path()`, and join the filled cells into another. Use `cellAt` to find what was clicked rather than giving each cell its own element.

## Stay responsive

`gridPath` stays quick for grids that `combine` is slow on. If combining takes longer than a frame or two, show the grid being dragged with `gridPath` straight away, and combine once the pointer settles.
