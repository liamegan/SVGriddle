# Building controls

Each built-in grid's parameters are exported as data, so an app can build its sliders from them. {.lead}

<Example src="controls" label="A polar grid that follows the sliders below it" />

<<< @/examples/controls.js

## What's in a parameter

[`gridParams`](/api/variables/gridParams) has a list for each kind of grid:

```js
gridParams.triangular
// [
//   { key: "side", label: "Side length", default: 20, min: 2, max: 200, step: 0.5, unit: "mm" },
//   { key: "rotation", label: "Rotation", default: 0, min: -180, max: 180, step: 0.5, unit: "°" },
// ]
```

A `step` of 1 marks a count, such as `rings`, which must be a whole number.

## Ranges are suggestions

`min` and `max` suit a slider on a page of around A4 size. SVGriddle doesn't enforce them, so a script can go past them. If your app loads files other people made, clamp the values yourself.

`x` and `y` aren't listed, because their range depends on your page.
