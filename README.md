# Manim Studio (Web Edition)

An interactive browser-based mathematical animation engine ported from [Manim Community Edition](https://github.com/ManimCommunity/manim) to run on Node.js 22, Vite, React, and TypeScript.

## Features

- **Real-Time Vector Animation Stage**: 16:9 Manim coordinate system (`14.22 × 8.00` world units) with 60fps playback, segment timeline scrubbing, step controls, speed selector, coordinate axes overlay, pointer coordinate readout, and 1280×720 PNG frame export.
- **Ported Manim Example Scenes**: Includes `SquareToCircle`, `OpeningManim` (Basel formula and non-linear sinusoidal `NumberPlane` warp), `LissajousTable` (from `benchmarks/bench_lissajous.py`), `WarpSquare` ($f(z) = e^z$), `SpiralInExample`, `UpdatersExample`, and `RateFunctions1Example`.
- **Live Script Editor**: Write and run a Python-style Manim scene subset (`Circle`, `Square`, `Rectangle`, `Ellipse`, `Triangle`, `RegularPolygon`, `Star`, `Line`, `Dot`, `FunctionGraph`, `NumberPlane`, `Text`, `MathTex`, `Create`, `Write`, `FadeIn`, `FadeOut`, `Transform`, `Rotate`, `ApplyPointwiseFunction`, `self.wait`).
- **Rate Curves Explorer**: Interactive visualizer for 19 Manim rate functions ported from `manim/utils/rate_functions.py`.
- **Manim Color Space**: Interactive reference for the Manim default color families and logo constants from `manim/utils/color/manim_colors.py`.

## Development

```bash
npm install
npm run dev
```

The development server listens on `0.0.0.0:3000`.

## License

Double-licensed under the MIT license (see `LICENSE` and `LICENSE.community`).
