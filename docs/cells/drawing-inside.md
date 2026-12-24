# Drawing inside cells

Get a cell's shape as points, and use it to hatch, scatter or clip your own artwork. {.lead}

<Example src="hatch" label="Every cell hatched at its own angle" />

## Points

`polygons()` returns a list of loops: the outline first, then any holes. Each loop is a list of `[x, y]` points, without the first one repeated at the end.

```js
const [outline, ...holes] = cell.polygons()
```

Curves become short straight lines. They stray from the true curve by at most 0.1 page units, or whatever you pass:

```js
cell.polygons(0.01) // smoother, with more points
```

## Hatching

To hatch a cell, find where each line crosses its loops and draw every other gap. Because holes are loops too, they're left empty without any extra work.

<<< @/examples/hatch.js

## Scattering

Use `bounds` to pick points and `contains` to keep the ones inside:

```js
const { x0, y0, x1, y1 } = cell.bounds
const dots = []
for (let i = 0; i < 200; i++) {
  const x = x0 + Math.random() * (x1 - x0)
  const y = y0 + Math.random() * (y1 - y0)
  if (cell.contains(x, y)) dots.push([x, y])
}
```

## Clipping on screen

In an SVG on screen, a cell's path works as a `clipPath`:

```js
`<clipPath id="cell"><path d="${cell.path()}" clip-rule="evenodd" /></clipPath>
<image href="photo.jpg" clip-path="url(#cell)" />`
```

Plotters ignore clip paths and draw everything, so hatch or cut the lines instead. Built-in clipping and hatching are on the [roadmap](/roadmap).
