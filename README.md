# Near Vision Trainer

A personal, standalone web app for a daily near-vision perceptual-learning routine. "Near Vision Trainer" is a working name.

- **Site:** https://f-bruno-logic.github.io/near-vision-trainer/
- **Specification:** [BUILD_BRIEF.md](BUILD_BRIEF.md)
- **Build progress:** [STATUS.md](STATUS.md)

## What it is

A static site (HTML, CSS and JavaScript modules) with no build step, no backend, no accounts and no analytics. It is hosted on GitHub Pages, can be installed to an iPad Home Screen, and works offline. All data stays on the device.

## Important notes

- This is a personal project. There is no license: all rights reserved.
- It is not a medical device. Its tests show a personal trend and are not a clinical eye exam.
- It is provided as is, with no warranty of any kind.

## Development

There is no build step. The site is served exactly as the files are written.

- `js/logic/` holds the pure logic (unit conversion, linear light, dithering, Gabor math, letter coverage, frame timing, the sessions and the program, the figures of the Progress screen). It has no DOM access.
- `js/config.js` holds every tunable value, each labeled as published or as an assumption.
- `tests/` holds the unit tests. Run them with `node --test`.
- `tools/dev-server.mjs` serves the folder on this computer for a quick look: `node tools/dev-server.mjs`, then open http://127.0.0.1:8765/.
- `tools/make-icons.mjs` regenerates the icons in `icons/`.

When publishing a new version, change the version number in both `js/version.js` and `sw.js`. A unit test fails if they differ or if a file is missing from the offline list.
