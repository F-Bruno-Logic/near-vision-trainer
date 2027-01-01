# Near Vision Trainer

A personal, standalone web app for a daily near-vision perceptual-learning routine. "Near Vision Trainer" is a working name.

- **Site:** https://f-bruno-logic.github.io/near-vision-trainer/
- **Specification:** [BUILD_BRIEF.md](BUILD_BRIEF.md)
- **Build progress:** [STATUS.md](STATUS.md)

## What it is

A static site (HTML, CSS and JavaScript modules) with no build step, no backend, no accounts and no analytics. It is hosted on GitHub Pages, can be installed to an iPad Home Screen, and works offline. All data stays on the device.

## Important notes

- This is a personal project. There is no licence: all rights reserved.
- It is not a medical device. Its tests show a personal trend and are not a clinical eye exam.
- It is provided as is, with no warranty of any kind.

## Development

Pure logic lives in modules with no DOM access and has unit tests, run with:

```
node --test
```

The tests arrive with Stage 1.
