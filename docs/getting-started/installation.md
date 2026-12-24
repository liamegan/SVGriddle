# Installation

Install SVGriddle from npm, or load it straight into a page. {.lead}

## With npm

::: code-group

```sh [npm]
npm install svgriddle
```

```sh [pnpm]
pnpm add svgriddle
```

```sh [yarn]
yarn add svgriddle
```

:::

Everything is a named export:

```js
import { combine, square, polar } from "svgriddle"
```

It ships as ES modules with TypeScript types, and runs in Node and every current browser. Its one dependency is [wtc-math](https://wethegit.github.io/wtc-math/).

## Without a build step

Browsers need an import map to find SVGriddle and wtc-math:

```html
<script type="importmap">
  {
    "imports": {
      "svgriddle": "https://cdn.jsdelivr.net/npm/svgriddle@1/src/index.js",
      "wtc-math": "https://cdn.jsdelivr.net/npm/wtc-math@1/dist/index.es.js"
    }
  }
</script>
<script type="module">
  import { combine, square } from "svgriddle"
</script>
```
