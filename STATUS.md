# Status log

Newest entries first. See `BUILD_BRIEF.md` for the full specification.

## 2027-01-01: Stage 1 built and tested on the iPad (version 0.1.0)

### Current stage and state

Stage 1 (display test bench) is built and published as version 0.1.0. Frank tested it on the iPad on 2027-01-01 and the checks he ran all passed (see his results below). The Letter E tab has not been reported on yet. Stage 2 has not started and waits for Frank's go-ahead.

- Published site: https://f-bruno-logic.github.io/near-vision-trainer/
- Unit tests: 57 pass, 0 fail (`node --test`).

### What was built

- **Pure logic with unit tests** (`js/logic/`): unit conversion (degrees, mm, pixels, logMAR, Snellen-style), sRGB and linear light, noise dithering that is correct on average in linear light, Gabor maths, flanker, crowding and mask layouts, exact pixel coverage for the tumbling E, refresh-rate estimation and whole-frame schedules.
- **One config file** (`js/config.js`) with every value labelled PUBLISHED, ASSUMPTION or BENCH.
- **Home screen**: calibration status, measured refresh rate, installed or not, offline or not, update check, and the "not a clinical eye exam" notice. Version number on every screen.
- **Calibration screen**: bank-card match (drag, slider, one-pixel nudges), presets for 264 ppi and 260 ppi, a 50 mm ruler-check line. Saved in IndexedDB; persistent storage is requested on save.
- **Test bench**, four tabs:
  - Pixels: 1-pixel line patterns beside solid grey (pixel mapping and brightness curve), single grey-level steps, and what the app reads from the screen.
  - Gabor: frequency, orientation, contrast down to 1%, dithering on or off; target alone, two collinear flankers, crowded, and the mask frame.
  - Timing: refresh-rate readout; flash with or without mask; requested versus actual frames per phase, for 1, 5 or 20 flashes.
  - Letter E: every size from the one-pixel floor up to logMAR 1.0 in 0.05 steps, four directions, contrast, crowded; crisp versus anti-aliased side by side with an enlarged pixel view; a strip of the nine smallest sizes in both renderings.
- **Installable shell**: web app manifest, icons, service worker with an offline copy of every file, and an Update button. A new version is downloaded in the background and takes over only when Update is pressed.
- **Helpers, not part of the site**: `tools/dev-server.mjs` (local preview) and `tools/make-icons.mjs` (icon generator), plus `package.json` so Node runs the tests.

Changes from the approved plan:

- The Gabor patch is drawn out to 4 sigma, not 3. At 3 sigma a 60% patch still has 0.7% contrast at its edge.
- Flanker, crowding and mask layouts are shown on the Gabor tab (a Layout control) instead of a separate tab.
- The Pixels tab is an addition: it is the quickest way to see whether the screen is rescaling the picture or bending the brightness curve.

### Assumptions added or changed (with the config key)

| Config key | Value | Note |
| --- | --- | --- |
| `display.backgroundCode` | 188 | Linear mid-grey is level 187.5; 188 (50.3%) keeps the background flat with no dither. |
| `display.dither` | spatial white noise, fixed per stimulus | Picks between the two nearest grey levels so the mean is right in linear light. No per-frame (temporal) dither. |
| `gabor.spatialFrequenciesCpd` | 2, 3, 4, 6, 8 | Range is published; the steps are not. |
| `gabor.orientationsDeg` | 0 = vertical bars, clockwise | Convention only. |
| `gabor.sigmaWavelengths` | 1 | From the brief. |
| `gabor.phaseDeg` | 0 | Cosine phase, bright bar at the centre. |
| `gabor.cutoffSigmas` | 4 | See "changes from the plan". |
| `crowding.contrast` | 0.6 | Same as the lateral-masking flankers. |
| `crowding.spacingWavelengths` | 4 | At 3 the patches merge into one grating. |
| `crowding.arrangement` | grid | Four nearest neighbours, then diagonals, then the next ring along the two axes. A draft. |
| `mask.content` | Gabor at the target position, plus flankers in the flanked condition | From the brief; not verified against the 2012 paper. |
| `mask.contrast` | 0.6 | "High contrast" taken as the flanker contrast. |
| `timing.maskMs` | same as target | |
| `optotype.polarity` | dark letter on the mid-grey background | |
| `optotype.contrastDefinition` | Weber | 100% is a black letter. |
| `optotype.crowd.count` | 4 | One letter on each side. |
| `optotype.crowd.gapLetters` | 1 | From the brief: one letter width, edge to edge. |
| `bench.*` | fixation 500 ms, cross arm 0.15 degrees | Test bench only. |

Visual angle uses the small-angle form (1 degree = 6.981 mm at 40 cm), which gives the brief's 8.594 arcminutes per mm.

### Open questions for Frank

