# Roadmap

What might come after version 1. Nothing here is available yet, and the names may change. {.lead}

- **`cell.clip(lines)`** keeps only the parts of any artwork that fall inside a cell.
- **`cell.hatch({ angle, spacing })`** returns plotter-ready fill lines, built on `clip`.
- **`cell.inset(distance)`** shrinks a cell, to leave a gap or allow for the pen's width. It's the hardest of these, because a cell can split or vanish as it shrinks.
- **`cell.inscribedCircle()`** finds the largest circle that fits, for placing motifs or labels.

Until then, [Drawing inside cells](/cells/drawing-inside) shows how to do some of this with `polygons()` and `contains()`.
