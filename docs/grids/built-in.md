# Built-in grids

Five kinds of grid, each described by a plain object. {.lead}

<Example src="built-in" label="One of the built-in grids" />

## The kinds

| Function | Values and defaults | At its centre |
| --- | --- | --- |
| [`square`](/api/functions/square) | `cellWidth: 20`, `cellHeight: 20`, `rotation: 0` | Two lines cross |
| [`triangular`](/api/functions/triangular) | `side: 20`, `rotation: 0` | Six triangles meet |
| [`hexagonal`](/api/functions/hexagonal) | `side: 15`, `rotation: 0` | The middle of a hexagon |
| [`concentric`](/api/functions/concentric) | `rings: 8`, `spacing: 10`, `inner: 0` | The middle of the circles |
| [`polar`](/api/functions/polar) | `rings: 6`, `spacing: 14`, `inner: 0`, `spokes: 12`, `rotation: 0` | The spokes meet, or start at `inner` |

Rotation is in degrees, clockwise on screen. Square, triangular and hexagonal grids fill the page; concentric and polar grids stop at their last ring.

`rings` counts the gaps between circles. With an `inner` radius above 0 there's one more circle than that, because the inner edge is drawn too.

## Grids are plain objects

Each function fills in defaults and returns an object:

```js
square({ cellWidth: 30 })
// { type: "square", cellWidth: 30, cellHeight: 20, rotation: 0 }
```

You can write that object yourself, change it, or save it as JSON and load it later. Missing values get their defaults, and properties SVGriddle doesn't know, such as your own `id` or `name`, are ignored.

## Position

`x` and `y` set the centre. Leave them out to use the middle of the page, whatever its size.

## Draw one grid on its own

[`gridPath`](/api/functions/gridPath) returns one grid's lines without combining anything. It's quick enough to call on every frame while someone drags a slider:

<<< @/examples/built-in.js

## Checks

Sizes must be finite numbers above 0, and counts must be whole numbers. Anything else throws a `RangeError` that names the value, so a half-typed field in your app can't produce a broken grid.