- Is the Surface Book 3 the 13.5-inch or the 15-inch model? (Only the 15-inch preset exists.)
- The first commit made by GitHub still shows a personal email address. Left as it is unless Frank asks for it to be rewritten.
- Does the crowded Gabor layout look anything like what the original showed?

### Questions for the research chat

1. **Mask.** What exactly is the backward mask in the 2012 paper (supplementary figure): a Gabor at the target position, the flankers, or something else? What contrast, and is its duration the same as the target's? The build session could not open the paper (the site blocks automated reading).
2. **Crowding.** How were the "4 to 11 flankers of the same orientation" arranged, and at what spacing?
3. **Grey-level step.** The brief says an 8-bit screen steps by roughly 0.8% contrast near mid-grey. On the sRGB curve one level at mid-grey is a 1.18% luminance step (0.59% as Michelson contrast between neighbouring levels). Which definition did the 0.8% use? Either way a 1% Gabor peaks below one grey level (0.84 of a level), so it exists on screen only through dithering.
4. **Dither.** Is a fixed spatial noise pattern per stimulus acceptable, or should the noise be redrawn every frame? What did Bach 1997 do?
5. **Letter tests.** In the original evaluation, was the E black on white or on grey? Is Weber contrast the right definition for the fading E?
6. **Spatial frequencies.** Which steps between 2 and 8 cycles per degree?

### Known issues

- On the iPad (iPadOS 27.2) Home Screen install, zoom blocking and offline use are confirmed. Still unconfirmed there: that Low Power Mode halves the frame rate, and that the Home Screen app's storage is separate from Safari's.
- "Actual frames" are inferred from the time between frame callbacks. The browser cannot report when light left the screen.
- On the iPad at 40 cm one pixel is logMAR -0.08, so the smallest size offered is -0.05, and sizes under about 0.3 have strokes under 2.5 pixels.
- Windows display scaling of 150% or 250% on the Surface Book may misalign canvas pixels. Untested.
- On a phone held upright the bank card is wider than the screen; the calibration screen says to turn the device sideways.
- On the developer's own computer (localhost) the offline copy is switched off unless the address ends in `?sw=1`.

### Frank's test results

2027-01-01, iPad (A16) 11-inch, version 0.1.0, installed to the Home Screen:

- **Settings:** True Tone off, Night Shift off, Low Power Mode off, auto-brightness off, brightness a little under half. This iPad has no Display Zoom option.
- **Calibration:** the 264 ppi preset matched a bank card exactly. Saved.
- **Pixels tab:** with glasses on, the 1-pixel horizontal and vertical lines are visible; without glasses the striped squares look plain grey.
- **Gabor tab:** with glasses on, the patch starts to be barely visible at 2% to 3% contrast.
- **Timing tab:** 20 flashes, every line OK.
- **Zoom:** pinch did not zoom.
- **Offline:** the app still opened in Airplane Mode.
- **Glasses:** the "glasses on" results above were with over-the-counter +1.50 reading glasses. That suits a screen check. The evaluation and training are to be done without them.
- **Not reported yet:** the Letter E tab; the refresh rate shown on the home screen.

## 2027-01-01: Stage 0 complete

### Current stage and state

Stage 0 (repository setup) is complete and waiting for Frank's confirmation. Stage 1 has not started; it needs Frank's approval of a plan first.

- Repository: https://github.com/F-Bruno-Logic/near-vision-trainer (public, no licence)
- Published site: https://f-bruno-logic.github.io/near-vision-trainer/
- GitHub Pages: deploys from branch `main`, root folder. The placeholder page was confirmed live on 2027-01-01.

### What was built

- GitHub repository `near-vision-trainer` under `F-Bruno-Logic`, created with a README through the GitHub website.
- Local working folder connected to it on branch `main`.
- `BUILD_BRIEF.md` (unchanged copy of the brief), `.nojekyll`, `.gitattributes` (consistent line endings), this file, a placeholder `index.html`, and a fuller `README.md`.
- GitHub Pages switched on.

Environment found on Frank's PC:

- Local session on Windows 11 Pro.
- Git 2.53 installed, with Git's sign-in helper already holding a GitHub sign-in. Pushing works without a new sign-in.
- GitHub command-line tool (`gh`) not installed. Not needed so far: the two website steps were done in the app's browser pane.
- Node 24 installed (needed for `node --test` from Stage 1).

Decisions made with Frank:

- No licence file. The README says all rights reserved, not a medical device, no warranty.
- Commits from this folder use GitHub's private no-reply email address (set for this repository only).

### Assumptions added or changed (with the config key)

None yet. The config file arrives in Stage 1.

### Open questions for Frank

- The very first commit ("Initial commit"), which GitHub itself made when creating the README, shows Frank's personal email address in the public history. Leave it, or rewrite that one commit to use the no-reply address?

### Questions for the research chat

None yet.

### Known issues

None.

### Frank's test results

None yet.
