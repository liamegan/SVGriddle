# Limits and precision

What happens when grids get very fine, and how close is close enough to count as touching. {.lead}

## Grids that are too fine

Fine grids make a lot of cells, and it's easy to ask for millions with one slider. Past a limit, `combine` and `gridPath` stop and throw a [`TooDenseError`](/api/classes/TooDenseError):

```js
import { combine, TooDenseError } from "svgriddle"

try {
  grid = combine(grids, page)
} catch (error) {
  if (!(error instanceof TooDenseError)) throw error
  showMessage("These grids are too fine. Try wider spacing.")
}
```

| Option | Default | `error.limit` | Counts |
| --- | --- | --- | --- |
| `maxPrimitives` | 60,000 | `"primitives"` | Lines and arcs made by one grid, including any off the page |
| `maxVertices` | 100,000 | `"vertices"` | Points where lines of the combined grid meet or end |

Raise them in a script that can afford to wait. Lower them to keep an app quick.

## Tolerance

Points closer than `tolerance`, 0.0001 page units by default, become one vertex. That's what lets two circles touch at a single point, or three lines of a triangular grid meet at one.

The default suits pages from tens to thousands of units across. If your page is 1 unit wide, scale everything up and use a `viewBox` or a transform to bring it back down.

Path data is rounded to three decimal places. `vertices`, `bounds`, `point` and `polygons()` aren't rounded.
