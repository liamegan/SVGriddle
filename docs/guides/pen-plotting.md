# Pen plotting

`strokes()` joins a grid's lines into long strokes, so the pen lifts less often. {.lead}

Move the slider to follow the pen.

<Example src="strokes" label="A grid drawn one stroke at a time" />

<<< @/examples/strokes.js

## Strokes or path

`path()` lists each grid's lines as they were made. That suits the screen, but lines shared by two grids are there twice.

`strokes()` returns one path string for each stroke. No line is drawn twice, even where grids overlap. At a junction, a stroke goes straight on where it can.

## Draw only some cells

Pass cells to get only their edges. An edge shared by two of them is drawn once:

```js
const small = grid.cells.filter((cell) => cell.area < 40)
grid.strokes(small)
```

## Set the size

Use millimetres for `width`, `height` and the `viewBox`, and put `mm` on the SVG's size:

```js
`<svg xmlns="http://www.w3.org/2000/svg" width="210mm" height="297mm" viewBox="0 0 210 297">`
```

## Order

Strokes aren't sorted to shorten the travel between them. Run the file through a tool such as [vpype](https://vpype.readthedocs.io), with its `linesort` command, if that matters for your plotter.
